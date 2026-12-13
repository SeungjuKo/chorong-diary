import {wearSaved} from '../arcade/outfit';
import { controls } from './controls';
import { makeRides } from './rides';
import { exploration } from './exploration';
import { gates, nextPlace, starId, stations, type Trip, type Trick, type Position } from './trip';
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { makePepper } from './pepper';
import { ParrotRig } from './parrotRig';
import { landscape, stream, type Place } from './landscape';
import type { Pets } from '../state/pets';

export type Friend = keyof Pets | 'all';
const { clamp,smoothstep,lerp }=T.MathUtils;
const tau=Math.PI*2;

function release(root:T.Object3D) {
  const assets=new Set<T.Material|T.Texture|T.BufferGeometry>();
  root.traverse(o=>{
    if(o instanceof T.InstancedMesh) o.dispose();
    if(o instanceof T.SkinnedMesh) o.skeleton.dispose();
    if(!(o instanceof T.Mesh))return;
    assets.add(o.geometry);
    for(const mat of [o.material].flat()){
      assets.add(mat);
      for(const v of Object.values(mat))if(v instanceof T.Texture)assets.add(v);
    }
  });
  assets.forEach(a=>a.dispose());
}

export interface WorldHooks {
  selected:()=>Friend;
  trip:()=>Trip;
  onBusy:(label:string)=>void;
  error:(message:string)=>void;
  nearby:(index:number)=>void;
  travel:(place:Place)=>void;
  award:(kind:'found'|'stamps',id:string)=>void;
  position:(pos:Position)=>void;
  paused:()=>boolean;
}
export function openWorld(host:HTMLDivElement,place:Place,pets:Pets,hooks:WorldHooks){
  const {selected,onBusy,error}=hooks;
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  const canvas=renderer.domElement;
  canvas.style.cssText='width:100%;height:100%;display:block;touch-action:none;cursor:crosshair';
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','가고 싶은 곳을 누르거나 방향키로 이동하세요');
  host.append(canvas);
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(52,1,.15,105);
  const sun=new T.DirectionalLight(0xfff1de,1.9);
  sun.position.set(-5,10,6);
  const hemi=new T.HemisphereLight(0xfffaff,0xffdeb4,1.72);
  scene.add(sun,hemi);
  const scenery=landscape(scene,place);
  const rides=makeRides(scene,place);
  const extras=exploration(scene,place,hooks.trip);
  const sky=new T.Color();
  scene.background=sky;
  const mist=new T.Fog(0xc3e9ff,21,55);
  scene.fog=mist;
  let disposed=false;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    camera.aspect=w/h;
    camera.fov=clamp(57*.56/camera.aspect,46,73);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
    renderer.setSize(w,h,false);
  }
  resize();
  const observer=new ResizeObserver(resize);observer.observe(host);
  let rig:ParrotRig|undefined;
  const keys=(['big','bird','small'] as const).filter(key=>pets[key]);
  const friends=keys.map((key,i)=>{
    const dog=key==='bird'?null:makePepper(key==='big');
    const root=dog?.root??new T.Group();
    const scale=key==='bird'?2.2:key==='big'?.026:.021;
    const shade=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({
      color:0x49343a,transparent:true,opacity:.18,depthWrite:false
    }));
    shade.rotation.x=-Math.PI/2;
    if(!dog)new GLTFLoader().load('/parrot.glb',gltf=>{
      if(disposed){release(gltf.scene);return;}
      root.add(gltf.scene);
      rig=new ParrotRig(gltf.scene,gltf.animations);
      gltf.scene.traverse(o=>{
        if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial) {
          o.material.emissiveMap=o.material.map;
          o.material.emissive.setRGB(.17,.17,.17);
        }
      });
      wearSaved(gltf.scene);
    },undefined,()=>{if(!disposed)error('초롱이를 불러오지 못했어요. 다시 시도해 주세요.');});
    scene.add(root,shade);
    const x=(i-(keys.length-1)/2)*2.25,z=key==='bird'?4.7:5.9;
    root.position.set(x,0,z);
    return {key,dog,root,shade,scale,x,z,tx:x,tz:z,yaw:-x*.12,slot:-1,jump:-10,roam:4+i*2,homeX:x,homeZ:z};
  });
  const marker=new T.Mesh(new T.RingGeometry(.34,.41,32),new T.MeshBasicMaterial({color:0xffffff,transparent:true}));
  marker.rotation.x=-Math.PI/2;
  scene.add(marker);
  type Actor=typeof friends[number];
  const team=()=>friends.filter(f=>selected()==='all'||selected()===f.key);
  const center=new T.Vector3(0,0,5),cameraFocus=new T.Vector3(0,1.4,5);
  const seat=new T.Vector3(),desired=new T.Vector3();
  const ball=scenery.ball;
  ball.position.set(.7,.5,7.8);
  const from=ball.position.clone(),aim=from.clone();
  let t=0,last=0,ring=-20,angle=0,startAngle=0,start=-10,duration=0;
  let activity=-1,trick:Trick|null=null,nearest=0,previous=selected(),lastHud=-1,changing=false;
  const isBusy=()=>activity!==-1||trick!==null;
  const point=(f:Actor,x:number,z:number)=>{
    f.tx=f.homeX=clamp(x,-17,17);f.tz=f.homeZ=clamp(z,-17,17);f.roam=t+4+Math.random()*3;
  };
  function move(x:number,z:number) {
    if(isBusy())return;
    x=clamp(x,-17,17);z=clamp(z,-17,17);
    ring=t;marker.position.set(x,.21,z);
    const group=team();
    group.forEach((f,i)=>{
      const offset=(i-(group.length-1)/2)*2.05;
      point(f,x+offset*Math.cos(input.view.yaw),z-offset*Math.sin(input.view.yaw));
    });
  }
  function jump(){
    if(isBusy())return;
    for(const f of team())if(t-f.jump>(f.dog?.74:2.35))f.jump=t;
  }
  const input=controls(canvas,camera,move,jump,()=>play(nearest));
  function go(x:number,z:number){
    if(isBusy())return;
    const group=team();
    group.forEach((f,i)=>{
      point(f,x+(i-(group.length-1)/2)*2.05,z);
      f.x=f.tx;f.z=f.tz;f.jump=-10;
    });
    cameraFocus.set(x,1.3,z);
    input.reset();input.clear();
    extras.burst(x,z,t);
  }
  function stop(completed=false){
    if(completed && activity>=0) {
      hooks.award('stamps',starId(place,activity));extras.burst(center.x,center.z,t);
    }
    if(activity>0)rides[activity-1].update(t,null);
    activity=-1;trick=null;
    for(const f of friends){f.slot=-1;point(f,f.x,f.z);}
    onBusy('');
  }
  function play(index=nearest){
    if(isBusy()){stop();return;}
    if(index>0)go(rides[index-1].x,rides[index-1].z+3.5);
    else if(place==='fair')go(0,1.3);
    else if(place==='mountain')go(0,center.z>stream(center.x)?6.9:-.65);
    else {
      go(clamp(center.x,-12,12),clamp(center.z,-11,13));
      from.set(center.x,.52,center.z+1);
      from.x=clamp(from.x,-12,12);from.z=clamp(from.z,-11,13);
      aim.set(from.x>0?from.x-3:from.x+3,.52,from.z-5.5);
    }
    activity=index;start=t;startAngle=angle;
    duration=index>0?rides[index-1].duration:place==='fair'?10:place==='park'?2.9:2.75;
    team().forEach((f,i)=>{
      f.slot=i;
      if(index!==0)return;
      if(place==='mountain')point(f,f.x,f.z>3?-.65:6.9);
      if(place==='park')point(f,aim.x+f.x-clamp(center.x,-12,12),aim.z-.87);
    });
    onBusy(index>0?rides[index-1].label:place==='fair'?'관람차':place==='park'?'공 쫓기':'물놀이');
  }
  function perform(action:Trick){
    if(isBusy())stop();
    trick=action;start=t;duration=action==='낮잠 자기'?6:3.5;
    team().forEach((f,i)=>{point(f,f.x,f.z);f.slot=i;});
    if(action==='불꽃놀이')extras.burst(center.x,center.z,t,true);
    onBusy(action);
  }
  function avoid(f:Actor){
    for(const o of scenery.collisions){
      const dx=f.x-o.x,dz=f.z-o.z,d=Math.hypot(dx,dz);
      if(d<o.r+.4){
        const k=(o.r+.4)/(d||1);
        f.x=o.x+(d?dx:1)*k;f.z=o.z+dz*k;
      }
    }
    f.x=clamp(f.x,-17,17);f.z=clamp(f.z,-17,17);
  }
  function updateSky(){
    const mode=hooks.trip().sky;
    sky.set({night:0x20305e,pink:0xffbca7,snow:0xdef5ff,rain:0xa9c5da,sun:0xa5dcff}[mode]);
    mist.color.copy(sky);mist.far=mode==='rain'||mode==='snow'?37:55;
    sun.color.set(mode==='pink'?0xffa17f:mode==='night'?0x98b4ff:0xfff5e3);
    sun.intensity=mode==='night'?.52:mode==='rain'?.72:1.88;
    hemi.color.set(mode==='night'?0x91abff:mode==='pink'?0xffdfcd:0xfffaff);
    hemi.intensity=mode==='night'?.91:1.65;
  }
  const coords=(group:Actor[])=>{
    center.set(0,0,0);
    for(const f of group){center.x+=f.x;center.z+=f.z;}
    center.divideScalar(group.length);
  };
  function checkLandmarks(group:Actor[]){
    const near=(x:number,z:number,r:number)=>group.some(f=>Math.hypot(f.x-x,f.z-z)<r);
    for(const [i,[x,z]] of gates.entries()){
      if(near(x,z,1.14)&&!changing){changing=true;hooks.travel(nextPlace(place,i));return;}
    }
    extras.coins.forEach((m,i)=>{
      if(m.visible&&near(m.position.x,m.position.z,1.16)){
        m.visible=false;
        extras.burst(m.position.x,m.position.z,t);
        hooks.award('found',starId(place,i));
      }
    });
    const idx=rides.findIndex(r=>near(r.x,r.z,4.5))+1;
    if(nearest!==idx){nearest=idx;hooks.nearby(idx);}
  }
  function updateCamera(dt:number){
    const {yaw,pitch,zoom}=input.view;
    const wheel=activity===0&&place==='fair';
    const ride=activity>0?rides[activity-1]:null;
    if(wheel)desired.set(0,3.6,-2);
    else if(ride)desired.set(ride.x,2.05,ride.z);
    else desired.set(center.x,1.4,center.z);
    cameraFocus.lerp(desired,1-Math.exp(-dt*6));
    const distance=clamp((wheel?20:ride?16:selected()==='all'?13.8:10.5)*zoom,5,32);
    const a=wheel?Math.min(.31,pitch):pitch;
    camera.position.set(Math.sin(yaw)*Math.cos(a),Math.sin(a),Math.cos(yaw)*Math.cos(a))
      .multiplyScalar(distance).add(cameraFocus);
    camera.lookAt(cameraFocus);
    if(t-lastHud>.11){
      lastHud=t;
      hooks.position({x:center.x,z:center.z,angle:yaw});
    }
  }
  function frame(now:number){
    const dt=last?clamp((now-last)*.001,0,.1):.016;last=now;
    if(hooks.paused() && t>0){input.clear();return;}
    t+=dt;
    const group=team();
    if(selected()!==previous){
      previous=selected();
      if(previous==='all'){
        const leader=group.reduce((a,b)=>a.root.position.distanceTo(cameraFocus)<b.root.position.distanceTo(cameraFocus)?a:b);
        go(leader.x,leader.z);
      }
    }
    const elapsed=t-start;
    if(isBusy() && elapsed>=duration)stop(true);
    const progress=clamp(elapsed/(duration||1),0,1);
    const wheel=activity===0&&place==='fair';
    if(wheel)angle=startAngle+tau*smoothstep(progress,.12,.88)*(reduced?.125:1);
    else if(!reduced)angle+=dt*.16;
    scenery.update(reduced?0:t,angle);
    const rideProgress=clamp((progress-.12)/.76,0,1);
    rides.forEach((r,i)=>r.update(t,activity===i+1?rideProgress:null));
    updateSky();
    marker.visible=t-ring<.75;
    marker.material.opacity=1-clamp((t-ring)/.75,0,1);
    marker.scale.setScalar(1+clamp(t-ring,0,1));
    if(place==='park' && activity===0){
      const u=clamp(elapsed/1.42,0,1);
      ball.position.lerpVectors(from,aim,u);
      const bounce=u<.6?u/.6:u<.86?(u-.6)/.26:(u-.86)/.14;
      ball.position.y+=4*bounce*(1-bounce)*(u<.6?2.9:u<.86?.75:.21);
      ball.rotation.set(u*8,0,u*6);
    }
    const axis=input.read(dt);
    const steering=axis.lengthSq()>.0025&&!isBusy();
    const clock=reduced?0:t;
    let walking=false;
    for(const [index,f] of friends.entries()){
      const chosen=group.includes(f),riding=f.slot>=0&&(wheel||activity>0);
      if(hooks.trip().auto && !isBusy() && !reduced && t>f.roam && !steering){
        f.roam=t+3+Math.random()*4;
        f.tx=clamp(f.homeX+Math.sin(t*1.2+index)*(chosen?.68:2.3),-17,17);
        f.tz=clamp(f.homeZ+Math.cos(t+index)*(chosen?.6:1.9),-17,17);
        if(Math.random()<.5)f.jump=t;
      }
      const oldX=f.x,oldZ=f.z;
      if(steering && chosen){
        const offset=(group.indexOf(f)-(group.length-1)/2)*2.05;
        const spread=1-Math.exp(-dt*3);
        f.x+=axis.x*dt*6+(center.x+offset*Math.cos(input.view.yaw)-f.x)*spread;
        f.z+=axis.y*dt*6+(center.z-offset*Math.sin(input.view.yaw)-f.z)*spread;
      }else{
        const dx=f.tx-f.x,dz=f.tz-f.z,d=Math.hypot(dx,dz);
        const amount=Math.min(1,dt*Math.min(7,5.9/(d||1)));
        f.x+=dx*amount;f.z+=dz*amount;
      }
      if(!isBusy()&&f.dog)avoid(f);
      f.x=clamp(f.x,-17,17);f.z=clamp(f.z,-17,17);
      if(steering&&chosen)point(f,f.x,f.z);
      const vx=f.x-oldX,vz=f.z-oldZ;
      const speed=Math.hypot(vx,vz)/(dt||1);
      const moving=speed>.14;
      if(chosen&&moving)walking=true;
      const dancing=trick==='춤추기'&&chosen,wave=trick==='인사하기'&&chosen;
      const sleep=trick==='낮잠 자기'&&chosen?Math.sin(Math.PI*progress):0;
      const heading=moving?Math.atan2(vx,vz):input.view.yaw+(f.dog?0:.48)+Math.sin(clock+index)*.13;
      f.yaw+=Math.atan2(Math.sin(heading-f.yaw),Math.cos(heading-f.yaw))*(1-Math.exp(-dt*9));
      const river=place==='mountain'&&Math.abs(f.z-stream(f.x))<1.5;
      const bridge=river && [3.55,10].some(x=>Math.abs(Math.abs(f.x)-x)<.78);
      const air=riding?smoothstep(progress,0,.12)*(1-smoothstep(progress,.88,1)):0;
      const leap=clamp((t-f.jump)/(f.dog?.74:2.35),0,1);
      const hop=4*leap*(1-leap);
      let lift=bridge?.35:river?.22:.085;
      if(!f.dog)lift+=clamp(speed*.35,0,1.55)+hop*3.1;
      else if(river && !bridge && moving && !reduced)lift+=.45*Math.abs(Math.sin(t*8));
      f.root.position.set(f.x,lift,f.z);
      let rideYaw=0;
      if(riding){
        if(wheel)seat.copy(scenery.cabins[f.slot*2].position);
        else rideYaw=rides[activity-1].seat(f.slot,rideProgress,seat);
        f.root.position.lerp(seat,air);
        if(wheel)f.root.position.z+=air*.22;
        f.root.position.y+=air*.04+Math.sin(air*Math.PI)*1.3;
      }
      f.root.rotation.y=lerp(f.yaw,rideYaw,air)+(dancing?progress*tau*2:0);
      f.root.rotation.z=dancing?.15*Math.sin(t*12):wave?.12*Math.sin(t*9):0;
      f.root.scale.setScalar(f.scale*(1-(wheel?.55:.46)*air));
      f.root.scale.y*=1-.48*sleep;
      f.shade.position.set(f.x,river?.12:.096,f.z);
      f.shade.scale.set(.89,.48,1);
      f.shade.material.opacity=.19*(1-air);
      const flap=clamp(speed/3+hop+Number(dancing||wave),0,1);
      if(f.dog) {
        const bounce=dancing||wave?Math.abs(Math.sin(t*6))*.8:hop;
        f.root.position.y+=hop*.64;
        f.dog.animate(clock,reduced?0:Math.min(speed/4,1),moving||riding||dancing,{jump:bounce,tilt:wave?.8:0,rub:sleep});
      } else if(rig){
        rig.begin(dt);
        rig.rotate('head',.09*Math.sin(clock*3)+sleep*.65,.24*Math.sin(clock*2));
        rig.rotate('tail',.44);
        const blink=clock%4>3.8?1:sleep;
        rig.morph('eyeCloseL',blink); rig.morph('eyeCloseR',blink);
        for(const side of ['L','R'] as const)
          rig.rotate(`wing${side}`, -.58*flap,0,(side==='L'?1:-1)*flap*(1.24+.68*Math.sin(clock*21)));
      }
      for(let j=0;j<9;j++){
        const drop=scenery.sprays[9*index+j];
        drop.visible=river&&!bridge&&moving&&!reduced;
        if(!drop.visible)continue;
        const u=(t*2.1+j*.237)%1;
        drop.position.set(f.x+Math.sin(j*4)*u, .15+u*(1-u)*3.5, f.z+.32+Math.cos(j*4)*u);
      }
    }
    coords(group);
    if(!isBusy())checkLandmarks(group);
    extras.tick(t,dt,group[0].root.position,walking);
    updateCamera(dt);
    renderer.render(scene,camera);
  }
  scenery.sprays.slice(friends.length*9).forEach(drop=>{drop.visible=false;});
  renderer.setAnimationLoop(frame);
  function photo(){
    renderer.render(scene,camera);
    const a=document.createElement('a');
    a.href=canvas.toDataURL('image/png');a.download='초롱이-'+place+'-'+Date.now()+'.png';a.click();
  }
  return {play,move,jump,perform,go,photo,reset:input.reset,zoom:input.zoom,pad:input.pad,
    visit:(i:number)=>go(stations[i][0],stations[i][1]+3.5),
    dispose(){
      disposed=true;observer.disconnect();input.dispose();extras.dispose();
      renderer.setAnimationLoop(null);release(scene);renderer.dispose();canvas.remove();
    }};
}
