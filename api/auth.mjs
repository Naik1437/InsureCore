import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createHash, randomUUID } from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { pool, transaction, one, Problem } from './db.mjs';

const secret=process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw new Error('JWT_SECRET must have at least 32 characters');
const refreshSecret=process.env.REFRESH_SECRET;
if (!refreshSecret || refreshSecret.length < 32 || refreshSecret === secret) throw new Error('REFRESH_SECRET must be distinct');
const digest=token=>createHash('sha256').update(token).digest('hex');
function token(id, sid, kind) {
  return jwt.sign({sid,kind},kind==='access'?secret:refreshSecret,
    {subject:id,issuer:'insurecore',audience:'insurecore',expiresIn:kind==='access'?'10m':'7d',jwtid:randomUUID()});
}
function verify(value,kind) {
  try {
    const claims=jwt.verify(value,kind==='access'?secret:refreshSecret,
      {algorithms:['HS256'],issuer:'insurecore',audience:'insurecore'});
    if(claims.kind===kind) return claims;
  } catch { /* invalid credentials */ }
  throw new Problem(401,'Sign in to continue');
}
const cookieOptions={httpOnly:true,secure:process.env.SECURE_COOKIES==='true',sameSite:'strict',path:'/'};
function cookie(req,name) {
  return req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);
}
async function issue(db,res,user,sid=randomUUID()) {
  const refresh=token(user.id,sid,'refresh');
  await db.query(`INSERT INTO sessions(id,user_id,digest,expires_at) VALUES($1,$2,$3,now()+interval '7 days')
    ON CONFLICT(id) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at`,[sid,user.id,digest(refresh)]);
  return {user:{id:user.id,email:user.email,name:user.name,role:user.role},refresh,access:token(user.id,sid,'access')};
}
function sendSession(res, session) {
  res.cookie('ic_refresh',session.refresh,{...cookieOptions,maxAge:604800000});
  res.cookie('ic_access',session.access,{...cookieOptions,maxAge:600000});
  res.json({user:session.user});
}
export const auth=Router();
auth.post('/login',rateLimit({limit:15,windowMs:60000}),async(req,res)=>{
  const data=z.object({email:z.string().email().max(254),password:z.string().min(8).max(72)}).parse(req.body);
  const user=await one(pool,'SELECT * FROM users WHERE email=$1',[data.email.toLowerCase()]);
  if(!user || !await bcrypt.compare(data.password,user.password_hash)) throw new Problem(401,'Email or password is incorrect');
  sendSession(res,await issue(pool,res,user));
});
auth.post('/refresh',async(req,res)=>{
  const raw=cookie(req,'ic_refresh');
  const claims=verify(raw,'refresh');
  const session=await transaction(async db=>{
    const user=await one(db,`SELECT u.id,u.name,u.email,u.role,s.digest FROM sessions s JOIN users u ON u.id=s.user_id
      WHERE s.id=$1 AND s.user_id=$2 AND revoked_at IS NULL AND expires_at>now() FOR UPDATE OF s`,[claims.sid,claims.sub]);
    if(!user || user.digest!==digest(raw)) throw new Problem(401,'Session expired. Sign in again.');
    return issue(db,res,user,claims.sid);
  });
  sendSession(res,session);
});
export async function authenticate(req,_res,next) {
  const claims=verify(cookie(req,'ic_access'),'access');
  req.user=await one(pool,`SELECT u.id,u.email,u.name,u.role FROM users u JOIN sessions s ON s.user_id=u.id
    WHERE u.id=$1 AND s.id=$2 AND s.revoked_at IS NULL AND s.expires_at>now()`,[claims.sub,claims.sid]);
  if(!req.user) throw new Problem(401,'Session expired. Sign in again.');
  req.session=claims.sid;
  next();
}
auth.get('/me',authenticate,(req,res)=>res.json({user:req.user}));
auth.post('/logout',async(req,res)=>{
  const raw=cookie(req,'ic_refresh');
  if(raw) {
    try {
      const claims=verify(raw,'refresh');
      await pool.query('UPDATE sessions SET revoked_at=now() WHERE id=$1 AND user_id=$2 AND digest=$3',[claims.sid,claims.sub,digest(raw)]);
    } catch(error) { if(!(error instanceof Problem)) throw error; }
  }
  res.clearCookie('ic_access',cookieOptions).clearCookie('ic_refresh',cookieOptions).status(204).end();
});
export function roles(...allowed) {
  return (req,_res,next)=>{
    if(!allowed.includes(req.user.role)) throw new Problem(403,'Your role cannot perform this action');
    next();
  };
}
