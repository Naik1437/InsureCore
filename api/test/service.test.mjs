import test from 'node:test';
import assert from 'node:assert/strict';
import {service,Problem} from '../db.mjs';

test('premium calculation outage fails closed with a generic 503', async()=>{
  await assert.rejects(service('http://127.0.0.1:1','/rate',{value:'100'}),error=>{
    assert.ok(error instanceof Problem);
    assert.equal(error.status,503);
    assert.equal(error.message,'Calculation service is temporarily unavailable');
    return true;
  });
});
