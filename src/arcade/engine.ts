import * as T from 'three';
import {createStore} from 'zustand/vanilla';
import {ChorongActor} from './ChorongActor';
import {VFXPool} from './VFXPool';
import {scenery,toy} from './art';
import {games,trophies,type RecordBook,saveBook} from './records';
import type {SoundEngine} from './SoundEngine';

const {clamp,damp}=T.MathUtils;
const {sin,cos,hypot,PI}=Math;
export const controls=()=>createStore(()=>({x:0,z:0,hold:false,keys:new Set<string>()}));
export type Controls=ReturnType<typeof controls>;
export type Screen={mode:number;done:boolean;score:number;earned:number;lost:boolean};
type Body={
  obj:T.Group;kind:string;index:number;scale:number;materials:T.MeshStandardMaterial[];
  vx:number;vy:number;vz:number;life:number;flash:number;knocked:boolean;active:boolean;
};
export function release(root:T.Object3D){
  const resources=new Set<{dispose:()=>void}>();
  root.traverse(o=>{
    if(o instanceof T.SkinnedMesh)resources.add(o.skeleton);
    if(o instanceof T.InstancedMesh)resources.add(o);
    if(o instanceof T.Mesh||o instanceof T.Sprite||o instanceof T.Points||o instanceof T.Line){
      if(!(o instanceof T.Sprite))resources.add(o.geometry);
      for(const m of [o.material].flat()){
        resources.add(m);
        for(const t of Object.values(m))if(t instanceof T.Texture)resources.add(t);
      }
    }
  });
  resources.forEach(r=>r.dispose());
  root.removeFromParent();
}
const islands=[[0,4,3,0],[-2,-1,2.4,.6],[2,-6,2.35,1],[-1,-11,2.3,.2],[1,-16,3,.8]];
export class Arcade {
  root=new T.Group();
  stage=new T.Group();
  actor:ChorongActor;
  fx:VFXPool;
  shadow=new T.Mesh(new T.CircleGeometry(1,40),new T.MeshBasicMaterial({color:0x603349,transparent:true,depthWrite:false}));
  bodies:Body[]=[];
  pos=new T.Vector3();
  vel=new T.Vector3();
  focus=new T.Vector3();
  dir=new T.Vector3();
  ray=new T.Raycaster();
  tagPosition=new T.Vector3();
  tags:NodeListOf<HTMLButtonElement>;
  waypoint:Body|null=null;
  mode=0;done=false;paused=false;time=0;clock=0;limit=0;
  combo=0;lastHit=-10;score=0;hp=5;earned=0;fever=0;spawn=0;serial=0;
  trauma=0;stop=0;kick=0;buffer=0;coyote=0;air=0;ground=true;
  pound=false;peck=1;yaw=0;boost=0;bounce=0;dance=0;
  transition=0;destination=0;warning=false;nextNote=0;beatStart=0;
  hud:HTMLElement;hint:HTMLElement;stat:HTMLElement;timer:HTMLElement;
  constructor(private scene:T.Scene,private camera:T.PerspectiveCamera,model:T.Group,clips:T.AnimationClip[],
    private input:Controls,private sound:SoundEngine,private book:RecordBook,el:HTMLElement,private screen:(s:Screen)=>void){
    this.tags=el.querySelectorAll('.ac-tag');
    this.hud=el.querySelector('.ac-seeds')!;
    this.hint=el.querySelector('.ac-hint')!;
    this.stat=el.querySelector('.ac-score')!;
    this.timer=el.querySelector('.ac-timer')!;
    this.actor=new ChorongActor(model,clips);
    this.shadow.rotation.x=-PI/2;
    const key=new T.DirectionalLight(0xffedcc,1.65),fill=new T.DirectionalLight(0xffbdd8,.84),rim=new T.DirectionalLight(0xfff9cf,1.62);
    key.position.set(4,8,5);fill.position.set(-5,4,2);rim.position.set(2,4,-6);
    this.root.add(key,fill,rim,new T.HemisphereLight(0xfff6ff,0xffd5c3,1.37),this.actor.root,this.shadow);
    scene.add(this.root);
    this.fx=new VFXPool(scene);
    this.start(0);
  }
  add(kind:string,x:number,y:number,z:number,scale=1,index=0){
    const obj=toy(kind,index);
    obj.position.set(x,y,z);obj.scale.setScalar(scale);
    const materials:T.MeshStandardMaterial[]=[];
    obj.traverse(o=>{
      if(o instanceof T.Mesh)for(const m of [o.material].flat())if(m instanceof T.MeshStandardMaterial&&!materials.includes(m))materials.push(m);
    });
    const body:Body={obj,kind,index,scale,materials,vx:0,vy:0,vz:0,life:0,flash:0,knocked:false,active:true};
    this.stage.add(obj);this.bodies.push(body);return body;
  }
  start(mode:number){
    release(this.stage);this.stage=new T.Group();this.root.add(this.stage);
    this.bodies=[];this.mode=mode;this.done=false;this.waypoint=null;this.transition=0;
    this.scene.background=null;
    this.stage.add(scenery(mode,trophies(this.book),this.book.seeds>=30));
    this.tags.forEach(tag=>tag.hidden=mode!==0);
    this.pos.set(mode===3?.94:0,0,[1.3,4,2.2,2][mode]);this.vel.setScalar(0);this.dir.setScalar(0);
    this.yaw=mode===3?-2.25:mode?PI:0;this.ground=true;this.pound=false;this.peck=1;
    this.time=this.clock=this.score=this.combo=this.earned=this.fever=this.serial=this.air=this.boost=this.bounce=this.buffer=this.dance=this.stop=this.kick=this.trauma=0;
    this.lastHit=-10;this.hp=5;this.spawn=.65;this.nextNote=0;
    this.sound.fever(false);this.beatStart=this.sound.mode(mode)+4*this.sound.beat;
    this.limit=[0,55,45,37*this.sound.beat][mode];
    if(!mode){
      for(let i=0;i<3;i++)this.add('cabinet',(i-1)*3.6,0,-2.7,1,i);
      this.add('bell',-4.1,.8,1.35,1.32);
      this.add('gift',4,.72,1.4,1.32);
      this.add('cushion',-2.1,.24,3.35,1.45);
    }else if(mode===1){
      for(const [x,z,r,y] of islands)this.add('island',x,y,z,r).obj.scale.y=1;
      for(let i=0;i<4;i++)this.add('ring',[-1,0,.5,0][i],2.05,1.4-i*5,1.21);
      for(let i=1;i<4;i++)this.add('balloon',islands[i][0],islands[i][3]+1.38,islands[i][1],1.25);
      this.add('fruit',1,2.35,-16,2);
    }else if(mode===2){
      this.add('basket',0,.59,0,1.34);
      for(let i=0;i<16;i++)this.hide(this.add('enemy',0,0,0,1,i%3));
    }else{
      const zone=this.add('ring',0,.085,.82,.86);zone.obj.rotation.x=-PI/2;
      for(let i=0;i<7;i++)this.hide(this.add(i%3?'seed':'note',0,0,0,.93));
    }
    this.focus.set(0,.7,mode===1?2:0);
    this.publish();this.display();
  }
  publish(){
    this.screen({mode:this.mode,done:this.done,score:this.score,earned:this.earned,lost:this.hp<=0});
  }
  persist(){this.warning=!saveBook(this.book);}
  finish(){
    if(this.done)return;
    this.done=true;this.sound.fever(false);this.sound.play(this.hp?'joy':'hurt');
    this.persist();this.publish();
  }
  clear(){
    const c=this.input.getState();c.keys.clear();c.hold=false;c.x=c.z=0;this.buffer=0;
  }
  pause(value:boolean){
    this.clear();this.paused=value;
    if(value)this.sound.pause();else this.sound.resume();
  }
  hide(b:Body){b.obj.visible=b.active=false;b.knocked=false;}
  jump(){
    if(this.done||this.paused||this.transition)return;
    if(this.mode===3){this.attack();return;}
    this.buffer=.15;this.waypoint=null;
  }
  visit(index:number){
    if(!this.mode&&!this.transition&&!this.paused)this.waypoint=this.bodies[index];
  }
  click(x:number,y:number){
    if(!this.mode&&!this.transition){
      this.ray.setFromCamera(new T.Vector2(x,y),this.camera);
      const b=this.bodies.find(v=>v.active&&!v.knocked&&this.ray.intersectObject(v.obj,true).length);
      if(b){this.waypoint=b;return;}
    }
    this.attack();
  }
  attack(){
    if(this.done||this.paused||this.transition||this.peck<.195||this.pound)return;
    this.waypoint=null;
    this.actor.impulse('peck');this.peck=0;
    if(this.mode===3){this.rhythmHit();return;}
    const c=this.input.getState();
    if(!this.ground&&(c.keys.has('KeyS')||c.keys.has('ArrowDown')||c.z>.55||c.hold||c.keys.has('Space'))){
      this.pound=true;this.vel.set(0,-19,0);this.sound.play('dash');return;
    }
    let best=3.65;
    for(const b of this.bodies){
      if(!b.active||b.knocked||!['enemy','bell','gift','fruit','balloon','cabinet'].includes(b.kind))continue;
      const p=b.obj.position,d=hypot(p.x-this.pos.x,p.z-this.pos.z);
      if(d<best&&Math.abs(this.pos.y+.8-p.y)<2.4){
        best=d;this.yaw=Math.atan2(p.x-this.pos.x,p.z-this.pos.z);
      }
    }
    this.dir.set(sin(this.yaw),0,cos(this.yaw));this.kick=3.8;
    this.sound.play('dash');
  }
  impact(b:Body|null,text:string,power=1){
    const p=b?b.obj.position:this.pos;
    this.stop=.045+.02*power;this.trauma=Math.min(1,.56*power+.15);this.kick=power*4;
    if(b){
      b.flash=.06;
      for(const m of b.materials){m.emissive.setHex(0xfff4da);m.emissiveIntensity=2.5;}
    }
    this.fx.burst(p.x,p.y+.45,p.z,power,text);
    this.actor.impulse('hit');
    this.sound.play(b?.kind==='bell'?'bell':b?.kind==='seed'||b?.kind==='note'?'seed':'hit',this.combo,power);
    navigator.vibrate?.(Math.round(power*13));
  }
  reward(b:Body,points:number,label:string,power=1){
    this.combo=this.time-this.lastHit<2.2?this.combo+1:1;this.lastHit=this.time;
    if(this.mode===2&&this.combo%5===0){this.fever=6;this.sound.fever(true);label='FEVER!';}
    this.score+=points*(this.fever?2:1);
    const gain=points>=400?5:1;
    this.book.seeds+=gain;this.earned+=gain;
    if(this.mode)this.book.best[this.mode]=Math.max(this.score,this.book.best[this.mode]);
    this.persist();
    this.impact(b,this.combo%5===0&&this.mode!==3&&!this.fever?'COMBO x'+this.combo+'!':label,power);
    b.knocked=true;b.life=.38;b.vy=5;
    if(b.kind==='enemy'){
      const dx=b.obj.position.x-this.pos.x,dz=b.obj.position.z-this.pos.z;
      const d=hypot(dx,dz)||1;
      b.vx=dx/d*13;b.vz=dz/d*13;b.life=.75;b.vy=2;
    }
  }
  hit(b:Body){
    if(b.knocked||!b.active)return;
    const p=b.obj.position;
    if(b.kind==='cabinet'){
      this.destination=b.index+1;this.transition=.46;
      this.tags.forEach(tag=>tag.hidden=true);this.sound.play('joy');this.clear();
    }else if(b.kind==='bell'){
      this.impact(b,'딩동!');b.life=.85;b.knocked=true;
    }else if(b.kind==='gift'){
      this.impact(b,'파바박!',1.4);b.knocked=true;b.life=.34;b.vy=3;
      for(let i=0;i<6;i++){
        const seed=this.add('seed',p.x,.9,p.z,.72);
        seed.vx=cos(i*PI/3)*2.8;seed.vz=sin(i*PI/3)*2.8;seed.vy=4+i*.25;
      }
    }else if(b.kind==='enemy')this.reward(b,120,'파바박!',1.2);
    else if(b.kind==='fruit'||b.kind==='balloon')this.reward(b,b.kind==='fruit'?550:200,'팡!',1.4);
  }
  floor(){
    if(this.mode!==1)return 0;
    for(const [x,z,r,y] of islands)if(hypot(x-this.pos.x,z-this.pos.z)<r+.12)return y;
    return -7;
  }
  physics(dt:number){
    const {keys,x,z,hold}=this.input.getState(),v=this.vel,p=this.pos;
    let dx=x+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
    let dz=z+Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
    if(dx||dz)this.waypoint=null;
    if(this.waypoint){
      const b=this.waypoint;
      dx=b.obj.position.x-p.x;dz=b.obj.position.z-p.z;
      if(!b.active||b.knocked)this.waypoint=null;
      else if(hypot(dx,dz)<(b.kind==='cushion'||b.kind==='seed'?.59:1.55)){
        this.waypoint=null;this.yaw=Math.atan2(dx,dz);
        if(b.kind!=='cushion'&&b.kind!=='seed')this.attack();
        dx=dz=0;
      }
    }
    const length=Math.max(1,hypot(dx,dz));dx/=length;dz/=length;
    this.coyote=this.ground?.12:Math.max(0,this.coyote-dt);
    if(this.buffer>0&&!this.pound&&(this.coyote||this.air<3)){
      if(!this.coyote)this.air++;
      this.buffer=this.coyote=0;this.ground=false;
      v.y=6.65;this.actor.impulse('flap');this.sound.play('flap');
      if(this.air===3)this.sound.play('chirp');
      this.fx.trail(p.x,p.y,p.z,true);
    }
    this.buffer-=dt;
    const dash=this.peck>=.045&&this.peck<.105&&!this.pound;
    if(!this.pound){
      const rate=(dx||dz?21:29)*(this.ground?1:.85);
      v.x=damp(v.x,dx*5.8,rate,dt);v.z=damp(v.z,dz*5.8,rate,dt);
      if(this.peck>.145&&(dx||dz))this.yaw=Math.atan2(dx,dz);
      if(dash){v.x=this.dir.x*21;v.z=this.dir.z*21;this.fx.trail(p.x,p.y+.7,p.z,false);}
      if(this.boost>0){v.z=-9;this.boost-=dt;}
      v.y=Math.max((hold||keys.has('Space'))?-1.65:-16,v.y-dt*19);
    }
    const old=p.y;
    p.addScaledVector(v,dt);
    if(this.mode===2){
      const r=hypot(p.x,p.z);
      if(r>6){p.x*=6/r;p.z*=6/r;}
    }else{
      p.x=clamp(p.x,-5.55,5.55);p.z=clamp(p.z,this.mode===1?-18:-3.6,this.mode===1?6.5:4.45);
    }
    const floor=this.floor();
    if(p.y<-3.2){
      const checkpoint=islands.reduce((a,b)=>Math.abs(b[1]-p.z)<Math.abs(a[1]-p.z)?b:a);
      p.set(checkpoint[0],checkpoint[3],checkpoint[1]);v.setScalar(0);this.pound=false;this.ground=true;this.air=0;
      this.combo=0;this.sound.play('hurt');return;
    }
    const landed=p.y<=floor&&old>=floor-.22&&v.y<=0;
    const slam=this.pound&&landed;
    if(landed){
      if(!this.ground){
        this.actor.impulse('land');this.fx.trail(p.x,floor+.1,p.z,true);
        if(slam)this.impact(null,'쿵!',1.35);else this.sound.play('land');
      }
      p.y=floor;v.y=0;this.air=0;this.pound=false;
    }
    this.ground=landed;
    if(slam||dash)for(const b of this.bodies){
      const q=b.obj.position;
      if(Math.abs(q.y-p.y-.7)>2.15)continue;
      const a=q.x-p.x,c=q.z-p.z;
      if(hypot(a,c)<(slam?3.4:this.fever?2.6:1.54)&&(slam||a*this.dir.x+c*this.dir.z>-.65)){
        this.hit(b);if(this.transition)break;
      }
    }
    this.bounce-=dt;
    if(!this.mode&&landed&&this.bounce<=0&&hypot(p.x+2.1,p.z-3.35)<1.05){
      v.y=11;this.ground=false;this.bounce=1.45;this.actor.impulse('flap');this.sound.play('joy');this.fx.burst(p.x,.5,p.z,.8,'퐁!');
    }
  }
  rhythmHit(){
    const now=this.sound.now();
    const target=this.bodies.find(b=>b.active&&!b.knocked&&b.kind!=='ring'&&Math.abs(now-b.life)<.16);
    if(target){
      const perfect=Math.abs(now-target.life)<=.075;
      this.reward(target,perfect?180:100,perfect?'PERFECT!':'GREAT!',perfect?1.35:.85);
      this.dance=.36;
    }else{
      this.combo=0;this.sound.play('hurt');this.fx.burst(0,1,1,.5,'다시!');
    }
  }
  rhythm(){
    const now=this.sound.now(),beat=this.sound.beat;
    this.clock=now-this.beatStart;
    while(this.nextNote<36&&this.nextNote*beat-this.clock<=beat*4){
      const b=this.bodies.find(b=>!b.active);
      if(!b)break;
      b.active=b.obj.visible=true;b.life=this.beatStart+this.nextNote++*beat;
      b.obj.scale.setScalar(b.scale);
    }
    for(const b of this.bodies){
      if(!b.active||b.knocked)continue;
      const p=(b.life-now)/beat;
      if(b.kind==='ring'){
        const pulse=Math.exp(-7*((this.clock/beat%1+1)%1));
        b.obj.scale.setScalar(.86+.12*pulse);
        this.kick=Math.max(this.kick,pulse*1.75);continue;
      }
      if(b.life-now<-.16){
        this.hide(b);this.combo=0;this.sound.play('hurt');this.fx.burst(0,.5,1,.5,'MISS');
      }else{
        b.obj.position.set(0,.56+.21*Math.abs(sin(p*PI)),.82-p*2.45);
        b.obj.rotation.x=-p*PI;
      }
    }
  }
  enemies(dt:number){
    if(this.fever>0&&(this.fever-=dt)<=0){this.fever=0;this.sound.fever(false);}
    if((this.spawn-=dt)>0)return;
    const b=this.bodies.find(o=>!o.active);
    if(!b)return;
    const angle=this.serial++*2.4;
    b.obj.position.set(5.7*sin(angle),.55,5.7*cos(angle));
    b.obj.rotation.set(0,angle+PI,0);b.obj.scale.setScalar(b.scale);
    b.active=b.obj.visible=true;
    this.spawn=Math.max(.48,1.28-this.clock*.021);
  }
  objects(dt:number){
    const p=this.pos;
    for(const b of this.bodies){
      if(!b.active)continue;
      const q=b.obj.position,d=hypot(q.x-p.x,q.z-p.z);
      if(b.knocked){
        b.life-=dt;
        if(b.kind==='bell'){
          b.obj.rotation.z=sin(b.life*24)*b.life*.65;
          if(b.life<=0){b.knocked=false;b.obj.rotation.z=0;}
          continue;
        }
        if(b.life<=0){this.hide(b);continue;}
        q.x+=b.vx*dt;q.y+=b.vy*dt;q.z+=b.vz*dt;
        b.vy-=dt*13;b.obj.rotation.z+=dt*8;
        b.obj.scale.setScalar(b.scale*Math.min(1,b.life*4));
        if(b.kind==='enemy'){
          q.y=Math.max(.46,q.y);
          for(const other of this.bodies){
            if(other.kind==='enemy'&&other.active&&!other.knocked&&q.distanceToSquared(other.obj.position)<1.16){
              this.reward(other,180,'연쇄!',1.15);
              other.vx=b.vx;other.vz=b.vz;
            }
          }
        }
      }else if(b.kind==='enemy'){
        const r=hypot(q.x,q.z);
        if(r<1.04){
          this.hide(b);this.hp--;this.combo=0;this.sound.play('hurt');this.impact(this.bodies[0],'앗!',1.1);
          if(!this.hp){this.finish();return;}
        }else{
          const k=1-dt*(.91+this.clock*.014)/r;
          q.x*=k;q.z*=k;q.y=.52+.38*Math.abs(sin(this.time*5+r));
          b.obj.rotation.z=sin(this.time*7+r)*.14;
        }
      }else if(this.mode===1){
        if(b.kind==='ring'){
          b.obj.rotation.z=this.time;
          if(d<1.15&&Math.abs(q.y-p.y-.8)<1.22){
            this.reward(b,150,'부스트!',.85);this.boost=.26;this.air=0;this.vel.y=3;
          }
        }else if(b.kind!=='island')b.obj.rotation.z=.14*sin(this.time*3);
      }else if(b.kind==='seed'&&!this.mode){
        b.obj.rotation.y+=dt*4;
        if(q.y>.34||b.vy>0){
          q.x+=b.vx*dt;q.z+=b.vz*dt;q.y=Math.max(.34,q.y+b.vy*dt);b.vy-=dt*14;
          q.x=clamp(q.x,-5.4,5.4);
        }
        if(d<1.15&&Math.abs(p.y+.5-q.y)<1.3)this.reward(b,0,'+1',.7);
      }else if(b.kind==='cabinet'){
        b.obj.scale.y=1+.018*sin(this.time*3+b.index);
        if(d<1.27&&p.y<2.25&&!this.transition){
          const r=d||1;
          p.x=q.x+(p.x-q.x)/r*1.27;p.z=q.z+(d?p.z-q.z:1)/r*1.27;
        }
      }
    }
  }
  display(){
    const write=(el:HTMLElement,s:string)=>{if(el.textContent!==s)el.textContent=s;};
    write(this.hud,String(this.book.seeds));
    const b=this.bodies.find(o=>o.kind==='cabinet'&&hypot(o.obj.position.x-this.pos.x,o.obj.position.z-this.pos.z)<2);
    const hints=['게임기를 톡 누르거나 다가가서 쪼아요','링을 지나 풍선과 황금 열매를 쪼아요','바구니를 지켜요 · 5콤보마다 피버!','씨앗이 원에 닿을 때 쪼아요'];
    write(this.hint,this.warning?'저장 공간을 확인해 주세요':b?games[b.index+1]+' · 쪼기':this.fever?'피버! 점수 두 배':this.combo>1&&this.time-this.lastHit<1.7&&this.mode?this.combo+' COMBO':hints[this.mode]);
    write(this.stat,this.mode?(this.mode===2?'체력 '+this.hp+'  ·  ':'')+this.score+'점':'');
    write(this.timer,this.mode?(this.clock<0?'준비':Math.max(0,Math.ceil(this.limit-this.clock))+'초'):'');
  }
  shopping=false;turntable=-.24;detail=false;
  celebrate(){this.sound.play('joy');this.fx.burst(this.pos.x,1.6,this.pos.z,1,'코디 완료!');}
  frame(delta:number){
    if(this.shopping){
      this.actor.root.position.set(0,0,0);
      this.actor.update(delta,0,0,0,this.turntable,0);
      this.shadow.position.set(0,.012,0);this.shadow.scale.set(.51,.33,1);this.shadow.material.opacity=.17;
      this.camera.position.set(0,this.detail?1.66:1.42,this.detail?1.7:3.64);
      this.camera.lookAt(0,this.detail?1.47:1.15,0);
      this.camera.fov=44;this.camera.updateProjectionMatrix();
      return;
    }
    if(this.done||this.paused)return;
    const real=Math.min(delta,.05);
    this.fx.update(real);
    for(const b of this.bodies)if(b.flash>0&&(b.flash-=real)<=0){
      for(const m of b.materials){m.emissive.setHex(0);m.emissiveIntensity=1;}
    }
    const dt=this.stop>0?real*.02:real;
    this.stop-=real;this.time+=dt;
    if(this.transition>0){
      this.transition-=real;
      if(this.transition<=0){this.start(this.destination);return;}
    }else{
      if(this.mode)this.clock=this.sound.now()-this.beatStart+4*this.sound.beat-.2;
      if(this.mode===3)this.rhythm();
      if(this.mode===2)this.enemies(dt);
      const steps=Math.max(1,Math.ceil(dt*100));
      for(let i=0;i<steps&&!this.transition&&!this.done;i++){
        this.peck+=dt/steps;
        if(this.mode!==3)this.physics(dt/steps);
        this.objects(dt/steps);
      }
      if(this.mode&&(this.clock>=this.limit||this.mode===1&&!this.bodies.some(b=>b.kind==='fruit'&&b.active)))this.finish();
    }
    this.dance=Math.max(0,this.dance-dt);
    const p=this.pos,v=this.vel;
    this.actor.root.position.copy(p);
    if(!this.mode)this.actor.root.position.y+=.065;
    this.actor.update(dt,v.x,v.y,v.z,this.yaw,Math.min(1,this.dance*4));
    const floor=Math.max(-.85,this.floor()),h=clamp(p.y-floor,0,5);
    this.shadow.position.set(p.x,floor+.098,p.z);
    this.shadow.material.opacity=.29-h*.04;this.shadow.scale.set(.6-h*.055,.47-h*.04,1);
    const cam=this.camera;
    const cab=this.transition?this.bodies[this.destination-1].obj.position:null;
    const sky=this.mode===1;
    const targetX=cab?cab.x:sky?p.x*.68:0;
    const targetZ=cab?cab.z:sky?p.z-1.7:this.mode===3?-.5:0;
    this.focus.x=damp(this.focus.x,targetX,cab?8:7,real);
    this.focus.y=damp(this.focus.y,sky?1.4+Math.max(0,p.y)*.43:.65,7,real);
    this.focus.z=damp(this.focus.z,targetZ,cab?8:7,real);
    this.trauma=Math.max(0,this.trauma-real*3.8);this.kick*=Math.exp(-real*12);
    const shake=this.trauma**2,t=performance.now()*.001;
    const angle=[.62,.53,.94,.68][this.mode];
    const width=[13.5,10.8,14,8.8][this.mode];
    const distance=Math.max(12,width/Math.min(1.1,cam.aspect))*(cab?.54+this.transition:1);
    cam.position.set(this.focus.x+.15*shake*sin(t*81),this.focus.y+sin(angle)*distance+.1*shake*sin(t*73),this.focus.z+cos(angle)*distance);
    cam.lookAt(this.focus);cam.rotateZ(.028*shake*sin(t*57));
    cam.fov=53.13+this.kick;cam.updateProjectionMatrix();
    if(!this.mode&&!cab){
      cam.updateMatrixWorld();
      this.tags.forEach((tag,i)=>{
        const ndc=this.tagPosition.copy(this.bodies[i].obj.position);
        ndc.y=3.45;ndc.project(cam);
        const left=(50+50*ndc.x).toFixed(2)+'%',top=(50-50*ndc.y).toFixed(2)+'%';
        if(tag.style.left!==left)tag.style.left=left;
        if(tag.style.top!==top)tag.style.top=top;
      });
    }
    this.display();
  }
  dispose(){
    this.clear();this.actor.dispose();release(this.root);
    for(const child of [...this.scene.children])release(child);
  }
}
