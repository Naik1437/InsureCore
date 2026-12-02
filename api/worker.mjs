import {Worker} from 'bullmq';
import {deliverNotification,deliverSmsNotification} from './email-worker.mjs';
import {pool,one} from './db.mjs';
import {queue,redis,queueName,readObject,mediaType} from './storage.mjs';

const worker=new Worker(queueName,async job=>{
  const doc=await one(pool,'SELECT * FROM documents WHERE id=$1',[job.data.id]);
  if(!doc || doc.status!=='queued') return;
  const file=await readObject(doc.object_key);
  const bytes=Buffer.from(await file.Body.transformToByteArray());
  if(mediaType(bytes)!==doc.media_type) throw new Error('Evidence format mismatch');
  await pool.query("UPDATE documents SET status='ready' WHERE id=$1 AND status='queued'",[doc.id]);
},{connection:{...redis,maxRetriesPerRequest:null},concurrency:2});
worker.on('error',error=>console.error(JSON.stringify({component:'document-worker',error:error.name})));
async function dispatch() {
  const {rows}=await pool.query("SELECT id FROM documents WHERE status='queued' ORDER BY created_at LIMIT 100");
  for(const {id} of rows) {
    const previous=await queue.getJob(id);
    if(previous && await previous.getState()==='failed') {
      await pool.query("UPDATE documents SET status='failed' WHERE id=$1 AND status='queued'",[id]);
      await previous.remove();
    } else if(!previous) {
      await queue.add('validate',{id},{jobId:id,attempts:4,backoff:{type:'exponential',delay:1000},removeOnComplete:true});
    }
  }
}
let timer;
let running;
async function cycle() {
  try {
    const results=await Promise.allSettled([dispatch(),deliverNotification(),deliverSmsNotification()]);
    for(const result of results) if(result.status==='rejected') throw result.reason;
  }
  catch(error) { console.error(JSON.stringify({component:'evidence-dispatch',error:error.name})); }
}
timer=setInterval(()=>{if(!running) running=cycle().finally(()=>{running=undefined});},1500);
for(const signal of ['SIGINT','SIGTERM']) process.once(signal,async()=>{
  clearInterval(timer);
  await running;
  await worker.close();
  await queue.close();
  await pool.end();
});
