import assert from 'node:assert/strict';
import {test} from 'node:test';
import request from 'supertest';

const api=request(process.env.TEST_BASE_URL||'http://localhost:3172/api');
test('authenticated claims analytics integrates with FastAPI and rejects invalid synthetic input safely',async()=>{
  const signed=await api.post('/v1/auth/login').send({email:'claims@insurecore.test',password:'DemoInsure!2026'}).expect(200);
  const cookies=signed.headers['set-cookie'].map(cookie=>cookie.split(';')[0]).join('; ');
  const report=await api.get('/v1/analytics').set('Cookie',cookies).expect(200);
  assert.equal(typeof report.body.total,'number');
  assert.equal(typeof report.body.anomaly_indicators.high_value_claim_count,'number');
  assert.equal(typeof report.body.anomaly_indicators.reviews_over_72_hours,'number');
  assert.equal(typeof report.body.risk_report.high_value_share_percent,'string');
  assert.equal(typeof report.body.risk_report.open_claim_count,'number');
  const invalid=await fetch('http://localhost:8173/summary',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({claims:[{status:'not-a-status',amount:'1.00',created_at:'2025-01-01T00:00:00Z'}]})});
  assert.equal(invalid.status,422);
  const body=await invalid.text(); assert.doesNotMatch(body,/traceback|stack|password|secret/i);
});
