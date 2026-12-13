import * as T from 'three';

export function controls(canvas:HTMLCanvasElement,camera:T.Camera,
  target:(x:number,z:number)=>void,jump:()=>void,play:()=>void) {
  const {clamp}=T.MathUtils;
  const held=new Set<string>();
  const pointers=new Map<number,T.Vector2>();
  const pad=new T.Vector2(),motion=new T.Vector2();
  const view={yaw:0,pitch:.48,zoom:1};
  const zoom=(factor:number)=>view.zoom=clamp(view.zoom*factor,.53,1.76);
  const ray=new T.Raycaster(), plane=new T.Plane(new T.Vector3(0,1,0),0);
  const events=new AbortController(),opts={signal:events.signal};
  let moved=0;
  function clear(){held.clear();pad.set(0,0);pointers.clear();}
  window.addEventListener('blur',clear,opts);
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||document.querySelector('[role=dialog],dialog[open]') ||
       (e.target instanceof HTMLElement&&e.target.closest('input,textarea,select')))return;
    const k=e.code;
    if(!['KeyW','KeyA','KeyS','KeyD','ArrowRight','ArrowLeft','ArrowDown','ArrowUp','Space','KeyE','KeyQ','KeyR','Equal','Minus'].includes(k))return;
    if(k==='Space' && e.target instanceof HTMLButtonElement)return;
    e.preventDefault();held.add(k);
    if(e.repeat)return;
    if(k==='Space')jump();
    if(k==='KeyE')play();
    if(k==='Equal')zoom(.85);
    if(k==='Minus')zoom(1.18);
  },opts);
  window.addEventListener('keyup',e=>held.delete(e.code),opts);
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(.0012*e.deltaY));},{...opts,passive:false});
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));
    moved=pointers.size>1?99:0;
  },opts);
  canvas.addEventListener('pointermove',e=>{
    const prev=pointers.get(e.pointerId);
    if(!prev)return;
    const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
    moved+=Math.hypot(dx,dy);
    if(pointers.size===2){
      const other=[...pointers.values()].find(v=>v!==prev)!;
      const before=prev.distanceTo(other);
      prev.set(e.clientX,e.clientY);
      zoom(Math.max(10,before)/Math.max(10,prev.distanceTo(other)));
    }else{
      if(moved>5){
        view.yaw-=dx*.009;
        view.pitch=clamp(view.pitch+dy*.005,.18,1.24);
      }
      prev.set(e.clientX,e.clientY);
    }
  },opts);
  canvas.addEventListener('pointerup',e=>{
    if(!pointers.delete(e.pointerId)||moved>5)return;
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height),camera);
    const hit=ray.ray.intersectPlane(plane,new T.Vector3());
    if(hit)target(hit.x,hit.z);
  },opts);
  canvas.addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId),opts);
  const key=(a:string,b?:string)=>Number(held.has(a)||!!b&&held.has(b));
  function read(dt:number){
    view.yaw+=(key('KeyQ')-key('KeyR'))*dt*1.9;
    const x=pad.x+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft');
    const z=pad.y+key('KeyS','ArrowDown')-key('KeyW','ArrowUp');
    const c=Math.cos(view.yaw),s=Math.sin(view.yaw);
    return motion.set(c*x+s*z,c*z-s*x).clampLength(0,1);
  }
  return {pad,view,zoom,read,clear,reset:()=>Object.assign(view,{yaw:0,pitch:.48,zoom:1}),dispose:()=>events.abort()};
}
