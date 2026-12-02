import {pool} from './db.mjs';
import {log} from './redact.mjs';

// In-process request counters plus database-backed audit/integrity alert rules.
const counters={requests:0,errors:0,unauthorized:0,forbidden:0,conflicts:0};
const denials=[];
const DENIAL_WINDOW_MS=5*60*1000;
export const DENIAL_THRESHOLD=Number(process.env.ALERT_DENIAL_THRESHOLD||20);

export function record(status) {
  counters.requests++;
  if(status>=500) counters.errors++;
  if(status===401) counters.unauthorized++;
  if(status===409) counters.conflicts++;
  if(status===403) {
    counters.forbidden++;
    const now=Date.now();
    denials.push(now);
    while(denials.length&&denials[0]<now-DENIAL_WINDOW_MS) denials.shift();
    if(denials.length===DENIAL_THRESHOLD) log('error',{alert:'authorization_denial_spike',window_seconds:300,count:denials.length});
  }
}

export function recentDenials() {
  const cutoff=Date.now()-DENIAL_WINDOW_MS;
  while(denials.length&&denials[0]<cutoff) denials.shift();
  return denials.length;
}

// Each rule returns a count; any count above zero is an active alert.
export const RULES=[
  {name:'duplicate_settlement',severity:'critical',sql:
    "SELECT count(*)::int AS n FROM (SELECT target_id FROM audit WHERE action='claim.settled' GROUP BY target_id HAVING count(*)>1) d"},
  {name:'payout_failed_unrecovered',severity:'high',sql:
    "SELECT count(*)::int AS n FROM payments p JOIN claims c ON c.id=p.claim_id WHERE p.provider_status='failed' AND c.status<>'settled'"},
  {name:'evidence_processing_failed',severity:'medium',sql:
    "SELECT count(*)::int AS n FROM documents WHERE status='failed'"},
  {name:'evidence_stuck_queued',severity:'medium',sql:
    "SELECT count(*)::int AS n FROM documents WHERE status='queued' AND created_at<now()-interval '15 minutes'"},
  {name:'claim_review_overdue',severity:'low',sql:
    "SELECT count(*)::int AS n FROM claims WHERE status IN ('submitted','review','appealed') AND created_at<now()-interval '72 hours'"},
  {name:'premium_rating_mismatch',severity:'high',sql:
    "SELECT count(*)::int AS n FROM quotes WHERE rating ? 'premium' AND premium<>(rating->>'premium')::numeric"},
  {name:'settled_without_payment',severity:'critical',sql:
    "SELECT count(*)::int AS n FROM claims c WHERE c.status='settled' AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.claim_id=c.id AND p.provider_status='succeeded')"}
];

export async function evaluateAlerts(db=pool) {
  const results=[];
  for(const rule of RULES) {
    const {rows}=await db.query(rule.sql);
    results.push({rule:rule.name,severity:rule.severity,count:rows[0].n,active:rows[0].n>0});
  }
  const spike=recentDenials();
  results.push({rule:'authorization_denial_spike',severity:'high',count:spike,active:spike>=DENIAL_THRESHOLD});
  for(const alert of results.filter(result=>result.active)) log('error',{alert:alert.rule,severity:alert.severity,count:alert.count});
  return results;
}

export function metricsText(alerts) {
  const lines=[
    '# TYPE insurecore_requests_total counter','insurecore_requests_total '+counters.requests,
    '# TYPE insurecore_errors_total counter','insurecore_errors_total '+counters.errors,
    '# TYPE insurecore_unauthorized_total counter','insurecore_unauthorized_total '+counters.unauthorized,
    '# TYPE insurecore_forbidden_total counter','insurecore_forbidden_total '+counters.forbidden,
    '# TYPE insurecore_conflicts_total counter','insurecore_conflicts_total '+counters.conflicts];
  if(alerts) {
    lines.push('# TYPE insurecore_alert gauge');
    for(const alert of alerts) lines.push(`insurecore_alert{rule="${alert.rule}",severity="${alert.severity}"} ${alert.count}`);
  }
  return lines.join('\n')+'\n';
}
