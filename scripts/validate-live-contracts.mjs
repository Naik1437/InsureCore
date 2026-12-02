// Validates representative live responses against api/openapi.json and asserts that responses
// never include credential or identity fields. Usage: node scripts/validate-live-contracts.mjs (stack running)
import {readFileSync} from 'node:fs';
const spec=JSON.parse(readFileSync(new URL('../api/openapi.json',import.meta.url),'utf8'));
const base=process.env.CONTRACT_BASE_URL||'http://localhost:3172/api';
const FORBIDDEN=/^(password|password_hash|digest|identity_reference|destination|refresh|access|token|secret)$/i;
const resolve=s=>s?.$ref?resolve(s.$ref.split('/').slice(1).reduce((o,k)=>o[k],spec)):s;
function validate(schema,value,path,errors){
  schema=resolve(schema);
  if(!schema)return;
  if(value===null){if(!schema.nullable&&!schema.allOf)errors.push(path+' null');return;}
  if(schema.allOf){for(const part of schema.allOf){const p=resolve(part);validate(schema.nullable?{...p,nullable:true}:p,value,path,errors);}return;}
  if(schema.enum&&!schema.enum.includes(value))errors.push(`${path} ${JSON.stringify(value)} not in enum`);
  const t=schema.type;
  if(t==='object'){
    if(typeof value!=='object'||Array.isArray(value))return errors.push(path+' not object');
    for(const k of schema.required||[])if(!(k in value))errors.push(`${path}.${k} missing`);
    for(const [k,v] of Object.entries(value)){
      if(FORBIDDEN.test(k))errors.push(`${path}.${k} sensitive field exposed`);
      if(schema.properties?.[k])validate(schema.properties[k],v,`${path}.${k}`,errors);
      else if(schema.additionalProperties===false)errors.push(`${path}.${k} undocumented`);
      else if(typeof schema.additionalProperties==='object')validate(schema.additionalProperties,v,`${path}.${k}`,errors);
    }
  }else if(t==='array'){if(!Array.isArray(value))return errors.push(path+' not array');value.forEach((v,i)=>validate(schema.items,v,`${path}[${i}]`,errors));}
  else if(t==='string'){if(typeof value!=='string')errors.push(path+' not string');else if(schema.pattern&&!new RegExp(schema.pattern).test(value))errors.push(`${path} ${value} !~ ${schema.pattern}`);}
  else if(t==='integer'){if(!Number.isInteger(value))errors.push(path+' not integer');}
  else if(t==='number'){if(typeof value!=='number')errors.push(path+' not number');}
  else if(t==='boolean'){if(typeof value!=='boolean')errors.push(path+' not boolean');}
}
async function login(role){
  const r=await fetch(base+'/v1/auth/login',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({email:role+'@insurecore.test',password:'DemoInsure!2026'})});
  return r.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
}
const checks=[
  ...['policyholder','agent','underwriter','claims','finance','admin'].map(r=>[r,'/v1/dashboard']),
  ['admin','/v1/analytics'],['claims','/v1/analytics'],['finance','/v1/analytics'],
  ['underwriter','/v1/quotes'],['agent','/v1/policies'],['claims','/v1/claims'],['policyholder','/v1/products'],
  ['agent','/v1/customers'],['admin','/v1/audit'],['policyholder','/v1/notifications'],['admin','/v1/monitoring/alerts'],
  ['policyholder','/v1/claims/{first}'],['underwriter','/v1/policies/{first}'],
];
const cookies={};let failed=0;
for(const [role,template] of checks){
  cookies[role]??=await login(role);
  let path=template;
  if(path.includes('{first}')){
    const list=await (await fetch(base+path.replace('/{first}',''),{headers:{cookie:cookies[role]}})).json();
    path=path.replace('{first}',list.items[0].id);
  }
  const res=await fetch(base+path,{headers:{cookie:cookies[role]}});
  const op=spec.paths[template.replace('{first}','{id}')].get;
  const schema=op.responses[String(res.status)]?.content?.['application/json']?.schema;
  const errors=[];
  if(!schema)errors.push('undocumented status '+res.status);else validate(schema,await res.json(),'$',errors);
  console.log(`${errors.length?'FAIL':'PASS'} ${role.padEnd(12)} GET ${path.replace(/[0-9a-f-]{36}/,'{id}')} ${res.status}${errors.length?' '+errors.slice(0,5).join('; '):''}`);
  if(errors.length)failed++;
}
console.log(failed?`${failed} contract check(s) failed`:'all live responses match OpenAPI; no sensitive fields exposed');
process.exit(failed?1:0);
