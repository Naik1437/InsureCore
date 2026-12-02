import assert from 'node:assert/strict';
import {test} from 'node:test';
import request from 'supertest';

const api=request(process.env.TEST_BASE_URL||'http://localhost:3172/api');
const cookies=result=>result.headers['set-cookie'].map(c=>c.split(';')[0]);
const value=(jar,name)=>jar.find(c=>c.startsWith(name+'='));

test('refresh rotates the refresh credential and rejects replay; logout revokes access',async()=>{
  const login=await api.post('/v1/auth/login').send({email:'policyholder@insurecore.test',password:'DemoInsure!2026'}).expect(200);
  const first=cookies(login), refresh=value(first,'ic_refresh'), access=value(first,'ic_access');
  const rotated=await api.post('/v1/auth/refresh').set('Cookie',refresh).expect(200);
  const second=cookies(rotated);
  assert.notEqual(value(second,'ic_refresh'),refresh);
  await api.post('/v1/auth/refresh').set('Cookie',refresh).expect(401);
  await api.post('/v1/auth/logout').set('Cookie',value(second,'ic_refresh')).expect(204);
  await api.get('/v1/auth/me').set('Cookie',value(second,'ic_access')).expect(401);
  // Rotation invalidates the old access token because both tokens share a revoked session on logout.
  await api.get('/v1/auth/me').set('Cookie',access).expect(401);
});
