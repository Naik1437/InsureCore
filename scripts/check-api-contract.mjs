import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const spec=JSON.parse(await readFile(path.join(root,'api/openapi.json'),'utf8'));
const collection=JSON.parse(await readFile(path.join(root,'docs/InsureCore.postman_collection.json'),'utf8'));
const routes=new Set();
function add(method,route,prefix='') {
  const full=(prefix+route).replace(/:([A-Za-z0-9_]+)/g,'{$1}');
  if(full.startsWith('/v1/')||['/health','/ready'].includes(full)) routes.add(`${method.toLowerCase()} ${full}`);
}
for(const [file,variable,prefix] of [
  ['server.mjs','app',''],['auth.mjs','auth','/v1/auth'],['catalog.mjs','catalog','/v1'],
  ['dashboard.mjs','dashboard','/v1'],['policies.mjs','policies','/v1'],['claims.mjs','claims','/v1'],['documents.mjs','documents','/v1']
]) {
  const source=await readFile(path.join(root,'api',file),'utf8');
  const re=new RegExp(`\\b${variable}\\.(get|post|put|patch|delete)\\(\\s*['\"]([^'\"]+)['\"]`,'g');
  for(const match of source.matchAll(re)) add(match[1],match[2],prefix);
}
const documented=new Set();
for(const [route,operations] of Object.entries(spec.paths)) for(const [method,operation] of Object.entries(operations)) {
  documented.add(`${method} ${route}`);
  assert.ok(operation.summary,`Missing summary: ${method} ${route}`);
  assert.ok(operation.operationId,`Missing operationId: ${method} ${route}`);
  assert.ok(operation.description,`Missing role/behavior description: ${method} ${route}`);
  assert.ok(operation.responses&&Object.keys(operation.responses).length,`Missing responses: ${method} ${route}`);
  assert.ok(Object.entries(operation.responses).some(([code,response])=>code.startsWith('4')&&response.content),`Missing documented error schema: ${method} ${route}`);
  assert.ok(Object.entries(operation.responses).some(([code,response])=>code.startsWith('2')&&(code==='204'||response.content)),`Missing documented success schema: ${method} ${route}`);
  if(operation.requestBody) assert.ok(operation.requestBody.content,`Missing request schema: ${method} ${route}`);
}
const postman=new Set();
function visit(items=[]) { for(const item of items) {
  if(item.item) {visit(item.item);continue;}
  const raw=typeof item.request.url==='string'?item.request.url:item.request.url.raw;
  const route=raw.replace(/^\{\{base\}\}/,'').split('?')[0].replace(/\{\{([A-Za-z0-9_]+)\}\}/g,'{$1}');
  postman.add(`${item.request.method.toLowerCase()} ${route}`);
} }
visit(collection.item);
const undocumented=[...routes].filter(route=>!documented.has(route));
const missingPostman=[...routes].filter(route=>!postman.has(route));
assert.deepEqual(undocumented,[],`Missing OpenAPI operations: ${undocumented.join(', ')}`);
assert.deepEqual(missingPostman,[],`Missing Postman requests: ${missingPostman.join(', ')}`);
console.log(`API contract consistent: ${routes.size} implemented operations in OpenAPI and Postman`);
