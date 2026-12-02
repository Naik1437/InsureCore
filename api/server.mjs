import {pathToFileURL} from 'node:url';
import express from 'express';
import helmet from 'helmet';
import {rateLimit} from 'express-rate-limit';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import swagger from 'swagger-ui-express';
import {ZodError,z} from 'zod';
import {authenticate,auth,roles} from './auth.mjs';
import {dashboard} from './dashboard.mjs';
import {catalog} from './catalog.mjs';
import {policies} from './policies.mjs';
import {claims} from './claims.mjs';
import {documents} from './documents.mjs';
import {pool,Problem,service} from './db.mjs';
import {ensureBucket,queue} from './storage.mjs';
import {applyPaymentCallback,verifyPaymentCallback} from './payment-sandbox.mjs';
import {log,responseGuard} from './redact.mjs';
import {evaluateAlerts,metricsText,record} from './monitoring.mjs';

export const app=express();
app.disable('x-powered-by');
if(process.env.TRUST_PROXY==='true') app.set('trust proxy',1);
app.use((req,res,next)=>{
  req.id=randomUUID();
  res.set('X-Request-ID',req.id);
  res.on('finish',()=>{
    record(res.statusCode);
    log('info',{request_id:req.id,method:req.method,route:req.route?.path,status:res.statusCode});
  });
  next();
});
app.use(helmet({contentSecurityPolicy:{directives:{upgradeInsecureRequests:null,scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'"]}}}));
app.get('/health',(_req,res)=>res.json({status:'ok'}));
app.get('/ready',async(_req,res)=>{
  const dependencies=await Promise.allSettled([pool.query('SELECT 1'),queue.waitUntilReady().then(r=>r.ping()),
    ensureBucket(),service(process.env.PREMIUM_URL,'/ready'),service(process.env.ANALYTICS_URL,'/ready')]);
  const ready=dependencies.every(d=>d.status==='fulfilled');
  res.status(ready?200:503).json({status:ready?'ready':'degraded',
    dependencies:Object.fromEntries(['postgres','redis','storage','premium','analytics'].map((name,i)=>[name,dependencies[i].status]))});
});
// Metrics are for internal scrapers: requests forwarded by the public proxy need the scrape token.
export function metricsAllowed(req) {
  const token=process.env.METRICS_TOKEN;
  if(token&&token.length>=24&&req.get('authorization')==='Bearer '+token) return true;
  return !req.get('x-forwarded-for');
}
app.get('/metrics',async(req,res)=>{
  if(!metricsAllowed(req)) throw new Problem(404,'Endpoint was not found');
  let alerts;
  try {alerts=await evaluateAlerts();} catch {alerts=undefined;}
  res.type('text/plain').send(metricsText(alerts));
});
const spec=JSON.parse(readFileSync(new URL('./openapi.json',import.meta.url),'utf8'));
app.get('/openapi.json',(_req,res)=>res.json(spec));
app.use('/docs',swagger.serve,swagger.setup(spec));
app.use('/v1',responseGuard);
app.use('/v1',rateLimit({limit:300,windowMs:60000}),express.json({limit:'64kb',verify:(req,_res,buffer)=>{req.rawBody=Buffer.from(buffer);}}),(req,res,next)=>{
  res.set('Cache-Control','no-store');
  const origin=req.get('origin');
  if(!['GET','HEAD','OPTIONS'].includes(req.method)&&origin&&origin!==process.env.PUBLIC_ORIGIN)
    throw new Problem(403,'Request origin is not allowed');
  next();
});
app.use('/v1/auth',auth);
app.post('/v1/integrations/payments/callback',rateLimit({limit:120,windowMs:60000}),async(req,res)=>{
  const timestamp=req.get('x-payment-timestamp');
  if(!verifyPaymentCallback(req.rawBody?.toString('utf8')||'',timestamp,req.get('x-payment-signature')))
    throw new Problem(401,'Payment callback signature is invalid or expired');
  const event=z.object({event_id:z.string().uuid(),reference:z.string().min(8).max(100),
    amount:z.string().regex(/^\d{1,12}\.\d{2}$/),status:z.enum(['succeeded','failed'])}).strict().parse(req.body);
  res.json(await applyPaymentCallback(event,req.id));
});
app.get('/v1/monitoring/alerts',authenticate,roles('admin'),async(_req,res)=>res.json({items:await evaluateAlerts()}));
app.use('/v1',authenticate,dashboard,catalog,policies,claims,documents);
app.use((_req,_res,next)=>next(new Problem(404,'Endpoint was not found')));
app.use((error,req,res,next)=>{
  if(res.headersSent) return next(error);
  let status=500,message='An internal error occurred',fields;
  if(error instanceof Problem) {status=error.status;message=error.message;}
  else if(error instanceof ZodError) {status=422;message='Check the values you entered';
    fields=error.issues.map(issue=>({field:issue.path.join('.'),message:issue.message}));}
  else if(error.code==='23505') {status=409;message='This record or operation already exists';}
  else if(error.code==='LIMIT_FILE_SIZE'||error.status===413) {status=413;message='The file or request is too large';}
  else if(error.code?.startsWith('LIMIT_')||error.status===400) {status=400;message='The request could not be read';}
  if(status===500) log('error',{request_id:req.id,error:error.name,code:error.code});
  res.status(status).json({error:{message,fields,request_id:req.id}});
});
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const server=app.listen(process.env.PORT||4172,'0.0.0.0');
  for(const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>{
    server.close(async()=>{await queue.close();await pool.end();});
  });
}

