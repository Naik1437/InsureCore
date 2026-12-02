import assert from 'node:assert/strict';
import {test} from 'node:test';

process.env.PAYMENT_WEBHOOK_SECRET||='unit-test-only-synthetic-webhook-secret-0123456789';
const {sendSandboxCallback,verifyPaymentCallback,CALLBACK_ATTEMPTS}=await import('../payment-sandbox.mjs');
const payment={reference:'PAY-SYNTHETIC-1',amount:'2000.20'};

function recorder(responses) {
  const calls=[];
  const fetchImpl=async(_url,init)=>{
    calls.push(init);
    const next=responses[calls.length-1];
    if(next instanceof Error) throw next;
    return {ok:next<300,status:next};
  };
  return {calls,fetchImpl};
}

test('transient 5xx and network failures are redelivered with the same signed event',async()=>{
  const {calls,fetchImpl}=recorder([new Error('ECONNRESET'),503,200]);
  const result=await sendSandboxCallback(payment,'succeeded',{fetchImpl,delayMs:1});
  assert.equal(result.attempts,3);
  const bodies=new Set(calls.map(call=>call.body));
  assert.equal(bodies.size,1,'event_id and payload must be identical across redeliveries');
  assert.equal(JSON.parse(calls[0].body).event_id,result.event_id);
  assert.deepEqual(calls.map(call=>call.headers['X-Delivery-Attempt']),['1','2','3']);
  for(const call of calls)
    assert.equal(verifyPaymentCallback(call.body,call.headers['X-Payment-Timestamp'],call.headers['X-Payment-Signature']),true);
});

test('permanent 4xx rejection is not retried',async()=>{
  const {calls,fetchImpl}=recorder([401,200]);
  await assert.rejects(sendSandboxCallback(payment,'succeeded',{fetchImpl,delayMs:1}),error=>error.status===503);
  assert.equal(calls.length,1);
});

test('delivery gives up after the bounded attempt budget',async()=>{
  const {calls,fetchImpl}=recorder([500,502,503,200]);
  await assert.rejects(sendSandboxCallback(payment,'failed',{fetchImpl,delayMs:1}),
    error=>error.status===503&&/could not be verified/.test(error.message));
  assert.equal(calls.length,CALLBACK_ATTEMPTS);
});

test('tampered or stale callbacks fail signature validation',()=>{
  const raw=JSON.stringify({event_id:'x',reference:payment.reference,amount:'2000.20',status:'succeeded'});
  assert.equal(verifyPaymentCallback(raw,String(Date.now()),'0'.repeat(64)),false);
  assert.equal(verifyPaymentCallback(raw,String(Date.now()-10*60*1000),'a'.repeat(64)),false);
  assert.equal(verifyPaymentCallback(raw,'not-a-time','a'.repeat(64)),false);
});
