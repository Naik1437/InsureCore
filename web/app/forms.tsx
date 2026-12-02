'use client';
import {useId,useState,type FormEvent} from 'react';
import {X} from 'lucide-react';
import {z} from 'zod';

export type Field={name:string;label:string;type?:string;value?:string;options?:{value:string;label:string}[];hint?:string;required?:boolean};
export type Action={title:string;fields:Field[];run:(values:Record<string,string>,form:FormData)=>Promise<unknown>;help?:string;key?:string};
export function ActionDialog({action,close,done}:{action:Action;close:()=>void;done:()=>void}){
  const headingId=useId();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const parsed=z.record(z.string(),z.string().max(1000)).safeParse(Object.fromEntries([...form].filter(([,value])=>typeof value==='string')));
    if(!parsed.success){setError('Use at most 1,000 characters per field.');return;}
    setBusy(true);
    setError('');
    try{await action.run(parsed.data,form);done()}
    catch(e){setError((e as Error).message)}
    finally{setBusy(false)}
  }
  return <dialog aria-labelledby={headingId} aria-busy={busy} className="dialog" ref={element=>{if(element&&!element.open)element.showModal()}} onCancel={event=>{event.preventDefault();if(!busy)close()}}>
    <div className="dialog-head"><h2 id={headingId}>{action.title}</h2><button type="button" aria-label="Close dialog" className="icon-button" onClick={close} disabled={busy}><X size={20}/></button></div>
    {action.help&&<p className="muted">{action.help}</p>}
    <form onSubmit={submit} className="form">
      {action.fields.map(field=><label key={field.name}>{field.label}
        {field.options?<select name={field.name} required={field.required!==false} defaultValue={field.value||''}><option value="" disabled>Choose an option</option>{field.options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:
          field.type==='textarea'?<textarea name={field.name} required={field.required!==false} rows={3} defaultValue={field.value}/>:
          <input name={field.name} type={field.type||'text'} required={field.required!==false} defaultValue={field.value} accept={field.type==='file'?'.pdf,.png,.jpg,.jpeg':undefined}/>}
        {field.hint&&<small className="muted">{field.hint}</small>}
      </label>)}
      {error&&<p role="alert" className="error">{error}</p>}
      <div className="dialog-actions"><button type="button" className="secondary" disabled={busy} onClick={close}>Cancel</button><button className="primary" disabled={busy}>{busy?<span role="status" aria-live="polite">Saving…</span>:action.title}</button></div>
    </form>
  </dialog>
}
