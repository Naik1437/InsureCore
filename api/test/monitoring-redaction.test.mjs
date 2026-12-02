import assert from 'node:assert/strict';
import {test} from 'node:test';
import {redact,maskEmail,log} from '../redact.mjs';
import {RULES,evaluateAlerts,metricsText,record,recentDenials,DENIAL_THRESHOLD} from '../monitoring.mjs';

test('log redaction masks secrets and contact data without dropping diagnostics',()=>{
  const out=redact({request_id:'r-1',status:500,password:'DemoInsure!2026',authorization:'Bearer abc.def.ghi',
    cookie:'ic_refresh=x',identity_reference:'SYN-ABCD1234',email:'policyholder@insurecore.test',
    destination:'sandbox:0000-1111',nested:{refresh:'token',phone:'+15550001234',note:'kept'},headers:{signature:'00ff'}});
  assert.equal(out.request_id,'r-1');
  assert.equal(out.status,500);
  for(const key of ['password','authorization','cookie','identity_reference']) assert.equal(out[key],'[REDACTED]');
  assert.equal(out.email,'p***@insurecore.test');
  assert.equal(out.destination,'***1111');
  assert.equal(out.nested.refresh,'[REDACTED]');
  assert.equal(out.nested.phone,'***1234');
  assert.equal(out.nested.note,'kept');
  assert.equal(out.headers.signature,'[REDACTED]');
  assert.equal(maskEmail('not-an-email'),'***');
});

test('structured log line never contains the raw secret values',t=>{
  const lines=[];
  t.mock.method(console,'error',line=>lines.push(line));
  log('error',{request_id:'r-2',password:'SuperSecretPassword1',email:'agent@insurecore.test'});
  assert.equal(lines.length,1);
  assert.doesNotMatch(lines[0],/SuperSecretPassword1|agent@insurecore/);
  assert.match(lines[0],/r-2/);
});

test('alert rules evaluate each integrity query and flag active counts',async t=>{
  t.mock.method(console,'error',()=>{});
  const fake={query:async sql=>({rows:[{n:sql.includes("action='claim.settled'")?2:0}]})};
  const alerts=await evaluateAlerts(fake);
  assert.equal(alerts.length,RULES.length+1);
  const duplicate=alerts.find(alert=>alert.rule==='duplicate_settlement');
  assert.deepEqual(duplicate,{rule:'duplicate_settlement',severity:'critical',count:2,active:true});
  assert.equal(alerts.filter(alert=>alert.active).length,1);
  assert.match(metricsText(alerts),/insurecore_alert\{rule="duplicate_settlement",severity="critical"\} 2/);
});

test('authorization denial spike raises an alert at the threshold',async t=>{
  const lines=[];
  t.mock.method(console,'error',line=>lines.push(line));
  for(let i=0;i<DENIAL_THRESHOLD;i++) record(403);
  assert.ok(recentDenials()>=DENIAL_THRESHOLD);
  assert.ok(lines.some(line=>line.includes('authorization_denial_spike')));
  assert.match(metricsText(),/insurecore_forbidden_total \d+/);
});

test('API response guard strips stored credential fields but keeps business data',async()=>{
  const {stripSensitive,responseGuard}=await import('../redact.mjs');
  const row={id:'u1',name:'Synthetic Holder',email:'holder@insurecore.test',password_hash:'$2b$12$x',
    sessions:[{id:'s1',digest:'abc'}],sms:{destination:'sandbox:1',provider_reference:'SMS-1'},created_at:new Date(0)};
  assert.deepEqual(stripSensitive(row),{id:'u1',name:'Synthetic Holder',email:'holder@insurecore.test',
    sessions:[{id:'s1'}],sms:{provider_reference:'SMS-1'},created_at:new Date(0)});
  let sent;
  const res={json:body=>{sent=body;return res;}};
  responseGuard({},res,()=>{});
  res.json({items:[{id:1,identity_reference:'SYN-ABCD'}]});
  assert.deepEqual(sent,{items:[{id:1}]});
});
