import test from 'node:test';
import assert from 'node:assert/strict';
import {evidenceProcessor} from '../evidence-worker.mjs';

const pdf=Buffer.from('%PDF-1.4\n%%EOF');
test('actual document processor validates evidence and transitions queued row once',async()=>{
  const calls=[];
  const process=evidenceProcessor({
    getDocument:async id=>({id,status:'queued',object_key:'synthetic',media_type:'application/pdf'}),
    readObject:async()=>({Body:{transformToByteArray:async()=>pdf}}),
    markReady:async id=>calls.push(id)
  });
  assert.deepEqual(await process({data:{id:'doc-1'}}),{ready:'doc-1'});
  assert.deepEqual(calls,['doc-1']);
});

test('actual document processor ignores repeated completed work and rejects mismatched evidence bytes',async()=>{
  let updates=0;
  const done=evidenceProcessor({getDocument:async()=>({status:'ready'}),markReady:async()=>updates++});
  assert.deepEqual(await done({data:{id:'doc-1'}}),{ignored:true});
  assert.equal(updates,0);
  const invalid=evidenceProcessor({getDocument:async()=>({id:'doc-2',status:'queued',object_key:'x',media_type:'application/pdf'}),
    readObject:async()=>({Body:{transformToByteArray:async()=>Buffer.from('<html>')}}),markReady:async()=>updates++});
  await assert.rejects(invalid({data:{id:'doc-2'}}),/Evidence format mismatch/);
  assert.equal(updates,0);
});
