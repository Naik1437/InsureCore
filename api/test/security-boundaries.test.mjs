import assert from 'node:assert/strict';
import {test} from 'node:test';
import request from 'supertest';

const api=request(process.env.TEST_BASE_URL||'http://localhost:3172/api');
async function signedIn(role){
  const response=await api.post('/v1/auth/login').send({email:role+'@insurecore.test',password:'DemoInsure!2026'}).expect(200);
  const cookie=response.headers['set-cookie'].map(value=>value.split(';')[0]).join('; ');
  return {get:path=>api.get('/v1'+path).set('Cookie',cookie),post:path=>api.post('/v1'+path).set('Cookie',cookie)};
}
test('role boundaries reject admin and finance underwriting; malformed quote errors stay safe',async()=>{
  const [agent,admin,finance]=await Promise.all(['agent','admin','finance'].map(signedIn));
  const [products,customers]=await Promise.all([agent.get('/products'),agent.get('/customers')]);
  assert.equal(products.status,200); assert.equal(customers.status,200);
  const quote=await agent.post('/quotes').send({product_id:products.body.items[0].id,customer_id:customers.body.items[0].id,sum_insured:'200000',risk:'standard'}).expect(201);
  for(const role of [admin,finance]){
    const denied=await role.post('/quotes/'+quote.body.id+'/decision').send({decision:'approved',note:'unauthorized synthetic attempt'}).expect(403);
    assert.doesNotMatch(JSON.stringify(denied.body),/stack|password|secret|token/i);
  }
  const unknown='00000000-0000-4000-8000-000000000099';
  await admin.post('/claims/'+unknown+'/settlement').send({}).expect(403);
  await admin.post('/endorsements/'+unknown+'/decision').send({decision:'approved'}).expect(403);
  await finance.post('/products').send({}).expect(403);
  await agent.post('/customers').send({}).expect(403);
  const invalid=await agent.post('/quotes').send({product_id:'invalid',customer_id:'invalid',sum_insured:'NaN',risk:'unknown'}).expect(422);
  assert.doesNotMatch(JSON.stringify(invalid.body),/stack|password|secret|token/i);
});
