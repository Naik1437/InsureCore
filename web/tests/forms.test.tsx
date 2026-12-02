import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {ActionDialog} from '../app/forms';
afterEach(cleanup);
function setup(run:()=>Promise<unknown>){
  Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value:function(this:HTMLDialogElement){this.open=true}});
  const done=vi.fn();
  render(<ActionDialog action={{title:'Save record',fields:[{name:'note',label:'Notes'}],run}} done={done} close={()=>{}}/>);
  fireEvent.change(screen.getByLabelText('Notes'),{target:{value:'Synthetic evidence'}});
  fireEvent.submit(screen.getByRole('button',{name:'Save record'}).closest('form')!);
  return done;
}
it('passes form values and signals success',async()=>{
  const run=vi.fn(async()=>true);
  const done=setup(run);
  await waitFor(()=>expect(done).toHaveBeenCalledOnce());
  expect(run).toHaveBeenCalledWith({note:'Synthetic evidence'},expect.any(FormData));
});
it('renders the API error and leaves the form open',async()=>{
  const done=setup(async()=>{throw new Error('Evidence missing')});
  expect((await screen.findByRole('alert')).textContent).toBe('Evidence missing');
  expect(done).not.toHaveBeenCalled();
});
it('blocks oversized text before calling the API and exposes an accessible error',async()=>{
  const run=vi.fn(async()=>true);
  Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value:function(this:HTMLDialogElement){this.open=true}});
  render(<ActionDialog action={{title:'Save record',fields:[{name:'note',label:'Notes'}],run}} done={()=>{}} close={()=>{}}/>);
  fireEvent.change(screen.getByLabelText('Notes'),{target:{value:'x'.repeat(1001)}});
  fireEvent.submit(screen.getByRole('button',{name:'Save record'}).closest('form')!);
  expect((await screen.findByRole('alert')).textContent).toContain('1,000 characters');
  expect(run).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog',{name:'Save record'}).getAttribute('aria-busy')).toBe('false');
});
it('announces the loading state and disables repeat submit',async()=>{
  let complete!:()=>void;
  Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value:function(this:HTMLDialogElement){this.open=true}});
  render(<ActionDialog action={{title:'Save record',fields:[{name:'note',label:'Notes'}],run:()=>new Promise(resolve=>{complete=()=>resolve(true)})}} done={()=>{}} close={()=>{}}/>);
  fireEvent.change(screen.getByLabelText('Notes'),{target:{value:'ok'}});
  fireEvent.submit(screen.getByRole('button',{name:'Save record'}).closest('form')!);
  expect((await screen.findByRole('status')).textContent).toContain('Saving');
  expect((screen.getByRole('button',{name:/Saving/}) as HTMLButtonElement).disabled).toBe(true);
  complete();
});
