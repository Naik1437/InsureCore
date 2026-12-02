// Reproducible A15 incident drill against the local synthetic stack.
// Faults are injected only inside BEGIN ... ROLLBACK database transactions, so no data is changed.
// Usage (repo root, stack running): node scripts/incident-drill.mjs
import {execFileSync} from 'node:child_process';
import {RULES} from '../api/monitoring.mjs';

const base=process.env.DRILL_BASE_URL||'http://localhost:3172/api/v1';
const rule=name=>RULES.find(r=>r.name===name).sql;
const psql=sql=>execFileSync('docker',['compose','exec','-T','db','psql','-U','insurecore','-d','insurecore',
  '-v','ON_ERROR_STOP=1','-tAq','-c',sql],{encoding:'utf8'}).trim();
const stamp=()=>new Date().toISOString();
const out=(phase,detail)=>console.log(`${stamp()} ${phase.padEnd(14)} ${detail}`);

async function login(role) {
  const r=await fetch(base+'/auth/login',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({email:role+'@insurecore.test',password:'DemoInsure!2026'})});
  if(r.status!==200) throw new Error('login '+role+' '+r.status);
  return r.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
}
async function alerts(cookie) {
  const r=await fetch(base+'/monitoring/alerts',{headers:{cookie}});
  return Object.fromEntries((await r.json()).items.map(a=>[a.rule,a.count]));
}

// Inject a fault and evaluate the detection rule inside one transaction, then roll back.
function injected(name,faultSql) {
  const before=Number(psql(rule(name)));
  const during=Number(psql(`BEGIN; ${faultSql}; ${rule(name)}; ROLLBACK;`).split('\n').filter(Boolean).at(-1));
  const after=Number(psql(rule(name)));
  return {before,during,after};
}

let failed=0;
function check(label,ok) { out(ok?'VERIFIED':'FAILED',label); if(!ok) failed++; }

const admin=await login('admin');
const baseline=await alerts(admin);
out('BASELINE',JSON.stringify(baseline));

const settled=psql("SELECT c.id FROM claims c JOIN payments p ON p.claim_id=c.id WHERE c.status='settled' AND p.provider_status='succeeded' ORDER BY c.created_at DESC LIMIT 1");
const doc=psql("SELECT claim_id||' '||id FROM documents WHERE status='ready' ORDER BY created_at DESC LIMIT 1").split(' ');
if(!settled||doc.length<2) throw new Error('Run the API lifecycle test first to create synthetic settled claims and evidence');

out('INC-01','Duplicate settlement: replay a claim.settled audit record');
let r=injected('duplicate_settlement',`INSERT INTO audit(actor_id,action,target_id,request_id) SELECT actor_id,action,target_id,gen_random_uuid() FROM audit WHERE action='claim.settled' AND target_id='${settled}' LIMIT 1`);
out('DETECT',`duplicate_settlement before=${r.before} injected=${r.during} after-rollback=${r.after}`);
out('INVESTIGATE','payments rows for claim: '+psql(`SELECT count(*) FROM payments WHERE claim_id='${settled}'`)+' (UNIQUE claim_id); settled events: '+psql(`SELECT count(*) FROM claim_events WHERE claim_id='${settled}' AND action='settled'`));
check('INC-01 detected and contained',r.during>r.before&&r.after===r.before);

out('INC-02','Incorrect premium: stored premium diverges from engine rating');
const quote=psql("SELECT id FROM quotes WHERE rating ? 'premium' ORDER BY created_at DESC LIMIT 1");
r=injected('premium_rating_mismatch',`UPDATE quotes SET premium=premium+1 WHERE id='${quote}'`);
out('DETECT',`premium_rating_mismatch before=${r.before} injected=${r.during} after-rollback=${r.after}`);
out('INVESTIGATE','engine record: '+psql(`SELECT rating->>'premium'||' v'||(rating->>'version')||' x'||(rating->>'multiplier') FROM quotes WHERE id='${quote}'`)+' stored: '+psql(`SELECT premium FROM quotes WHERE id='${quote}'`));
check('INC-02 detected and contained',r.during>r.before&&r.after===r.before);

out('INC-03','Missing evidence: processed document reverts to stuck queue');
r=injected('evidence_stuck_queued',`UPDATE documents SET status='queued',created_at=now()-interval '1 hour' WHERE id='${doc[1]}'`);
out('DETECT',`evidence_stuck_queued before=${r.before} injected=${r.during} after-rollback=${r.after}`);
out('INVESTIGATE','existing failed evidence (format rejections/retry fixtures): '+psql("SELECT count(*) FROM documents WHERE status='failed'"));
check('INC-03 detected and contained',r.during>r.before&&r.after===r.before);

out('INC-04','Unauthorized document access: repeated forbidden evidence reads');
const agent=await login('agent');
const codes=[];
for(let i=0;i<22;i++) codes.push((await fetch(`${base}/claims/${doc[0]}/documents/${doc[1]}`,{headers:{cookie:agent}})).status);
const spike=(await alerts(admin)).authorization_denial_spike;
out('DETECT',`agent responses=${[...new Set(codes)].join(',')} denial window count=${spike}`);
const claimsOfficer=await login('claims');
const allowed=(await fetch(`${base}/claims/${doc[0]}/documents/${doc[1]}`,{headers:{cookie:claimsOfficer}})).status;
out('VERIFY',`authorized claims officer read status=${allowed}`);
check('INC-04 denied, detected, authorized path intact',codes.every(c=>c===403)&&spike>=20&&allowed===200);

out('INC-05','Failed claim workflow: settled claim whose payout failed');
r=injected('settled_without_payment',`UPDATE payments SET provider_status='failed' WHERE claim_id='${settled}'`);
out('DETECT',`settled_without_payment before=${r.before} injected=${r.during} after-rollback=${r.after}`);
check('INC-05 detected and contained',r.during>r.before&&r.after===r.before);

const final=await alerts(admin);
out('POST-VERIFY',JSON.stringify(final));
check('integrity alerts unchanged after drills',['duplicate_settlement','premium_rating_mismatch','settled_without_payment','payout_failed_unrecovered']
  .every(k=>final[k]===baseline[k]));
out('RESULT',failed?`${failed} check(s) failed`:'all drill checks passed');
process.exit(failed?1:0);
