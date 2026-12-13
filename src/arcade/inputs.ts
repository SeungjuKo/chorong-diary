import type {Arcade,Controls} from './engine';

const codes=['KeyD','KeyF','KeyJ','KeyK'];
const actions:Record<string,string>={KeyJ:'peck',KeyK:'dash',Space:'jump'};
export function listen(host:HTMLElement,get:()=>Arcade|null,input:Controls,pause:(value:boolean)=>void){
  const abort=new AbortController(),opts={signal:abort.signal};
  const fingers=new Map<number,string>();
  const lanes=Array.from({length:4},()=>new Set<string>());
  const jumps=new Set<string>();
  let stick=-1;
  function lane(i:number,id:string,down:boolean){
    const sources=lanes[i];
    const was=sources.size;
    if(down)sources.add(id);else sources.delete(id);
    if(!!was!==!!sources.size){
      get()?.lane(i,down);
      host.querySelector('[data-pad="'+i+'"]')?.toggleAttribute('data-lit',down);
    }
  }
  function action(name:string,id:string,down:boolean){
    if(name==='jump'){
      if(down)jumps.add(id);else jumps.delete(id);
      input.getState().hold=!!jumps.size;
      if(down)get()?.jump();
    }else if(down&&(name==='dash'||name==='peck'))get()?.attack(name);
  }
  const playing=(a:Arcade|null)=>a&&!a.paused&&!a.done&&!a.shopping&&!a.selecting&&!a.transition;
  window.addEventListener('keydown',e=>{
    const a=get();
    if(!a||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
    if(a.shopping){
      if(e.code==='Escape')host.querySelector<HTMLButtonElement>('.shop header button')?.click();
      return;
    }
    if(e.code==='Escape'&&!a.selecting&&!a.done){pause(!a.paused);return;}
    if(!playing(a))return;
    if(a.mode===3){
      const i=codes.indexOf(e.code);
      if(i>=0){e.preventDefault();lane(i,e.code,true);}
      return;
    }
    if(!actions[e.code]&&!['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))return;
    e.preventDefault();
    const keys=input.getState().keys;
    if(keys.has(e.code))return;
    keys.add(e.code);action(actions[e.code],e.code,true);
  },opts);
  window.addEventListener('keyup',e=>{
    const i=codes.indexOf(e.code);
    if(i>=0)lane(i,e.code,false);
    input.getState().keys.delete(e.code);
    action(actions[e.code],e.code,false);
  },opts);
  function steer(e:PointerEvent,pad:HTMLElement){
    const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2,d=Math.max(28,Math.hypot(x,z));
    input.setState({x:x/d,z:z/d});
    (pad.firstElementChild as HTMLElement).style.transform='translate('+28*x/d+'px,'+28*z/d+'px)';
  }
  host.addEventListener('pointerdown',e=>{
    const a=get();
    if(!a||!playing(a)||e.button!==0||!(e.target instanceof Element))return;
    const el=e.target.closest<HTMLElement>('[data-pad],[data-action],.ac-pad,.ac-stage,.ac-tag');
    if(!el)return;
    if(el.classList.contains('ac-stage')){
      if(a.mode!==3){
        const r=el.getBoundingClientRect();
        a.click(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
      }
      return;
    }
    if(el.classList.contains('ac-tag')){a.visit(Number(el.dataset.game));return;}
    const name=el.dataset.pad??el.dataset.action??'stick';
    if(name==='stick'&&stick!==-1)return;
    e.preventDefault();
    const id=e.pointerId;
    fingers.set(id,name);
    if(name==='stick'){stick=id;steer(e,el);}
    else if(el.dataset.pad!==undefined)lane(Number(name),'p'+id,true);
    else action(name,'p'+id,true);
    if(el.hasPointerCapture(id)===false&&e.isTrusted)el.setPointerCapture(id);
  },opts);
  host.addEventListener('pointermove',e=>{
    if(e.pointerId===stick)steer(e,host.querySelector('.ac-pad')!);
  },opts);
  function center(){
    stick=-1;input.setState({x:0,z:0});
    const thumb=host.querySelector<HTMLElement>('.ac-pad div');if(thumb)thumb.style.transform='';
  }
  function release(e:PointerEvent){
    const id=e.pointerId,name=fingers.get(id);
    if(!name)return;
    fingers.delete(id);
    if(name==='stick')center();
    else if(name.length===1)lane(Number(name),'p'+id,false);
    else action(name,'p'+id,false);
  }
  window.addEventListener('pointerup',release,opts);
  window.addEventListener('pointercancel',release,opts);
  window.addEventListener('lostpointercapture',release,opts);
  function clear(){
    fingers.clear();jumps.clear();lanes.forEach(l=>l.clear());center();
    host.querySelectorAll('[data-lit]').forEach(el=>el.removeAttribute('data-lit'));
    get()?.clear();
  }
  host.addEventListener('arcade-clear',clear,opts);
  window.addEventListener('blur',()=>{clear();if(playing(get()))pause(true);},opts);
  return ()=>abort.abort();
}
