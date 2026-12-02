import nodemailer from 'nodemailer';
import {one,transaction} from './db.mjs';

const host=process.env.SMTP_HOST;
const transport=host && nodemailer.createTransport({
  host,port:1025,secure:false,ignoreTLS:true,connectionTimeout:3000,greetingTimeout:3000,socketTimeout:3500,
});
export async function deliverNotification() {
  if(!transport) return;
  await transaction(async db=>{
    const notification=await one(db,`SELECT n.id,n.message,n.email_attempts,u.email
      FROM notifications n JOIN users u ON u.id=n.user_id
      WHERE n.email_delivered_at IS NULL AND n.email_attempts<5 AND n.email_next_attempt_at<=now()
      ORDER BY n.email_next_attempt_at,n.id LIMIT 1 FOR UPDATE OF n SKIP LOCKED`);
    if(!notification) return;
    try {
      await transport.sendMail({from:'notifications@insurecore.test',to:notification.email,
        subject:'InsureCore activity',text:notification.message,messageId:'<notification-'+notification.id+'@insurecore.test>'});
    } catch(error) {
      const delay=2**notification.email_attempts;
      await db.query(`UPDATE notifications SET email_attempts=email_attempts+1,
        email_next_attempt_at=now()+($2 * interval '1 minute') WHERE id=$1`,[notification.id,delay]);
      console.error(JSON.stringify({component:'email-sandbox',notification_id:notification.id,error:error.code||error.name}));
      return;
    }
    await db.query('UPDATE notifications SET email_delivered_at=now() WHERE id=$1',[notification.id]);
  });
}

export async function deliverSmsNotification(){
  const maxFailures=Number(process.env.SMS_SANDBOX_FAIL_ATTEMPTS||0);
  await transaction(async db=>{
    const n=await one(db,`SELECT id,user_id,message,sms_attempts FROM notifications
      WHERE sms_delivered_at IS NULL AND sms_attempts<5 AND sms_next_attempt_at<=now()
      ORDER BY sms_next_attempt_at,id LIMIT 1 FOR UPDATE SKIP LOCKED`);
    if(!n)return;
    if(n.sms_attempts<maxFailures){
      const delay=2**n.sms_attempts;
      await db.query(`UPDATE notifications SET sms_attempts=sms_attempts+1,
        sms_next_attempt_at=now()+($2 * interval '1 minute') WHERE id=$1`,[n.id,delay]);
      console.info(JSON.stringify({component:'sms-sandbox',notification_id:n.id,attempt:'retry'}));
      return;
    }
    await db.query(`WITH values_to_send AS (SELECT $1::bigint AS id,$2::uuid AS user_id)
      INSERT INTO sms_deliveries(notification_id,destination,provider_reference)
      SELECT id,'sandbox:'||user_id::text,'SMS-'||id::text FROM values_to_send
      ON CONFLICT(notification_id) DO NOTHING`,[n.id,n.user_id]);
    await db.query('UPDATE notifications SET sms_delivered_at=now() WHERE id=$1',[n.id]);
  });
}
