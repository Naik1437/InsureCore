import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {service,Problem} from '../db.mjs';

test('premium calculation outage fails closed with a generic 503', async()=>{
  await assert.rejects(service('http://127.0.0.1:1','/rate',{value:'100'}),error=>{
    assert.ok(error instanceof Problem);
    assert.equal(error.status,503);
    assert.equal(error.message,'Calculation service is temporarily unavailable');
    return true;
  });
});

test('synthetic premium outage is contained and succeeds after dependency recovery', async t=>{
  let unavailable=true, requests=0;
  const mock=createServer((_req,res)=>{
    requests++;
    res.setHeader('Content-Type','application/json');
    if(unavailable){res.statusCode=503;res.end(JSON.stringify({detail:'synthetic internal outage detail'}));return;}
    res.end(JSON.stringify({premium:'2.50',version:'2026.1'}));
  });
  await new Promise(resolve=>mock.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise((resolve,reject)=>mock.close(error=>error?reject(error):resolve())));
  const address=mock.address();
  assert.ok(address&&typeof address==='object');
  const endpoint=`http://127.0.0.1:${address.port}`;
  await assert.rejects(service(endpoint,'/rate',{value:'100',rate:'0.025'}),error=>{
    assert.ok(error instanceof Problem);
    assert.equal(error.status,503);
    assert.equal(error.message,'Calculation could not be completed');
    assert.doesNotMatch(error.message,/synthetic internal outage detail/);
    return true;
  });
  unavailable=false;
  assert.deepEqual(await service(endpoint,'/rate',{value:'100',rate:'0.025'}),{premium:'2.50',version:'2026.1'});
  assert.equal(requests,2);
});
