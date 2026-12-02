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
