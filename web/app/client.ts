let refresh:Promise<Response>|undefined;
export class RequestError extends Error {
  constructor(public status:number,message:string){super(message)}
}
export async function api<T>(path:string, options:RequestInit={}):Promise<T>{
  const headers=new Headers(options.headers);
  if(typeof options.body==='string') headers.set('Content-Type','application/json');
  const request=()=>fetch('/api/v1'+path,{...options,headers,cache:'no-store'});
  let response:Response;
  try {
    response=await request();
    if(response.status===401&&!['/auth/login','/auth/logout'].includes(path)){
      refresh??=fetch('/api/v1/auth/refresh',{method:'POST'}).finally(()=>{refresh=undefined});
      if((await refresh).ok) response=await request();
    }
  } catch {throw new RequestError(503,'The service is unavailable. Try again shortly.')}
  if(response.status===204) return undefined as T;
  const body=await response.json().catch(()=>null);
  if(!response.ok){
    const fields=body?.error?.fields as {field:string;message:string}[]|undefined;
    throw new RequestError(response.status,fields?.length?
      fields.map(field=>field.field+' '+field.message).join('. '):
      body?.error?.message||'The service could not complete the request');
  }
  return body as T;
}
export const post=(data:unknown):RequestInit=>({method:'POST',body:JSON.stringify(data)});
export const human=(value:string)=>value.replaceAll('_',' ').replace(/^./,letter=>letter.toUpperCase());
export const currency=(amount:string)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(amount));
