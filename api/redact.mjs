// Sensitive-field masking for logs and operator-facing output.
// Authorized business responses keep their data; only diagnostics are redacted.
const SECRET_KEYS=/pass(word)?|secret|token|authorization|cookie|signature|digest|hash|identity_reference|refresh|access/i;
const CONTACT_KEYS=/email|destination|phone/i;

export function maskEmail(value) {
  const [local,domain]=String(value).split('@');
  if(!domain) return '***';
  return (local.slice(0,1)||'*')+'***@'+domain;
}

export function maskValue(key,value) {
  if(value===null||value===undefined) return value;
  if(SECRET_KEYS.test(key)) return '[REDACTED]';
  if(CONTACT_KEYS.test(key)) return String(value).includes('@')?maskEmail(value):'***'+String(value).slice(-4);
  return value;
}

export function redact(input,depth=0) {
  if(depth>5||input===null||typeof input!=='object') return input;
  if(Array.isArray(input)) return input.map(item=>redact(item,depth+1));
  return Object.fromEntries(Object.entries(input).map(([key,value])=>
    [key,value!==null&&typeof value==='object'?(SECRET_KEYS.test(key)?'[REDACTED]':redact(value,depth+1)):maskValue(key,value)]));
}

export function log(level,entry) {
  const line=JSON.stringify(redact(entry));
  (level==='error'?console.error:console.info)(line);
}

// Response defence in depth: stored credential/identity columns must never leave the API, even if a
// future query uses SELECT *. Legitimate business fields (names, own email on /auth/me) are kept.
const NEVER_RETURN=new Set(['password_hash','password','digest','identity_reference','destination','refresh_token']);
export function stripSensitive(input,depth=0) {
  if(depth>8||input===null||typeof input!=='object'||input instanceof Date) return input;
  if(Array.isArray(input)) return input.map(item=>stripSensitive(item,depth+1));
  return Object.fromEntries(Object.entries(input).filter(([key])=>!NEVER_RETURN.has(key))
    .map(([key,value])=>[key,stripSensitive(value,depth+1)]));
}
export function responseGuard(_req,res,next) {
  const json=res.json.bind(res);
  res.json=body=>json(stripSensitive(body));
  next();
}
