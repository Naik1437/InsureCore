'use client';
import {useLayoutEffect,useState,type FormEvent,type ReactNode} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {QueryClient,QueryClientProvider,useQuery,useQueryClient} from '@tanstack/react-query';
import {Activity,BarChart3,Bell,ClipboardList,FileCheck2,FileText,LayoutDashboard,LogOut,Package,Plus,Search,ShieldCheck,Users,Wallet} from 'lucide-react';
import {api,post,human,currency,RequestError} from './client';
import {ActionDialog,type Action,type Field} from './forms';

type User={id:string;name:string;email:string;role:string};
type Row={id:string;[key:string]:unknown};
type Listing={items:Row[];has_more?:boolean};
type Analytics={total:number;volumes:Record<string,number>;high_value_count:number;average_review_hours:number|null;truncated:boolean};
const titles:Record<string,string>={home:'Overview',quotes:'Quotes',policies:'Policies',claims:'Claims',products:'Products',customers:'Policyholders',reports:'Claims analytics',audit:'Audit trail',notifications:'Notifications'};
const icons={home:LayoutDashboard,quotes:ClipboardList,policies:FileCheck2,claims:FileText,products:Package,customers:Users,reports:BarChart3,audit:Activity,notifications:Bell};
const roles:Record<string,{title:string;summary:string;sections:string[]}>={
  policyholder:{title:'Policyholder portal',summary:'Request coverage, manage your policies, and follow your claims.',sections:['quotes','policies','claims','notifications']},
  agent:{title:'Agency workspace',summary:'Prepare quotes and manage your customers’ policy lifecycles.',sections:['quotes','policies','customers','products']},
  underwriter:{title:'Underwriting workspace',summary:'Review ratings, record decisions, and issue approved policies.',sections:['quotes','policies','products']},
  claims:{title:'Claims operations',summary:'Investigate incidents, validate evidence, and record claim decisions.',sections:['claims','policies','reports']},
  finance:{title:'Settlement workspace',summary:'Track approved claims, record settlement, and monitor payout activity.',sections:['claims','reports']},
  admin:{title:'Administration',summary:'Manage products and policyholders and monitor operational activity.',sections:['products','customers','quotes','policies','claims','reports','audit']},
};
const states:Record<string,string[]>={claims:['submitted','review','approved','rejected','appealed','settled'],quotes:['pending','approved','declined','issued'],policies:['active','expired','scheduled']};
const fields:Record<string,string[]>={claims:['incident_ref','product','customer','amount','status'],quotes:['product','customer','sum_insured','premium','status'],policies:['product','customer','starts_on','ends_on','status'],products:['code','name','coverage','deductible'],customers:['name'],audit:['action','target_id','created_at'],notifications:['message','created_at']};
const endpoint=(section:string)=>section==='reports'?'analytics':section;
const detailSections=['quotes','claims','policies','products'];
const detailFields:Record<string,string[]>={claims:['incident_ref','incident_on','peril','description','amount','payable','status'],
  quotes:['customer','product','sum_insured','premium','status','decision_note'],policies:['starts_on','ends_on','coverage','exclusions','deductible','sum_insured','premium','rule_version'],
  products:['name','code','coverage','exclusions','deductible','base_rate','rule_version']};
const amounts=['amount','payable','premium','deductible','sum_insured'];
const label=(key:string)=>(({incident_ref:'Incident reference',created_at:'Created',starts_on:'Effective date',ends_on:'Expiry date'} as Record<string,string>)[key]||human(key));
function value(key:string,item:unknown):ReactNode {
  if(item===null||item===undefined)return '—';
  if(key==='status')return <span className={'badge status-'+item}>{human(String(item))}</span>;
  if(amounts.includes(key))return currency(String(item));
  if(key==='created_at')return new Date(String(item)).toLocaleString();
  if(Array.isArray(item))return item.join(', ');
  return String(item);
}
function Brand(){return <div className="brand"><span><ShieldCheck size={23}/></span><strong>Insure<span>Core</span></strong></div>}
function Login({onSignIn}:{onSignIn:()=>void}){
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function signIn(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    setBusy(true);
    setError('');
    try{await api('/auth/login',post(Object.fromEntries(new FormData(event.currentTarget))));onSignIn()}
    catch(e){setError((e as Error).message)}
    finally{setBusy(false)}
  }
  return <main className="login"><section className="login-brand"><Brand/><div><p>INSURANCE OPERATIONS</p><h1>Coverage and claims, all in one place.</h1><p>Manage policies, review evidence, and move claims through settlement.</p></div><small>InsureCore workspace</small></section><section className="login-panel"><form className="form" onSubmit={signIn}><h2>Sign in</h2><p className="muted">Use your InsureCore account to open your workspace.</p><label>Email address<input name="email" type="email" autoComplete="username" required/></label><label>Password<input name="password" type="password" autoComplete="current-password" required minLength={8}/></label>{error&&<p role="alert" className="error">{error}</p>}<button className="primary" disabled={busy}>{busy?'Signing in…':'Sign in'}</button></form></section></main>
}
function Loading(){return <div className="skeleton" role="status" aria-label="Loading workspace"><i/><i/><i/></div>}
function ErrorPanel({error,retry}:{error:Error;retry:()=>void}){return <div className="empty"><p role="alert">{error.message}</p><button className="secondary" onClick={retry}>Try again</button></div>}
function Reports(){
  const report=useQuery({queryKey:['analytics'],queryFn:()=>api<Analytics>('/analytics')});
  if(report.isPending)return <Loading/>;
  if(report.error)return <ErrorPanel error={report.error} retry={()=>void report.refetch()}/>;
  const {total,volumes,high_value_count,average_review_hours,truncated}=report.data;
  return <><div className="cards">{[['Claims received',total,FileText],['High-value claims',high_value_count,Wallet],['Average review',average_review_hours===null?'—':average_review_hours+' h',Activity]].map(([name,count,Icon])=>{
    const Indicator=Icon as typeof Activity;
    return <article className="card" key={String(name)}><Indicator size={20}/><p>{String(name)}</p><strong>{String(count)}</strong></article>
  })}</div><article className="surface chart"><h2>Claim volume by status</h2><p className="muted">Last 30 days{truncated?' · latest 5,000 records':''}</p>{total===0?<p className="muted">No claims were received in this period.</p>:states.claims.map(status=><div className="bar-row" key={status}><span>{human(status)}</span><progress max={total} value={volumes[status]||0} aria-label={human(status)}/><strong>{volumes[status]||0}</strong></div>)}</article></>
}
function Overview({user}:{user:User}){
  const role=roles[user.role];
  const stats=useQuery({queryKey:['dashboard',user.id],queryFn:()=>api<{metrics:{label:string;value:string;money:boolean}[]}>('/dashboard')});
  return <><section className="hero"><ShieldCheck size={29}/><h1>{role.title}</h1><p>{role.summary}</p></section>
    {stats.isPending?<Loading/>:stats.error?<ErrorPanel error={stats.error} retry={()=>void stats.refetch()}/>:<div className="cards">
      {stats.data.metrics.map(metric=><article className="card" key={metric.label}><Activity size={20}/><p>{metric.label}</p><strong>{metric.money?currency(metric.value):Number(metric.value).toLocaleString('en-IN')}</strong></article>)}
    </div>}
    {role.sections.includes('reports')&&<Reports/>}
    <div className="cards">{role.sections.map(section=>{
      const Icon=icons[section as keyof typeof icons];return <Link className="card shortcut" key={section} href={'/'+section}><Icon size={22}/><strong>{titles[section]}</strong></Link>
    })}</div></>
}
const today=()=>new Date().toISOString().slice(0,10);
const note:Field={name:'note',label:'Decision or change notes',type:'textarea'};
function Records({section,user,flash}:{section:string;user:User;flash:(message:string)=>void}){
  const queryClient=useQueryClient();
  const [page,setPage]=useState(1);
  const [q,setQ]=useState('');
  const [status,setStatus]=useState('');
  const [selected,select]=useState<Row>();
  const [action,setAction]=useState<Action>();
  const searchable=Boolean(states[section]);
  const list=useQuery({queryKey:[section,page,q,status],queryFn:()=>api<Listing>('/'+endpoint(section)+(searchable?'?'+new URLSearchParams({page:String(page),q,status}):''))});
  const details=useQuery({queryKey:[section,'detail',selected?.id],queryFn:()=>api<Row>('/'+section+'/'+selected?.id),enabled:Boolean(selected&&['claims','policies'].includes(section)),refetchInterval:selected&&section==='claims'?2500:false});
  const productOptions=useQuery({queryKey:['product-options'],queryFn:()=>api<Listing>('/products'),enabled:section==='quotes'&&['agent','policyholder'].includes(user.role)});
  const customers=useQuery({queryKey:['customer-options'],queryFn:()=>api<Listing>('/customers'),enabled:section==='quotes'&&user.role==='agent'});
  const policyOptions=useQuery({queryKey:['policy-options'],queryFn:()=>api<Listing>('/policies'),enabled:section==='claims'&&user.role==='policyholder'});
  const row=details.data||list.data?.items.find(item=>item.id===selected?.id)||selected;
  const options=(items:Row[]|undefined,key:string)=>items?.map(item=>({value:item.id,label:String(item[key])+' · '+item.id.slice(0,8)}))||[];
  const make=(title:string,path:string,inputs:Field[]=[],help?:string):Action=>({title,fields:inputs,help,run:values=>api(path,post(values))});
  function creation():Action|undefined {
    if(section==='quotes'&&['agent','policyholder'].includes(user.role))return make('Request quote','/quotes',[
      ...(user.role==='agent'?[{name:'customer_id',label:'Policyholder',options:options(customers.data?.items,'name')}]:[]),
      {name:'product_id',label:'Insurance product',options:options(productOptions.data?.items,'name')},
      {name:'sum_insured',label:'Sum insured (INR)'},{name:'risk',label:'Risk profile',options:['standard','elevated'].map(s=>({value:s,label:human(s)}))}]);
    if(section==='claims'&&user.role==='policyholder')return make('Submit claim','/claims',[
      {name:'policy_id',label:'Policy',options:options(policyOptions.data?.items,'product')},
      {name:'incident_ref',label:'Incident reference'},{name:'incident_on',label:'Incident date',type:'date',value:today()},
      {name:'peril',label:'Cause of loss',hint:'Use a cause listed in your policy coverage.'},{name:'amount',label:'Claim amount (INR)'},{name:'description',label:'What happened',type:'textarea'}]);
    if(section==='products'&&user.role==='admin')return {title:'Create product',fields:[
      {name:'code',label:'Product code'},{name:'name',label:'Product name'},{name:'coverage',label:'Covered causes',hint:'Separate causes with commas'},
      {name:'exclusions',label:'Excluded causes',hint:'Separate causes with commas'},{name:'base_rate',label:'Base rate (e.g. 0.025)'},{name:'deductible',label:'Deductible (INR)'}],
      run:v=>api('/products',post({...v,coverage:v.coverage.split(',').map(s=>s.trim()),exclusions:v.exclusions.split(',').map(s=>s.trim())}))};
    if(section==='customers'&&user.role==='admin')return make('Add policyholder','/customers',[
      {name:'name',label:'Full name'},{name:'email',label:'Email',type:'email'},{name:'password',label:'Temporary password',type:'password',hint:'At least 12 characters'},
      {name:'identity_reference',label:'Synthetic identity reference',hint:'Example SYN-DEMO01'}]);
  }
  function actions(item:Row):Action[]{
    const path='/'+section+'/'+item.id;
    const allowed:Action[]=[];
    if(section==='quotes'){
      if(user.role==='underwriter'&&item.status==='pending')allowed.push(make('Record decision',path+'/decision',[{name:'decision',label:'Decision',options:[{label:'Approve',value:'approved'},{label:'Decline',value:'declined'}]},note]));
      if(['agent','underwriter'].includes(user.role)&&item.status==='approved')allowed.push(make('Issue policy',path+'/issue',[{name:'starts_on',label:'Effective date',type:'date',value:today()}]));
    }
    if(section==='policies'&&user.role==='agent'){
      allowed.push({title:'Request endorsement',fields:[note,
        {name:'sum_insured',label:'New sum insured (INR)',required:false,hint:'Leave blank to keep current coverage'},
        {name:'deductible',label:'New deductible (INR)',required:false,hint:'Leave blank to keep current deductible'},
        {name:'coverage',label:'New covered causes',required:false,hint:'Comma-separated; leave blank to keep current coverage'}],
        run:v=>{const changes:Record<string,unknown>={};if(v.sum_insured)changes.sum_insured=v.sum_insured;if(v.deductible)changes.deductible=v.deductible;if(v.coverage)changes.coverage=v.coverage.split(',').map(s=>s.trim());return api(path+'/endorsements',post({note:v.note,changes}))}});
    }
    if(section==='policies'&&['agent','underwriter'].includes(user.role)){
      allowed.push(make('Renew policy',path+'/renew',[],'Create the next annual term using this policy’s coverage.'));
      if(user.role==='underwriter')for(const endorsement of (item.endorsements as Row[]||[]).filter(row=>row.status==='pending'))
        allowed.push({title:'Review endorsement',fields:[{name:'decision',label:'Decision',options:[{label:'Approve and apply',value:'approved'},{label:'Reject',value:'rejected'}]},note],
          run:v=>api('/endorsements/'+endorsement.id+'/decision',post({decision:v.decision,note:v.note}))});
    }
    if(section==='claims'){
      if(user.role==='policyholder'&&['submitted','review','appealed'].includes(String(item.status)))allowed.push({
        title:'Upload evidence',fields:[{name:'evidence',label:'Evidence file',type:'file',hint:'PDF, PNG or JPEG up to 5 MB'}],
        run:(_,form)=>api(path+'/documents',{method:'POST',body:form})});
      if(user.role==='policyholder'&&item.status==='rejected')allowed.push(make('Appeal decision',path+'/appeal',[note]));
      if(user.role==='claims'&&['submitted','appealed'].includes(String(item.status)))allowed.push(make('Assign to me',path+'/assign',[],'Assign this claim to your review queue.'));
      if(user.role==='claims'&&item.status==='review'&&item.assigned_to===user.id)allowed.push(make('Assess claim',path+'/assessment',[
        {name:'decision',label:'Decision',options:[{label:'Approve',value:'approved'},{label:'Reject',value:'rejected'}]},note]));
      if(user.role==='finance'&&item.status==='approved')allowed.push({
        title:'Record settlement',fields:[],help:'Record a simulated payout of '+currency(String(item.payable))+'.',
        run:()=>api(path+'/settlement',{...post({}),headers:{'Idempotency-Key':item.id}})});
    }
    return allowed;
  }
  const create=creation();
  const createPending=Boolean(create)&&((section==='quotes'&&['agent','policyholder'].includes(user.role)&&(productOptions.isPending||(user.role==='agent'&&customers.isPending)))||(section==='claims'&&user.role==='policyholder'&&policyOptions.isPending));
  return <><div className="page-title"><div><h1>{titles[section]}</h1>{createPending&&<p className="muted" role="status">Loading form options…</p>}</div>{create&&<button className="primary" disabled={createPending} aria-busy={createPending} onClick={()=>setAction(create)}><Plus size={17}/>{create.title}</button>}</div>
    <section className="surface">
      {searchable&&<div className="toolbar"><label className="search"><Search size={17}/><input aria-label="Search records" placeholder="Search records" value={q} onChange={e=>{setQ(e.target.value);setPage(1)}}/></label>
      <select aria-label="Filter by status" value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">All statuses</option>{states[section].map(s=><option value={s} key={s}>{human(s)}</option>)}</select></div>}
      {list.isPending?<Loading/>:list.error?<ErrorPanel error={list.error} retry={()=>void list.refetch()}/>:list.data.items.length===0?<div className="empty"><FileText size={24}/><h2>No records found</h2><p className="muted">{q||status?'Try a different search or status.':'Records will appear here as they are created.'}</p></div>:
        <div className="scroll"><table><thead><tr>{fields[section].map(field=><th scope="col" key={field}>{label(field)}</th>)}{detailSections.includes(section)&&<th scope="col">Record</th>}</tr></thead><tbody>
          {list.data.items.map(item=><tr key={item.id}>{fields[section].map(field=><td key={field}>{value(field,item[field])}</td>)}{detailSections.includes(section)&&<td><button className="text-button" onClick={()=>select(item)}>Open record</button></td>}</tr>)}
        </tbody></table></div>}
      {searchable&&<div className="pagination"><button className="secondary" disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page}</span><button className="secondary" disabled={!list.data?.has_more} onClick={()=>setPage(page+1)}>Next</button></div>}
    </section>
    {row&&<section className="surface details" aria-label="Record details"><div className="dialog-head"><div><h2>{section==='claims'?String(row.incident_ref):titles[section]+' record'}</h2><p className="muted reference">{row.id}</p></div><button className="secondary" onClick={()=>select(undefined)}>Close record</button></div>
      {details.error&&<ErrorPanel error={details.error} retry={()=>void details.refetch()}/>}
      <dl>{detailFields[section].map(field=><div key={field}><dt>{label(field)}</dt><dd>{value(field,row[field])}</dd></div>)}</dl>
      {section==='claims'&&<><h3>Evidence</h3>{((row.documents as Row[]|undefined)||[]).length===0&&<p className="muted">No evidence attached.</p>}
        {((row.documents as Row[]|undefined)||[]).map(file=><div className="timeline" key={file.id}><span>{String(file.name)}</span>{value('status',file.status)}
          {file.status==='ready'&&user.role!=='finance'&&<a href={'/api/v1/claims/'+row.id+'/documents/'+file.id}>Download</a>}
          {file.status==='failed'&&user.role==='admin'&&<button className="text-button" onClick={()=>setAction(make('Retry evidence','/claims/'+row.id+'/documents/'+file.id+'/retry'))}>Retry</button>}</div>)}
        <h3>Claim history</h3>{((row.events as Row[]|undefined)||[]).map((event,i)=><div className="timeline" key={i}><strong>{human(String(event.action))}</strong><span>{String(event.note)}</span><small>{value('created_at',event.created_at)}</small></div>)}
        {Boolean(row.payment)&&<p>Settlement reference <strong>{String((row.payment as Row).reference)}</strong> · Payment {human(String((row.payment as Row).provider_status))}</p>}</>}
      {section==='policies'&&<><h3>Endorsements</h3>{((row.endorsements as Row[]|undefined)||[]).map((item,i)=><div className="timeline" key={i}><strong>{value('status',item.status)}</strong><span>{String(item.note)} · {JSON.stringify(item.changes||{})}</span>{Boolean(item.decision_note)&&<small>{String(item.decision_note)}</small>}<small>{value('created_at',item.created_at)}</small></div>)}</>}
      <div className="record-actions">{actions(row).map(item=><button className="primary" key={item.title} onClick={()=>setAction(item)}>{item.title}</button>)}</div>
    </section>}
    {action&&<ActionDialog action={action} close={()=>setAction(undefined)} done={()=>{setAction(undefined);flash('Changes saved');void queryClient.invalidateQueries()}}/>}
  </>
}
function Portal({section}:{section:string}){
  const router=useRouter();
  const client=useQueryClient();
  const [message,flash]=useState('');
  const session=useQuery({queryKey:['session'],queryFn:()=>api<{user:User}>('/auth/me'),retry:false});
  if(session.isPending)return <Loading/>;
  if(session.error){
    if((session.error as RequestError).status!==401)return <ErrorPanel error={session.error} retry={()=>void session.refetch()}/>;
    return <Login onSignIn={()=>void session.refetch()}/>;
  }
  const user=session.data.user;
  const role=roles[user.role];
  const links=['home',...role.sections];
  return <div className="shell"><aside className="sidebar"><Brand/><nav aria-label="Workspace">{links.map(link=>{
    const Icon=icons[link as keyof typeof icons];return <Link aria-current={section===link?'page':undefined} key={link} href={link==='home'?'/':'/'+link}><Icon size={18}/>{titles[link]}</Link>
  })}</nav><div className="side-user"><span>{user.name.split(' ').map(part=>part[0]).slice(0,2).join('')}</span><div><strong>{user.name}</strong><small>{human(user.role)}</small></div></div></aside>
  <div className="main"><header className="topbar"><div><Link href="/">Workspace</Link><span aria-hidden="true"> / </span>{titles[section]}</div><div><Link href="/notifications" className="icon-button" aria-label="Notifications"><Bell size={19}/></Link><button className="icon-button" aria-label="Sign out" onClick={async()=>{try{await api('/auth/logout',post({}));client.clear();router.replace('/');void session.refetch()}catch(e){flash((e as Error).message)}}}><LogOut size={19}/></button></div></header>
  <main className="content">{message&&<div className="toast" role="status">{message}<button className="text-button" onClick={()=>flash('')}>Dismiss</button></div>}
    {section==='home'?<Overview user={user}/>:!links.includes(section)&&section!=='notifications'?<div className="empty"><h1>Access restricted</h1><Link href="/">Return to overview</Link></div>:section==='reports'?<><div className="page-title"><h1>{titles[section]}</h1></div><Reports/></>:<Records key={section} user={user} section={section} flash={flash}/>}
  </main></div></div>
}
export default function Workspace({section='home'}:{section?:string}){
  const [client]=useState(()=>new QueryClient({defaultOptions:{queries:{retry:false}}}));
  // WCAG 2.4.2: streamed metadata can leave <title> empty during client navigation, so set it
  // synchronously before paint whenever the section changes.
  useLayoutEffect(()=>{document.title=`${titles[section]??'Workspace'} | InsureCore`;},[section]);
  return <QueryClientProvider client={client}><Portal section={section}/></QueryClientProvider>;
}

