import {createHash,createHmac,timingSafeEqual,randomUUID} from 'node:crypto';
import {transaction,one,requireRow,Problem} from './db.mjs';

const secret=process.env.PAYMENT_WEBHOOK_SECRET;
if(!secret||secret.length<32) throw new Error('PAYMENT_WEBHOOK_SECRET must have at least 32 characters');
if(secret===process.env.JWT_SECRET||secret===process.env.REFRESH_SECRET||
  secret===process.env.S3_SECRET_KEY||secret===process.env.POSTGRES_PASSWORD)
  throw new Error('PAYMENT_WEBHOOK_SECRET must be distinct from other application secrets');
export function signPaymentCallback(raw,timestamp){
  return createHmac('sha256',secret).update(timestamp+'.').update(raw).digest('hex');
}
export function verifyPaymentCallback(raw,timestamp,signature){
  if(!/^\d{10,13}$/.test(timestamp||'')||!/^([a-f\d]{64})$/i.test(signature||''))return false;
  const sent=Number(timestamp);const millis=timestamp.length===10?sent*1000:sent;
  if(Math.abs(Date.now()-millis)>5*60*1000)return false;
  const expected=Buffer.from(signPaymentCallback(raw,timestamp),'hex');
  const received=Buffer.from(signature,'hex');
  return received.length===expected.length&&timingSafeEqual(received,expected);
}
export async function applyPaymentCallback(event,requestId){
  return transaction(async db=>{
    const payment=requireRow(await one(db,'SELECT * FROM payments WHERE reference=$1 FOR UPDATE',[event.reference]),'Payment reference was not found');
    if(payment.amount!==event.amount) throw new Problem(422,'Payment amount does not match');
    const hash=createHash('sha256').update(JSON.stringify(event)).digest('hex');
    const prior=await one(db,'SELECT payment_id,payload_sha256 FROM payment_provider_events WHERE event_id=$1',[event.event_id]);
    if(prior){
      if(prior.payment_id!==payment.id||prior.payload_sha256!==hash)throw new Problem(409,'Callback event identifier was reused');
      return {accepted:true,duplicate:true};
    }
    await db.query('INSERT INTO payment_provider_events(event_id,payment_id,payload_sha256) VALUES($1,$2,$3)',[event.event_id,payment.id,hash]);
    if(payment.provider_status==='pending'){
      await db.query('UPDATE payments SET provider_status=$2 WHERE id=$1',[payment.id,event.status]);
      if(event.status==='succeeded'){
        const claim=await one(db,"UPDATE claims SET status='settled' WHERE id=$1 AND status='approved' RETURNING id,customer_id,incident_ref",[payment.claim_id]);
        if(!claim)throw new Problem(409,'Claim is no longer awaiting payout');
        await db.query("INSERT INTO claim_events(claim_id,actor_id,action,note) VALUES($1,$2,'settled',$3)",[claim.id,payment.initiated_by,'Sandbox payout '+payment.reference]);
        await db.query('INSERT INTO audit(actor_id,action,target_id,request_id) VALUES($1,$2,$3,$4)',[payment.initiated_by,'claim.settled',claim.id,requestId]);
        await db.query('INSERT INTO notifications(user_id,message) VALUES($1,$2)',[claim.customer_id,'Claim '+claim.incident_ref+' has been settled.']);
      }else{
        await db.query('INSERT INTO audit(actor_id,action,target_id,request_id) VALUES($1,$2,$3,$4)',
          [payment.initiated_by,'payment.sandbox.failed',payment.claim_id,requestId]);
      }
    } else if(payment.provider_status!==event.status) throw new Problem(409,'Payment already has a different final status');
    return {accepted:true,duplicate:false};
  });
}
// Provider-style webhook delivery: the same signed event is redelivered on network errors or 5xx
// (bounded exponential backoff). Redelivery is safe because the receiver deduplicates by event_id.
// 4xx responses are permanent rejections and are not retried.
export const CALLBACK_ATTEMPTS=3;
export async function sendSandboxCallback(payment,status='succeeded',{fetchImpl=fetch,delayMs=200}={}){
  const event={event_id:randomUUID(),reference:payment.reference,amount:String(payment.amount),status};
  const raw=JSON.stringify(event);
  let last;
  for(let attempt=1;attempt<=CALLBACK_ATTEMPTS;attempt++){
    const timestamp=String(Date.now());
    try{
      last=await fetchImpl(`http://127.0.0.1:${process.env.PORT||4172}/v1/integrations/payments/callback`,{
        method:'POST',headers:{'Content-Type':'application/json','X-Payment-Timestamp':timestamp,
          'X-Payment-Signature':signPaymentCallback(raw,timestamp),'X-Delivery-Attempt':String(attempt)},
        body:raw,signal:AbortSignal.timeout(3000)});
      if(last.ok) return {event_id:event.event_id,attempts:attempt};
      if(last.status<500) throw new Problem(503,'Payment sandbox callback could not be verified');
    }catch(error){
      if(error instanceof Problem) throw error;
      last=undefined;
    }
    if(attempt<CALLBACK_ATTEMPTS) await new Promise(resolve=>setTimeout(resolve,delayMs*2**(attempt-1)));
  }
  throw new Problem(503,last?'Payment sandbox callback could not be verified':'Payment sandbox callback is temporarily unavailable');
}
