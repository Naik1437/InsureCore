import {Router} from 'express';
import {z} from 'zod';
import bcrypt from 'bcryptjs';
import {roles} from './auth.mjs';
import {label,money} from './contracts.mjs';
import {audit, pool,transaction,one,service} from './db.mjs';

export const catalog=Router();
catalog.get('/products',async(_req,res)=>res.json({items:(await pool.query('SELECT * FROM products ORDER BY name LIMIT 200')).rows}));
catalog.post('/products',roles('admin'),async(req,res)=>{
  const d=z.object({code:label,name:z.string().trim().min(3).max(100),coverage:z.array(label).min(1).max(20),
    exclusions:z.array(label).max(20),base_rate:z.string().regex(/^(0\.\d{1,6}|1(\.0{1,6})?)$/).refine(v=>Number(v)>0),
    deductible:z.union([money,z.literal('0')])}).parse(req.body);
  res.status(201).json(await transaction(async db=>{
    const row=await one(db,`INSERT INTO products(code,name,coverage,exclusions,base_rate,deductible)
      VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,[d.code,d.name,d.coverage,d.exclusions,d.base_rate,d.deductible]);
    await audit(db,req,'product.created',row.id);
    return row;
  }));
});
catalog.get('/customers',roles('agent','admin'),async(_req,res)=>{
  const result=await pool.query("SELECT id,name FROM users WHERE role='policyholder' ORDER BY name LIMIT 200");
  res.json({items:result.rows});
});
catalog.post('/customers',roles('admin'),async(req,res)=>{
  const d=z.object({name:z.string().trim().min(3).max(100),email:z.string().email().max(254),
    password:z.string().min(12).max(64),identity_reference:z.string().regex(/^SYN-[A-Z0-9]{4,16}$/)}).parse(req.body);
  const hash=await bcrypt.hash(d.password,12);
  res.status(201).json(await transaction(async db=>{
    const user=await one(db,"INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,'policyholder') RETURNING id,name",
      [d.name,d.email.toLowerCase(),hash]);
    await audit(db,req,'customer.mock_identity_verified',user.id);
    return user;
  }));
});
catalog.get('/notifications',async(req,res)=>res.json({items:(await pool.query(
  'SELECT id,message,created_at FROM notifications WHERE user_id=$1 ORDER BY id DESC LIMIT 50',[req.user.id])).rows}));
catalog.get('/audit',roles('admin'),async(_req,res)=>res.json({items:(await pool.query(
  'SELECT id,actor_id,action,target_id,request_id,created_at FROM audit ORDER BY id DESC LIMIT 100')).rows}));
catalog.get('/analytics',roles('admin','claims','finance'),async(_req,res)=>{
  const {rows}=await pool.query("SELECT status,amount,created_at,reviewed_at FROM claims WHERE created_at>now()-interval '30 days' ORDER BY created_at DESC LIMIT 5001");
  const data=await service(process.env.ANALYTICS_URL,'/summary',{claims:rows.slice(0,5000)});
  res.json({...data,window_days:30,truncated:rows.length>5000});
});
