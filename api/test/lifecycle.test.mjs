import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import request from 'supertest';

if(!process.env.PAYMENT_WEBHOOK_SECRET) {
  const env=readFileSync(resolve(import.meta.dirname,'../../.env'),'utf8');
  process.env.PAYMENT_WEBHOOK_SECRET=env.match(/^PAYMENT_WEBHOOK_SECRET=(.*)$/m)?.[1];
}

const target=process.env.TEST_BASE_URL||'http://localhost:3172/api';
const guest=request(target);
async function signIn(role) {
  const result=await guest.post('/v1/auth/login').send({email:role+'@insurecore.test',password:'DemoInsure!2026'});
  assert.equal(result.status,200,JSON.stringify(result.body));
  assert.equal(result.body.user.role,role);
  const cookies=result.headers['set-cookie'].map(cookie=>cookie.split(';')[0]).join('; ');
  return {get:path=>guest.get('/v1'+path).set('Cookie',cookies),post:path=>guest.post('/v1'+path).set('Cookie',cookies)};
}
test('persisted lifecycle, eligibility, evidence permissions and financial concurrency',async()=>{
  const [holder,agent,underwriter,claims,finance,admin]=await Promise.all(
    ['policyholder','agent','underwriter','claims','finance','admin'].map(signIn));
  await guest.get('/v1/quotes').expect(401);
  await guest.get('/v1/policies').set('Cookie','ic_access=tampered.jwt.value').expect(401);
  const {body:{items:[product]}}=await holder.get('/products').expect(200);
  const home=(await holder.get('/products').expect(200)).body.items.find(item=>item.code==='home');
  assert.ok(product && home);
  const quote=await holder.post('/quotes').send({product_id:home.id,sum_insured:'100000.00',risk:'standard',premium:'1.00'}).expect(201);
  assert.equal(quote.body.premium,'2500.00');
  const quotePath='/quotes/'+quote.body.id;
  await agent.post(quotePath+'/decision').send({decision:'approved',note:'Unauthorized'}).expect(403);
  await underwriter.post(quotePath+'/decision').send({decision:'approved',note:'Rated terms accepted'}).expect(200);
  assert.equal((await holder.get('/quotes?q='+quote.body.id).expect(200)).body.items[0].status,'approved');
  const incident=new Date().toISOString().slice(0,10);
  const issued=await underwriter.post(quotePath+'/issue').send({starts_on:incident}).expect(201);
  const identity='SYN-'+randomUUID().replace(/-/g,'').slice(0,8).toUpperCase();
  const otherCustomer=await admin.post('/customers').send({name:'Synthetic Other',email:'other-'+randomUUID()+'@insurecore.test',
    password:'DemoInsure!2026',identity_reference:identity}).expect(201);
  const customerId=otherCustomer.body.id;
  const agentQuote=await agent.post('/quotes').send({customer_id:customerId,product_id:home.id,sum_insured:'100000.00',risk:'standard'}).expect(201);
  const agentQuotePath='/quotes/'+agentQuote.body.id;
  await underwriter.post(agentQuotePath+'/decision').send({decision:'approved',note:'Synthetic agent renewal workflow'}).expect(200);
  const agentPolicy=await agent.post(agentQuotePath+'/issue').send({starts_on:incident}).expect(201);
  const renewed=await agent.post('/policies/'+agentPolicy.body.id+'/renew').send({}).expect(201);
  assert.equal(renewed.body.previous_id,agentPolicy.body.id);
  assert.equal(renewed.body.starts_on,new Date(Date.parse(agentPolicy.body.ends_on+'T00:00:00Z')+86400000).toISOString().slice(0,10));
  const persistedRenewal=(await agent.get('/policies/'+renewed.body.id).expect(200)).body;
  assert.equal(persistedRenewal.previous_id,agentPolicy.body.id);
  await agent.post('/policies/'+agentPolicy.body.id+'/renew').send({}).expect(409);
  await holder.get('/policies/'+agentPolicy.body.id).expect(404);
  const requestEndorsement=await agent.post('/policies/'+agentPolicy.body.id+'/endorsements')
    .send({note:'Increase declared value',changes:{sum_insured:'120000.00',deductible:'750.00'}}).expect(201);
  assert.equal(requestEndorsement.body.status,'pending');
  await agent.post('/endorsements/'+requestEndorsement.body.id+'/decision')
    .send({decision:'approved',note:'unauthorized review'}).expect(403);
  await agent.post('/policies/'+agentPolicy.body.id+'/endorsements').send({note:'Missing changes',changes:{}}).expect(422);
  await underwriter.post('/endorsements/'+requestEndorsement.body.id+'/decision')
    .send({decision:'approved',note:'Value evidence accepted'}).expect(200);
  const endorsed=await underwriter.get('/policies/'+agentPolicy.body.id).expect(200);
  assert.equal(endorsed.body.sum_insured,'120000.00');
  assert.equal(endorsed.body.deductible,'750.00');
  assert.equal(endorsed.body.endorsements[0].status,'approved');
  const base={policy_id:issued.body.id,incident_ref:'QA-'+randomUUID(),incident_on:incident,
    peril:'fire',description:'Synthetic smoke damage',amount:'2500.20'};
  const expiry=await holder.post('/claims').send({...base,incident_on:'2019-12-31'}).expect(422);
  assert.match(expiry.body.error.message,/policy period/);
  await holder.post('/claims').send({...base,peril:'war'}).expect(422);
  const submitted=await holder.post('/claims').send(base).expect(201);
  assert.equal(submitted.body.payable,'2000.20');
  await holder.post('/claims').send(base).expect(409);
  const appealCase=await holder.post('/claims').send({...base,incident_ref:'QA-APPEAL-'+randomUUID(),description:'Synthetic appeal workflow'}).expect(201);
  const appealPath='/claims/'+appealCase.body.id;
  await claims.post(appealPath+'/assign').send({}).expect(200);
  await claims.post(appealPath+'/assessment').send({decision:'rejected',note:'Synthetic exclusion review'}).expect(200);
  const appealed=await holder.post(appealPath+'/appeal').send({note:'Request a second review'}).expect(200);
  assert.equal(appealed.body.status,'appealed');
  assert.equal((await holder.get(appealPath).expect(200)).body.status,'appealed');
  const path='/claims/'+submitted.body.id;
  await claims.post(path+'/assign').send({}).expect(200);
  const approve=()=>claims.post(path+'/assessment').send({decision:'approved',note:'Evidence reviewed'});
  const missing=await approve().expect(409);
  assert.match(missing.body.error.message,/processed document/);
  assert.equal((await holder.get(path).expect(200)).body.status,'review');
  await holder.post(path+'/documents').attach('evidence',Buffer.from('invalid'),{filename:'bad.pdf'}).expect(422);
  const uploaded=await holder.post(path+'/documents').attach('evidence',Buffer.from('%PDF-1.4\n%%EOF'),{filename:'synthetic.pdf'}).expect(202);
  const documentPath=path+'/documents/'+uploaded.body.id;
  await finance.get(documentPath).expect(403);
  await agent.get(documentPath).expect(403);
  let state;
  for(let i=0;i<30;i++){
    state=(await claims.get(path).expect(200)).body.documents[0].status;
    if(state==='ready')break;
    await new Promise(resolve=>setTimeout(resolve,500));
  }
  assert.equal(state,'ready');
  await claims.get(documentPath).expect(200);
  const approvals=await Promise.all([approve(),approve()]);
  assert.deepEqual(approvals.map(result=>result.status).sort(),[200,409]);
  const key=randomUUID();
  await guest.post('/v1/integrations/payments/callback').send({}).expect(401);
  const settle=(value,body={})=>finance.post(path+'/settlement').set('Idempotency-Key',value).send(body);
  const failedPayout=await settle(key,{sandbox_result:'failed'}).expect(200);
  assert.equal(failedPayout.body.provider_status,'failed');
  assert.equal((await holder.get(path).expect(200)).body.status,'approved');
  assert.equal((await settle(key).expect(200)).body.provider_status,'failed');
  const retryKey=randomUUID();
  const settlements=await Promise.all([settle(retryKey),settle(retryKey)]);
  assert.deepEqual(settlements.map(result=>result.status),[200,200]);
  assert.equal(settlements[0].body.id,settlements[1].body.id);
  assert.equal(settlements[0].body.attempts,2);
  await settle(randomUUID()).expect(409);
  const persisted=(await holder.get(path).expect(200)).body;
  assert.equal(persisted.status,'settled');
  assert.equal(persisted.payment.amount,'2000.20');
  assert.equal(persisted.events.filter(event=>event.action==='approved').length,1);
  assert.equal(persisted.events.filter(event=>event.action==='settled').length,1);
  const event={event_id:randomUUID(),reference:persisted.payment.reference,amount:'2000.20',status:'succeeded'};
  const raw=JSON.stringify(event),timestamp=String(Date.now());
  const signature=createHmac('sha256',process.env.PAYMENT_WEBHOOK_SECRET).update(timestamp+'.').update(raw).digest('hex');
  const expiredTimestamp=String(Date.now()-6*60*1000);
  const expiredSignature=createHmac('sha256',process.env.PAYMENT_WEBHOOK_SECRET)
    .update(expiredTimestamp+'.').update(raw).digest('hex');
  await guest.post('/v1/integrations/payments/callback').set('Content-Type','application/json')
    .set('X-Payment-Timestamp',expiredTimestamp).set('X-Payment-Signature',expiredSignature).send(raw).expect(401);
  const callback=()=>guest.post('/v1/integrations/payments/callback').set('Content-Type','application/json')
    .set('X-Payment-Timestamp',timestamp).set('X-Payment-Signature',signature).send(raw);
  await guest.post('/v1/integrations/payments/callback').set('X-Payment-Timestamp',timestamp)
    .set('X-Payment-Signature','0'.repeat(64)).send(raw).expect(401);
  const callbackReplay=await Promise.all([callback(),callback()]);
  assert.deepEqual(callbackReplay.map(result=>result.status),[200,200]);
  assert.deepEqual(callbackReplay.map(result=>result.body.duplicate).sort(),[false,true]);
  await callback().expect(200,{accepted:true,duplicate:true});
  const audit=(await admin.get('/audit').expect(200)).body.items;
  assert.equal(audit.filter(event=>event.target_id===submitted.body.id&&event.action==='claim.settled').length,1);
  await holder.post('/auth/logout').send({}).expect(204);
  await holder.get(path).expect(401);
});
