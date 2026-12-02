import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

if(!process.env.JWT_SECRET||!process.env.REFRESH_SECRET){
  const env=readFileSync(new URL('../../.env',import.meta.url),'utf8');
  process.env.JWT_SECRET||=env.match(/^JWT_SECRET=(.*)$/m)?.[1];
  process.env.REFRESH_SECRET||=env.match(/^REFRESH_SECRET=(.*)$/m)?.[1];
}
const {roles}=await import('../auth.mjs');

test('RBAC middleware permits assigned roles and safely denies other roles',()=>{
  let continued=false;
  roles('underwriter','admin')({user:{role:'underwriter'}},{},()=>{continued=true});
  assert.equal(continued,true);
  assert.throws(()=>roles('finance')({user:{role:'admin'}},{},()=>{}),error=>{
    assert.equal(error.status,403);
    assert.equal(error.message,'Your role cannot perform this action');
    return true;
  });
});
