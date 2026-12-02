import {Router} from 'express';
import {z} from 'zod';
import {roles} from './auth.mjs';
import {claimInput,id,note,paging} from './contracts.mjs';
import {audit,pool,transaction,one,Problem,requireRow,requireState,service} from './db.mjs';
import {sendSandboxCallback} from './payment-sandbox.mjs';

export const claims=Router();
const viewers=roles('policyholder','claims','finance','admin');
const staff=roles('claims');
export async function getClaim(db,req,lock=false) {
  return requireRow(await one(db,`SELECT * FROM claims WHERE id=$1 AND ($2<>'policyholder' OR customer_id=$3)
    ${lock?'FOR UPDATE':''}`,[id.parse(req.params.id),req.user.role,req.user.id]));
}
claims.get('/claims',viewers,async(req,res)=>{
  const {page,q,status}=paging.parse(req.query);
  const {rows}=await pool.query(`SELECT c.*,u.name AS customer,p.name AS product FROM claims c JOIN users u ON u.id=c.customer_id
    JOIN policies s ON s.id=c.policy_id JOIN products p ON p.id=s.product_id
    WHERE ($1<>'policyholder' OR c.customer_id=$2) AND ($3='' OR c.status=$3)
    AND (c.incident_ref ILIKE $4 OR u.name ILIKE $4 OR c.id::text ILIKE $4)
    ORDER BY c.created_at DESC,c.id LIMIT 21 OFFSET $5`,[req.user.role,req.user.id,status,'%'+q+'%',(page-1)*20]);
  res.json({items:rows.slice(0,20),has_more:rows.length>20});
});
claims.get('/claims/:id',viewers,async(req,res)=>{
  const row=await getClaim(pool,req);
  const documents=await pool.query('SELECT id,name,status,created_at FROM documents WHERE claim_id=$1 ORDER BY created_at DESC',[row.id]);
  const events=await pool.query('SELECT action,note,created_at FROM claim_events WHERE claim_id=$1 ORDER BY created_at DESC',[row.id]);
  const payment=await one(pool,'SELECT id,reference,amount,provider_status,created_at FROM payments WHERE claim_id=$1',[row.id]);
  res.json({...row,documents:documents.rows,events:events.rows,payment});
});
claims.post('/claims',roles('policyholder'),async(req,res)=>{
  const d=claimInput.parse(req.body);
  const p=requireRow(await one(pool,'SELECT * FROM policies WHERE id=$1 AND customer_id=$2',[d.policy_id,req.user.id]));
  const calculated=await service(process.env.PREMIUM_URL,'/eligibility',{
    starts_on:p.starts_on,ends_on:p.ends_on,incident_on:d.incident_on,peril:d.peril,coverage:p.coverage,
    exclusions:p.exclusions,amount:d.amount,limit:p.sum_insured,deductible:p.deductible,version:p.rule_version});
  res.status(201).json(await transaction(async db=>{
    const row=await one(db,`INSERT INTO claims(policy_id,customer_id,incident_ref,incident_on,peril,description,amount,payable)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [p.id,req.user.id,d.incident_ref,d.incident_on,d.peril,d.description,d.amount,calculated.payable]);
    await audit(db,req,'claim.submitted',row.id);
    return row;
  }));
});
async function transition(db,req,c,status,message) {
  const row=await one(db,`UPDATE claims SET status=$2,assigned_to=CASE WHEN $2='review' THEN $3 ELSE assigned_to END,
    reviewed_at=CASE WHEN $2 IN ('approved','rejected') THEN now() ELSE reviewed_at END WHERE id=$1 RETURNING *`,
    [c.id,status,req.user.id]);
  await db.query('INSERT INTO claim_events(claim_id,actor_id,action,note) VALUES($1,$2,$3,$4)',[c.id,req.user.id,status,message]);
  await audit(db,req,'claim.'+status,c.id);
  await db.query('INSERT INTO notifications(user_id,message) VALUES($1,$2)',[c.customer_id,'Claim '+c.incident_ref+' is '+status+'.']);
  return row;
}
claims.post('/claims/:id/assign',staff,async(req,res)=>{
  res.json(await transaction(async db=>{
    const c=await getClaim(db,req,true);
    requireState(['submitted','appealed'].includes(c.status),'Claim cannot be assigned in its current state');
    return transition(db,req,c,'review','Assigned to a claims officer');
  }));
});
claims.post('/claims/:id/assessment',staff,async(req,res)=>{
  const d=z.object({decision:z.enum(['approved','rejected']),note}).parse(req.body);
  res.json(await transaction(async db=>{
    const c=await getClaim(db,req,true);
    requireState(c.status==='review'&&c.assigned_to===req.user.id,'Claim must be in your review queue');
    if(d.decision==='approved') requireState(await one(db,"SELECT 1 FROM documents WHERE claim_id=$1 AND status='ready' LIMIT 1",[c.id]),
      'At least one processed document is required for approval');
    return transition(db,req,c,d.decision,d.note);
  }));
});
claims.post('/claims/:id/appeal',roles('policyholder'),async(req,res)=>{
  const d=z.object({note}).parse(req.body);
  res.json(await transaction(async db=>{
    const c=await getClaim(db,req,true);
    requireState(c.status==='rejected','Only a rejected claim may be appealed');
    return transition(db,req,c,'appealed',d.note);
  }));
});
claims.post('/claims/:id/settlement',roles('finance'),async(req,res)=>{
  const input=z.object({sandbox_result:z.enum(['succeeded','failed']).optional()}).strict().parse(req.body);
  if(input.sandbox_result&&process.env.DEMO_MODE!=='true')throw new Problem(403,'Sandbox outcome control is demo-only');
  const key=id.parse(req.get('idempotency-key'));
  let payment=await transaction(async db=>{
    const c=await getClaim(db,req,true);
    const previous=await one(db,'SELECT * FROM payments WHERE claim_id=$1',[c.id]);
    if(previous?.idempotency_key===key) return previous;
    if(previous?.provider_status==='failed'&&c.status==='approved'){
      requireState(previous.attempts<10,'Payment retry limit has been reached');
      return one(db,`UPDATE payments SET idempotency_key=$2,provider_status='pending',initiated_by=$3,
        attempts=attempts+1,reference='SIM-'||claim_id::text||'-'||(attempts+1)::text WHERE id=$1 RETURNING *`,
        [previous.id,key,req.user.id]);
    }
    requireState(c.status==='approved'&&!previous,'Only an unpaid approved claim can be settled');
    return one(db,`INSERT INTO payments(claim_id,idempotency_key,amount,reference,provider_status,initiated_by)
      VALUES($1,$2,$3,'SIM-'||$1::uuid::text,'pending',$4) RETURNING *`,[c.id,key,c.payable,req.user.id]);
  });
  if(payment.provider_status==='pending')await sendSandboxCallback(payment,input.sandbox_result||'succeeded');
  payment=await one(pool,'SELECT * FROM payments WHERE id=$1',[payment.id]);
  res.json(payment);
});
