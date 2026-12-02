import {Router} from 'express';
import {pool} from './db.mjs';

export const dashboard=Router();
const policyholder=[
  ['Quotes requested','SELECT count(*) FROM quotes WHERE customer_id=$1'],
  ['Active policies','SELECT count(*) FROM policies WHERE customer_id=$1 AND current_date BETWEEN starts_on AND ends_on'],
  ['Open claims',"SELECT count(*) FROM claims WHERE customer_id=$1 AND status IN ('submitted','review','appealed')"],
];
const agent=[
  ['Quotes created','SELECT count(*) FROM quotes WHERE created_by=$1'],
  ['Ready to issue',"SELECT count(*) FROM quotes WHERE created_by=$1 AND status='approved'"],
  ['Policies issued',"SELECT count(*) FROM quotes WHERE created_by=$1 AND status='issued'"],
];
const staff={
  underwriter:[['Awaiting decisions',"SELECT count(*) FROM quotes WHERE status='pending'"],['Ready to issue',"SELECT count(*) FROM quotes WHERE status='approved'"],['Policies issued','SELECT count(*) FROM policies']],
  claims:[['Unassigned claims',"SELECT count(*) FROM claims WHERE status IN ('submitted','appealed')"],['Under review',"SELECT count(*) FROM claims WHERE status='review'"],['Evidence pending',"SELECT count(*) FROM documents WHERE status='queued'"]],
  finance:[['Ready to settle',"SELECT count(*) FROM claims WHERE status='approved'"],['Settlements','SELECT count(*) FROM payments'],['Amount settled','SELECT coalesce(sum(amount),0)::numeric(20,2) AS count FROM payments',true]],
  admin:[['Policyholders',"SELECT count(*) FROM users WHERE role='policyholder'"],['Insurance products','SELECT count(*) FROM products'],['Audit events','SELECT count(*) FROM audit']]
};
dashboard.get('/dashboard',async(req,res)=>{
  const scoped=['policyholder','agent'].includes(req.user.role);
  const tiles=req.user.role==='policyholder'?policyholder:req.user.role==='agent'?agent:staff[req.user.role];
  const metrics=await Promise.all(tiles.map(async ([label,sql,money])=>{
    const result=await pool.query(sql,scoped?[req.user.id]:[]);
    return {label,value:result.rows[0].count,money:Boolean(money)};
  }));
  res.json({metrics});
});
