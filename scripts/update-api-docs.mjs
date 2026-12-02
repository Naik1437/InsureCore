import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const specPath=path.join(root,'api/openapi.json');
const postmanPath=path.join(root,'docs/InsureCore.postman_collection.json');
const spec=JSON.parse(await readFile(specPath,'utf8'));
spec.paths['/v1/endorsements/{id}/decision']={post:{summary:'Approve or reject a pending policy endorsement',security:[{session:[]}],parameters:[{name:'id',in:'path',required:true,schema:{type:'string',format:'uuid'}}],requestBody:{required:true,content:{'application/json':{schema:{type:'object',required:['decision','note'],properties:{decision:{type:'string',enum:['approved','rejected'],example:'approved'},note:{type:'string',example:'Synthetic policy change reviewed'}}}}}},responses:{200:{description:'Decision recorded; approved change applied'},401:{description:'Sign in required'},403:{description:'Underwriter role required'},404:{description:'Endorsement not found'},409:{description:'Endorsement already decided'},422:{description:'Invalid decision or note'}}}};
spec.paths['/v1/integrations/payments/callback']={post:{summary:'Verify and apply a sandbox payment callback',description:'HMAC-SHA256 signature covers the exact raw JSON body prefixed by the X-Payment-Timestamp and a period. Events are deduplicated by event_id.',security:[],parameters:[{name:'X-Payment-Timestamp',in:'header',required:true,schema:{type:'string',example:'1764600000000'}},{name:'X-Payment-Signature',in:'header',required:true,schema:{type:'string',pattern:'^[a-f0-9]{64}$',example:'synthetic-signature-replaced-by-postman-script'}}],requestBody:{required:true,content:{'application/json':{schema:{type:'object',required:['event_id','reference','amount','status'],properties:{event_id:{type:'string',format:'uuid'},reference:{type:'string',example:'SIM-12345678'},amount:{type:'string',pattern:'^\\d{1,12}\\.\\d{2}$',example:'2000.20'},status:{type:'string',enum:['succeeded','failed']}}},example:{event_id:'11111111-2222-4333-8444-555555555555',reference:'SIM-12345678',amount:'2000.20',status:'succeeded'}}}},responses:{200:{description:'Callback accepted or safely deduplicated',content:{'application/json':{example:{accepted:true,duplicate:false}}}},401:{description:'Signature missing, invalid, or expired'},409:{description:'Payment reference or amount conflict'},422:{description:'Malformed callback payload'}}}};
for(const route of ['/health','/ready','/v1/auth/login','/v1/auth/refresh','/v1/auth/logout']) if(spec.paths[route]) {
  const method=Object.keys(spec.paths[route])[0];
  if(route==='/health'||route==='/ready'||route.includes('/auth/')) spec.paths[route][method].security=[];
}
const collection=JSON.parse(await readFile(postmanPath,'utf8'));
collection.variable=collection.variable.filter(item=>item.key!=='endorsement');
if(!collection.variable.some(item=>item.key==='webhookSecret')) collection.variable.push({key:'webhookSecret',value:''});
const names=new Set(collection.item.map(item=>item.name));
const endorsementItem=collection.item.find(item=>item.name==='POST /v1/endorsements/{id}/decision');
if(endorsementItem) endorsementItem.request.url='{{base}}/v1/endorsements/{{id}}/decision';
else collection.item.push({name:'POST /v1/endorsements/{id}/decision',request:{method:'POST',header:[{key:'Content-Type',value:'application/json'}],body:{mode:'raw',raw:'{"decision":"approved","note":"Synthetic change reviewed"}'},url:'{{base}}/v1/endorsements/{{id}}/decision',description:'Requires underwriter session. Expected 200; wrong role returns 403 and repeated decisions return 409.'}});
if(!names.has('POST /v1/integrations/payments/callback (signed sandbox example)')) collection.item.push({name:'POST /v1/integrations/payments/callback (signed sandbox example)',request:{method:'POST',header:[{key:'Content-Type',value:'application/json'},{key:'X-Payment-Timestamp',value:'{{callbackTimestamp}}'},{key:'X-Payment-Signature',value:'{{callbackSignature}}'}],body:{mode:'raw',raw:'{"event_id":"11111111-2222-4333-8444-555555555555","reference":"SIM-12345678","amount":"2000.20","status":"succeeded"}'},url:'{{base}}/v1/integrations/payments/callback'},event:[{listen:'prerequest',script:{type:'text/javascript',exec:["const secret = pm.collectionVariables.get('webhookSecret');","if (!secret) throw new Error('Set a synthetic webhookSecret in the local Postman environment');","const timestamp = String(Date.now());","const signature = CryptoJS.HmacSHA256(`${timestamp}.${pm.request.body.raw}`, secret).toString(CryptoJS.enc.Hex);","pm.variables.set('callbackTimestamp', timestamp);","pm.variables.set('callbackSignature', signature);"]}},{listen:'test',script:{type:'text/javascript',exec:["pm.test('callback accepted', () => pm.expect(pm.response.code).to.eql(200));","pm.test('response indicates deduplication state', () => pm.expect(pm.response.json()).to.have.property('duplicate'));"]}}]});
if(!names.has('POST /v1/integrations/payments/callback (invalid signature)')) collection.item.push({name:'POST /v1/integrations/payments/callback (invalid signature)',request:{method:'POST',header:[{key:'Content-Type',value:'application/json'},{key:'X-Payment-Timestamp',value:'{{callbackTimestamp}}'},{key:'X-Payment-Signature',value:'0'.repeat(64)}],body:{mode:'raw',raw:'{"event_id":"11111111-2222-4333-8444-555555555555","reference":"SIM-12345678","amount":"2000.20","status":"succeeded"}'},url:'{{base}}/v1/integrations/payments/callback',description:'Negative example: invalid HMAC signature returns 401.'},event:[{listen:'test',script:{type:'text/javascript',exec:["pm.test('invalid signature rejected', () => pm.response.to.have.status(401));"]}}]});

spec.components.schemas={...spec.components.schemas,ErrorResponse:{type:'object',required:['error'],properties:{error:{type:'object',required:['message'],properties:{message:{type:'string',example:'Check the values you entered'},fields:{type:'array',items:{type:'object',properties:{field:{type:'string'},message:{type:'string'}}}},request_id:{type:'string'}}}}}};
spec.info.description='Synthetic-data insurance operations API. Authenticated routes use the HttpOnly ic_access cookie. Session refresh/logout routes and health probes do not require an existing session. Policy, claim and document rows are further scoped by customer ownership.';
const accessNotes=[
  [/\/auth\//,'Authentication endpoint; login is rate limited and refresh rotates the session credential.'],
  [/\/integrations\/payments\/callback/,'Sandbox callback authenticated by timestamped HMAC-SHA256 over the raw request body; event IDs are deduplicated.'],
  [/\/quotes$/,'Quote reads are scoped to policyholders and agents; creation is limited to policyholders and agents.'],
  [/\/quotes\/[^/]+\/decision/,'Underwriter only. Decision is auditable and a pending quote may be decided once.'],
  [/\/quotes\/[^/]+\/issue/,'Agent or underwriter. The agent must own the quote; only approved quotes can issue.'],
  [/\/endorsements/,'Endorsement requests are policy-scoped; decisions require the underwriter role.'],
  [/\/claims\/[^/]+\/settlement/,'Finance role only. Requires an Idempotency-Key; sandbox outcome overrides are demo-mode only.'],
  [/\/claims\/[^/]+\/assessment/,'Claims officer only. Approval requires processed evidence.'],
  [/\/claims\/[^/]+\/assign/,'Claims officer only.'],
  [/\/claims\/[^/]+\/appeal/,'Policyholder only; an appeal is accepted only for a rejected claim owned by that customer.'],
  [/\/claims\/[^/]+\/documents/,'Uploads are policyholder-only and limited to supported evidence formats. Downloads require policy ownership or claims/admin role and a ready document.'],
  [/\/analytics/,'Claims officer, finance officer or administrator.'],
  [/\/audit/,'Administrator only.'],
  [/\/customers/,'Customer reads are available to agents/administrators; creation and product administration require administrator role.'],
  [/\/notifications/,'Authenticated user; results are restricted to that user.']
];
for(const [route,operations] of Object.entries(spec.paths)) for(const [method,operation] of Object.entries(operations)) {
  const slug=route.replace(/^\/v1\//,'').replace(/^\//,'').replace(/[{}]/g,'').split('/').filter(Boolean).join('_').replace(/[^A-Za-z0-9_]/g,'_');
  operation.operationId=operation.operationId||`${method}${slug.split('_').map(word=>word.charAt(0).toUpperCase()+word.slice(1)).join('')}`;
  operation.tags=operation.tags||[(route.startsWith('/v1/')?route.split('/')[2]:'system')];
  if(!operation.description) operation.description=accessNotes.find(([pattern])=>pattern.test(route))?.[1]||'Requires an authenticated session. Role authorization and record ownership are enforced by the API.';
  if(route==='/health'||route==='/ready'||route.startsWith('/v1/auth/')||route==='/v1/integrations/payments/callback') operation.security=[];
  for(const [status,response] of Object.entries(operation.responses||{})) {
    if(status.startsWith('4')) response.content=response.content||{'application/json':{schema:{$ref:'#/components/schemas/ErrorResponse'},example:{error:{message:response.description||'Request rejected',request_id:'synthetic-request-id'}}}};
    else if(status.startsWith('2')&&status!=='204') response.content=response.content||{'application/json':{schema:{type:'object',additionalProperties:true}}};
  }
  if(operation.requestBody) operation.requestBody.required=true;
}
await writeFile(specPath,JSON.stringify(spec,null,2)+'\n');
await writeFile(postmanPath,JSON.stringify(collection,null,2)+'\n');
console.log('OpenAPI callback/endorsement and signed/negative Postman examples updated.');
