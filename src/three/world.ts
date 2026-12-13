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

export function openWorld(host:HTMLDivElement,place:Place,pets:Pets,selected:()=>Friend,
  onBusy:(busy:boolean)=>void, error:(message:string)=>void){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  const canvas=renderer.domElement;
  canvas.style.cssText='width:100%;height:100%;display:block;touch-action:none;cursor:crosshair';
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','가고 싶은 곳을 누르거나 방향키로 이동하세요');
  host.append(canvas);
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-6,6,9,-9,.1,90);
  camera.position.set(0,1.45+15,26);
  camera.lookAt(0,1.45,0);
  camera.updateMatrixWorld();
  const sun=new T.DirectionalLight(0xfff1de,1.9);
  sun.position.set(-5,10,6);
  scene.add(sun,new T.HemisphereLight(0xfffaff,0xffdeb4,1.72));
  const scenery=landscape(scene,place);
  let disposed=false;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const height=clamp(12*h/w,16.4,20);
    camera.top=height/2;camera.bottom=-height/2;
    camera.right=height*w/h/2;camera.left=-camera.right;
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
    },undefined,()=>{if(!disposed)error('초롱이를 불러오지 못했어요. 다시 시도해 주세요.');});
    scene.add(root,shade);
    const x=(i-(keys.length-1)/2)*2.65,z=key==='bird'?4.7:6.2;
    root.position.set(x,0,z);
    return {key,dog,root,shade,scale,x,z,tx:x,tz:z,yaw:-x*.12,slot:-1};
  });
  const marker=new T.Mesh(new T.RingGeometry(.34,.41,32),new T.MeshBasicMaterial({color:0xffffff,transparent:true}));
  marker.rotation.x=-Math.PI/2;
  scene.add(marker);
  let t=0,start=-10,last=0,busy=false,angle=0,ring=-10,initialAngle=0;
  const participants=()=>friends.filter(f=>selected()==='all'||selected()===f.key);
  const ball=scenery.ball;
  ball.position.set(.6,.5,7.6);
  const from=ball.position.clone(),aim=from.clone();
  function move(x:number,z:number){
    if(busy)return;
    const team=participants();
    const edge=Math.max(1,camera.right-1.1-(team.length-1)*1.17);
    x=clamp(x,-edge,edge);z=clamp(z,place==='fair'?1:-.4,8);
    ring=t;marker.position.set(x,.16,z);
    team.forEach((f,i)=>{f.tx=x+(i-(team.length-1)/2)*2.34;f.tz=z;});
  }
  const ray=new T.Raycaster(), plane=new T.Plane(new T.Vector3(0,1,0),0);
  const onTap=(e:PointerEvent)=>{
    if(!e.isPrimary||e.button!==0)return;
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height),camera);
    const hit=ray.ray.intersectPlane(plane,new T.Vector3());
    if(hit)move(hit.x,hit.z);
  };
  canvas.addEventListener('pointerdown',onTap);
  canvas.onkeydown=e=>{
    const team=participants();
    if(!e.key.startsWith('Arrow')||!team.length)return;
    e.preventDefault();
    const center=team.reduce((p,f)=>({tx:p.tx+f.tx/team.length,tz:p.tz+f.tz/team.length}),{tx:0,tz:0});
    move(center.tx+(e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0),
         center.tz+(e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0));
  };
  function play(){
    if(busy||!friends.length)return;
    const team=participants();
    start=t;initialAngle=angle;
    from.copy(ball.position);
    aim.set(from.x>0?-2.25:2.25,.5,from.z>4?1.5:6.8);
    team.forEach((f,i)=>{
      f.slot=i;
      if(place==='mountain'){
        f.tx=(i-(team.length-1)/2)*2.7;
        f.tz=f.z>stream(f.x)?.12:6.85;
      }else if(place==='park'){
        f.tx=aim.x+(i-(team.length-1)/2)*1.95;f.tz=aim.z-.94;
      }
    });
    onBusy(true);busy=true;
  }
  const duration=place==='fair'?(reduced?4:10):place==='park'?2.85:2.5;
  renderer.setAnimationLoop(now=>{
    const dt=last?clamp((now-last)*.001,0,.08):0;last=now;t+=dt;
    const elapsed=t-start;
    if(busy && elapsed>=duration){
      busy=false;onBusy(false);friends.forEach(f=>{f.slot=-1;});
    }
    const progress=clamp(elapsed/duration,0,1);
    if(busy && place==='fair')angle=initialAngle+tau*smoothstep(progress,.12,.88)*(reduced?.125:1);
    else if(!reduced)angle+=dt*.16;
    scenery.update(reduced?0:t,angle);
    marker.visible=t-ring<.75;
    marker.material.opacity=1-clamp((t-ring)/.75,0,1);
    marker.scale.setScalar(1+clamp(t-ring,0,1));
    if(place==='park' && elapsed<3){
      const u=clamp(elapsed/1.42,0,1);
      ball.position.lerpVectors(from,aim,u);
      const bounce=u<.6?u/.6:u<.86?(u-.6)/.26:(u-.86)/.14;
      ball.position.y+=4*bounce*(1-bounce)*(u<.6?2.9:u<.86?.75:.21);
      ball.rotation.set(u*8,0,u*6);
    }
    for(const [index,f] of friends.entries()){
      const riding=f.slot>=0 && place==='fair';
      const dx=f.tx-f.x,dz=f.tz-f.z,d=Math.hypot(dx,dz);
      const speed=Math.min(d*7,f.slot>=0?6:4.4),amount=Math.min(1,dt*speed/(d||1));
      f.x+=dx*amount;f.z+=dz*amount;
      const moving=speed>.15;
      const heading=moving?Math.atan2(dx,dz):-.12*f.x+(f.dog?0:.48);
      f.yaw+=Math.atan2(Math.sin(heading-f.yaw),Math.cos(heading-f.yaw))*(1-Math.exp(-dt*8));
      const river=place==='mountain'&&Math.abs(f.z-stream(f.x))<1.5;
      const air=riding?smoothstep(progress,0,.12)*(1-smoothstep(progress,.88,1)):0;
      let lift=river?.22:.085;
      if(!f.dog)lift+=clamp(speed*.35,0,1.55);
      else if(river && moving && !reduced)lift+=.45*Math.abs(Math.sin(t*8));
      f.root.position.set(f.x,lift,f.z);
      if(riding){
        const seat=scenery.cabins[f.slot*2];
        f.root.position.lerp(seat.position,air);
        f.root.position.z+=air*.22;
        f.root.position.y+=air*.04+Math.sin(air*Math.PI)*1.3;
      }
      f.root.rotation.y=lerp(f.yaw,0,air);
      f.root.scale.setScalar(f.scale*(1-.55*air));
      f.shade.position.set(f.x,river?.1:.096,f.z);
      f.shade.scale.set(.89,.48,1);
      f.shade.material.opacity=.19*(1-air);
      const clock=reduced?0:t;
      if(f.dog) f.dog.animate(clock,reduced?0:Math.min(speed/4,1),moving||riding);
      else if(rig){
        rig.begin(dt);
        rig.rotate('head',.09*Math.sin(clock*3),.24*Math.sin(clock*2));
        rig.rotate('tail',.44);
        rig.morph('eyeCloseL',clock%4>3.8?1:0);
        rig.morph('eyeCloseR',clock%4>3.8?1:0);
        for(const side of ['L','R'] as const){
          const swing=Math.min(1,speed/3);
          rig.rotate(`wing${side}`, -.58*swing,0,(side==='L'?1:-1)*swing*(1.24+.68*Math.sin(clock*21)));
        }
      }
      for(let j=0;j<9;j++){
        const drop=scenery.sprays[9*index+j];
        drop.visible=river&&moving&&!reduced;
        if(!drop.visible)continue;
        const u=(t*2.1+j*.237)%1;
        drop.position.set(f.x+Math.sin(j*4)*u, .15+u*(1-u)*3.5, f.z+.32+Math.cos(j*4)*u);
      }
    }
    renderer.render(scene,camera);
  });
  scenery.sprays.slice(friends.length*9).forEach(drop=>{drop.visible=false;});
  return {play,move,dispose(){
    disposed=true;observer.disconnect();canvas.removeEventListener('pointerdown',onTap);
    renderer.setAnimationLoop(null);release(scene);renderer.dispose();canvas.remove();
  }};
}
