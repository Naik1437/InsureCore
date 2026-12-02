import {Router} from 'express';
import {z} from 'zod';
import {roles} from './auth.mjs';
import {date,id,note,paging,quoteInput} from './contracts.mjs';
import {audit,pool,transaction,one,requireRow,requireState,service} from './db.mjs';

export const policies=Router();
policies.get('/quotes',roles('policyholder','agent','underwriter','admin'),async(req,res)=>{
  const {page,q,status}=paging.parse(req.query);
  const {rows}=await pool.query(`SELECT q.*,p.name AS product,u.name AS customer FROM quotes q
    JOIN products p ON p.id=q.product_id JOIN users u ON u.id=q.customer_id
    WHERE ($1 NOT IN ('policyholder','agent') OR ($1='policyholder' AND customer_id=$2) OR ($1='agent' AND created_by=$2))
    AND ($3='' OR q.status=$3) AND (p.name ILIKE $4 OR u.name ILIKE $4 OR q.id::text ILIKE $4)
    ORDER BY q.created_at DESC,q.id LIMIT 21 OFFSET $5`,[req.user.role,req.user.id,status,'%'+q+'%',(page-1)*20]);
  res.json({items:rows.slice(0,20),has_more:rows.length>20});
});
policies.post('/quotes',roles('policyholder','agent'),async(req,res)=>{
  const d=quoteInput.parse(req.body);
  const customer=req.user.role==='policyholder'?req.user.id:d.customer_id;
  requireRow(await one(pool,"SELECT id FROM users WHERE id=$1 AND role='policyholder'",[customer]),'Choose a policyholder');
  const product=requireRow(await one(pool,'SELECT * FROM products WHERE id=$1',[d.product_id]));
  const rating=await service(process.env.PREMIUM_URL,'/rate',
    {value:d.sum_insured,deductible:product.deductible,rate:product.base_rate,risk:d.risk,version:product.rule_version});
  res.status(201).json(await transaction(async db=>{
    const row=await one(db,`INSERT INTO quotes(customer_id,created_by,product_id,sum_insured,premium,rating)
      VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,[customer,req.user.id,product.id,d.sum_insured,rating.premium,{...rating,risk:d.risk}]);
    await audit(db,req,'quote.created',row.id);
    return row;
  }));
});
policies.post('/quotes/:id/decision',roles('underwriter'),async(req,res)=>{
  const key=id.parse(req.params.id);
  const d=z.object({decision:z.enum(['approved','declined']),note}).parse(req.body);
  res.json(await transaction(async db=>{
    const current=requireRow(await one(db,'SELECT status,customer_id FROM quotes WHERE id=$1 FOR UPDATE',[key]));
    requireState(current.status==='pending','Quote has already been decided');
    const row=await one(db,'UPDATE quotes SET status=$2,decision_note=$3 WHERE id=$1 RETURNING *',[key,d.decision,d.note]);
    await audit(db,req,'quote.'+d.decision,key);
    await db.query('INSERT INTO notifications(user_id,message) VALUES($1,$2)',[current.customer_id,'Your quote was '+d.decision+'.']);
    return row;
  }));
});
policies.post('/quotes/:id/issue',roles('agent','underwriter'),async(req,res)=>{
  const key=id.parse(req.params.id);
  const d=z.object({starts_on:date}).parse(req.body);
  res.status(201).json(await transaction(async db=>{
    const quote=requireRow(await one(db,`SELECT q.*,p.coverage,p.exclusions,p.deductible,p.rule_version
      FROM quotes q JOIN products p ON p.id=q.product_id WHERE q.id=$1 AND
      ($2='underwriter' OR q.created_by=$3) FOR UPDATE OF q`,[key,req.user.role,req.user.id]));
    requireState(quote.status==='approved','Approve the quote before issuing a policy');
    const row=await one(db,`INSERT INTO policies(quote_id,customer_id,product_id,coverage,exclusions,deductible,sum_insured,premium,rule_version,starts_on,ends_on)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::date,($10::date+interval '1 year - 1 day')::date) RETURNING *`,
      [key,quote.customer_id,quote.product_id,quote.coverage,quote.exclusions,quote.deductible,quote.sum_insured,quote.premium,quote.rule_version,d.starts_on]);
    await db.query("UPDATE quotes SET status='issued' WHERE id=$1",[key]);
    await audit(db,req,'policy.issued',row.id);
    return row;
  }));
});
const policyScope=`($2 NOT IN ('policyholder','agent') OR ($2='policyholder' AND p.customer_id=$3)
  OR ($2='agent' AND EXISTS (SELECT 1 FROM quotes q WHERE q.customer_id=p.customer_id AND q.created_by=$3)))`;
policies.get('/policies',async(req,res)=>{
  const {page,q,status}=paging.parse(req.query);
  const {rows}=await pool.query(`SELECT p.*,pr.name AS product,u.name AS customer,
    CASE WHEN p.ends_on<current_date THEN 'expired' WHEN p.starts_on>current_date THEN 'scheduled' ELSE 'active' END AS status
    FROM policies p JOIN products pr ON pr.id=p.product_id JOIN users u ON u.id=p.customer_id
    WHERE (u.name ILIKE $1 OR pr.name ILIKE $1 OR p.id::text ILIKE $1) AND ${policyScope}
    AND ($5='' OR $5=CASE WHEN p.ends_on<current_date THEN 'expired' WHEN p.starts_on>current_date THEN 'scheduled' ELSE 'active' END)
    ORDER BY p.created_at DESC,p.id LIMIT 21 OFFSET $4`,['%'+q+'%',req.user.role,req.user.id,(page-1)*20,status]);
  res.json({items:rows.slice(0,20),has_more:rows.length>20});
});
async function getPolicy(db,req,lock=false) {
  return requireRow(await one(db,`SELECT p.* FROM policies p WHERE p.id=$1 AND ${policyScope}${lock?' FOR UPDATE':''}`,
    [id.parse(req.params.id),req.user.role,req.user.id]));
}
policies.get('/policies/:id',async(req,res)=>{
  const p=await getPolicy(pool,req);
  const result=await pool.query('SELECT id,note,changes,status,decision_note,created_at FROM endorsements WHERE policy_id=$1 ORDER BY created_at DESC',[p.id]);
  res.json({...p,endorsements:result.rows});
});
policies.post('/policies/:id/endorsements',roles('agent'),async(req,res)=>{
  const change=z.object({note,changes:z.object({
    sum_insured:z.string().regex(/^\d{1,12}(\.\d{1,2})?$/).optional(),
    deductible:z.string().regex(/^\d{1,12}(\.\d{1,2})?$/).optional(),
    coverage:z.array(z.string().trim().min(2).max(36)).min(1).max(20).optional()
  }).refine(value=>Object.keys(value).length>0,'Provide at least one policy change')}).parse(req.body);
  res.status(201).json(await transaction(async db=>{
    const p=await getPolicy(db,req,true);
    requireState(!change.changes.sum_insured||Number(change.changes.sum_insured)>0,'Sum insured must be positive');
    requireState(!change.changes.deductible||Number(change.changes.deductible)>=0,'Deductible cannot be negative');
    const row=await one(db,`INSERT INTO endorsements(policy_id,note,changes,created_by,status)
      VALUES($1,$2,$3,$4,'pending') RETURNING *`,[p.id,change.note,change.changes,req.user.id]);
    await audit(db,req,'policy.endorsement.requested',p.id);
    return row;
  }));
});
policies.post('/endorsements/:id/decision',roles('underwriter'),async(req,res)=>{
  const endorsementId=id.parse(req.params.id);
  const decision=z.object({decision:z.enum(['approved','rejected']),note}).parse(req.body);
  res.json(await transaction(async db=>{
    const e=requireRow(await one(db,'SELECT * FROM endorsements WHERE id=$1 FOR UPDATE',[endorsementId]));
    requireState(e.status==='pending','Endorsement has already been decided');
    if(decision.decision==='approved'){
      const p=requireRow(await one(db,'SELECT * FROM policies WHERE id=$1 FOR UPDATE',[e.policy_id]));
      const c=e.changes;
      await db.query(`UPDATE policies SET sum_insured=COALESCE($2,sum_insured),deductible=COALESCE($3,deductible),
        coverage=COALESCE($4,coverage) WHERE id=$1`,[p.id,c.sum_insured||null,c.deductible||null,c.coverage||null]);
    }
    const row=await one(db,`UPDATE endorsements SET status=$2,decision_note=$3,decided_by=$4,decided_at=now()
      WHERE id=$1 RETURNING *`,[e.id,decision.decision,decision.note,req.user.id]);
    await audit(db,req,'policy.endorsement.'+decision.decision,e.policy_id);
    return row;
  }));
});
policies.post('/policies/:id/renew',roles('agent','underwriter'),async(req,res)=>{
  res.status(201).json(await transaction(async db=>{
    const p=await getPolicy(db,req,true);
    const row=await one(db,`INSERT INTO policies(previous_id,customer_id,product_id,coverage,exclusions,deductible,sum_insured,premium,rule_version,starts_on,ends_on)
      SELECT id,customer_id,product_id,coverage,exclusions,deductible,sum_insured,premium,rule_version,
      ends_on+1,(ends_on+interval '1 year')::date FROM policies WHERE id=$1
      ON CONFLICT(previous_id) DO NOTHING RETURNING *`,[p.id]);
    requireState(row,'This policy has already been renewed');
    await audit(db,req,'policy.renewed',row.id);
    return row;
  }));
});
