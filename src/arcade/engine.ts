import {Comet} from './comet';
import {Sports} from './sports';
import {Puzzles} from './puzzles';
import {makePepper} from '../three/pepper';
import type {Pet,Outfit} from './closet';
import {Arena} from './arena';
import {Course} from './course';
import {songs} from './songs';
import {Highway,laneX,line} from './rhythm';
import {verdicts} from './judge';
import {approach,bufferTime,moveSpeed,strikeRadius} from './motion';
import type {Hooks,Strike} from './combat';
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
export type Screen={mode:number;done:boolean;score:number;earned:number;lost:boolean;select?:boolean};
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
  enterDash?:()=>void;
  waypoint:Body|null=null;
  mode=0;done=false;paused=false;time=0;clock=0;limit=0;
  combo=0;lastHit=-10;score=0;hp=5;earned=0;serial=0;
  trauma=0;stop=0;kick=0;buffer=0;coyote=0;air=0;ground=true;
  pound=false;peck=1;yaw=0;bounce=0;dance=0;
  transition=0;destination=0;warning=false;beatStart=0;
  extra?:Sports|Puzzles;comet?:Comet;
  course?:Course;arena?:Arena;highway?:Highway;
  selecting=false;song=0;speed=1.4;offset=0;
  pressed=[false,false,false,false];
  private spin=0;private feedback=0;private elapsed=0;private courseTick=0;
  private lock=0;private cooldown=0;private guard=0;private wind=0;
  private queue={peck:0,dash:0};
  private swing:Strike['kind']='peck';
  private confirmed=false;
  private strike:Strike={id:0,p:this.pos,dir:this.dir,kind:'peck',radius:0};
  private status:HTMLElement;private timing:HTMLElement;private gauge:HTMLElement;
  private hooks:Hooks={
    hit:(p,label,points)=>{
      if(points>0&&this.course)this.confirm();
      this.combo=this.time-this.lastHit<2?this.combo+1:1;this.lastHit=this.time;
      this.score+=points;if(points>0){this.earned++;this.book.seeds++;}
      this.fx.burst(p.x,p.y+.5,p.z,1,label);
      this.stop=.056;this.trauma=.65;this.actor.impulse('hit');this.sound.play('hit',this.combo);
      navigator.vibrate?.(12);
    },
    refresh:()=>{this.air=0;this.cooldown=0;},
    block:()=>{
      this.lock=.21;this.cooldown=.45;this.peck=1;this.guard=0;
      this.vel.copy(this.dir).multiplyScalar(-5);this.sound.play('hurt');this.trauma=.56;
    },
    hurt:(p,label)=>{
      if(this.course){this.elapsed+=2;this.buffer=this.queue.peck=this.queue.dash=0;this.ground=true;this.cooldown=this.lock=0;this.air=0;this.pound=false;this.peck=1;}
      this.combo=0;this.sound.play('hurt');this.trauma=.85;this.actor.impulse('hit');
      this.fx.burst(p.x,p.y+.5,p.z,.86,label);
    },
    parry:p=>{
      this.confirm();this.guard=0;this.wind=.39;this.stop=.09;this.trauma=1;this.kick=5;
      this.score+=250;this.sound.play('parry');this.fx.burst(p.x,p.y+.6,p.z,1.5,'PARRY!');
      navigator.vibrate?.(24);
    },
    finish:won=>this.finish(won)
  };
  hud:HTMLElement;hint:HTMLElement;stat:HTMLElement;timer:HTMLElement;
  constructor(private scene:T.Scene,private camera:T.PerspectiveCamera,model:T.Group,clips:T.AnimationClip[],
    private input:Controls,private sound:SoundEngine,private book:RecordBook,el:HTMLElement,private screen:(s:Screen)=>void){
    this.status=el.querySelector('.ac-grade')!;
    this.timing=el.querySelector('.ac-timing')!;
    this.gauge=el.querySelector('.ac-gauge i')!;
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
  start(mode:number,playSong=false){
    this.clear();this.selecting=mode===3&&!playSong;
    this.extra=undefined;this.comet=undefined;this.course=undefined;this.arena=undefined;this.highway=undefined;
    this.status.textContent=this.timing.textContent='';
    this.gauge.style.width='100%';
    release(this.stage);this.stage=new T.Group();this.root.add(this.stage);
    this.bodies=[];this.mode=mode;this.done=false;this.waypoint=null;this.transition=0;
    this.scene.background=null;
    if(mode!==1&&mode<=3)this.stage.add(scenery(mode,trophies(this.book),this.book.seeds>=30));
    this.tags.forEach(tag=>tag.hidden=mode!==0);
    this.pos.set(mode===3?4.46:mode===9?-2.65:0,0,mode===9?3.18:[1.3,4,2.2,-.55][mode]??2.2);this.vel.setScalar(0);this.dir.setScalar(0);
    this.yaw=mode===3?-.45:mode?PI:0;this.ground=true;this.pound=false;this.peck=1;
    this.time=this.clock=this.score=this.combo=this.earned=this.serial=this.air=this.bounce=this.dance=this.stop=this.kick=this.trauma=0;
    this.lock=this.guard=this.cooldown=this.elapsed=this.spin=this.wind=0;
    this.lastHit=-10;this.hp=5;
    this.sound.fever(false);
    this.limit=0;
    if(!mode){
      this.add('cabinet',0,0,-2.7,1,3);
      this.add('bell',-4.1,.8,1.35,1.32);
      this.add('gift',4,.72,1.4,1.32);
      this.add('cushion',-2.1,.24,3.35,1.45);
    }else if(mode===1){
      this.course=new Course(this.stage,this.hooks);this.limit=this.course.limit;
    }else if(mode===2){
      this.arena=new Arena(this.stage,this.hooks);
    }else if(mode===10){
      this.comet=new Comet(this.stage,this.hooks);
    }else if(mode>=4){
      this.extra=mode<=6?new Sports(mode,this.stage,this.hooks):new Puzzles(mode,this.stage,this.hooks);
    }else if(playSong){
      this.highway=new Highway(this.stage,songs[this.song].notes,(lane,g,d)=>this.judgement(lane,g,d));
      this.limit=songs[this.song].duration;
    }
    this.courseTick=performance.now();
    this.beatStart=this.sound.mode(this.selecting?0:mode,this.song);
    this.focus.set(0,.7,mode===1?2:0);
    this.publish();this.display();
  }
  publish(){
    this.screen({mode:this.mode,done:this.done,score:this.score,earned:this.earned,lost:this.hp<=0,select:this.selecting});
  }
  persist(){this.warning=!saveBook(this.book);}
  finish(won:boolean){
    if(this.done)return;
    this.done=true;this.clear();this.sound.stopSong();
    if(!won)this.hp=0;
    if(won&&this.course)this.score+=Math.round(Math.max(0,this.limit-this.clock)*50);
    if(won&&this.highway)this.book.songs[this.song]=Math.max(this.score,this.book.songs[this.song]);
    if(won)this.book.best[this.mode]=Math.max(this.score,this.book.best[this.mode]);
    this.sound.play(won?'joy':'hurt');this.persist();this.publish();
  }
  clear(){
    const c=this.input.getState();c.keys.clear();c.hold=false;c.x=c.z=0;
    this.buffer=this.queue.peck=this.queue.dash=0;this.pressed.fill(false);
  }
  pause(value:boolean){
    if(!this.highway)this.clear();
    this.paused=value;
    if(!value)this.courseTick=performance.now();
    if(value){this.persist();this.sound.pause();}else this.sound.resume();
  }
  hide(b:Body){b.obj.visible=b.active=false;b.knocked=false;}
  audioReady(){return this.sound.available();}
  private songTime(){return this.sound.now()-this.beatStart-this.offset/1000;}
  lane(i:number,down:boolean){
    if(this.done||!this.highway||this.pressed[i]===down)return;
    if(this.paused){this.pressed[i]=false;return;}
    this.pressed[i]=down;
    this.highway.judge.input(i,down,this.songTime());
  }
  judgement(i:number,g:number,d:number){
    const j=this.highway!.judge;
    this.combo=j.combo;
    this.status.textContent=verdicts[g];
    this.timing.textContent=Math.abs(d)>=15||g>0?(d<0?'FAST ':'LATE +')+Math.round(d)+'ms':'';
    this.timing.dataset.side=d<0?'early':'late';
    this.feedback=this.sound.now()+.41;
    this.gauge.style.width=j.life+'%';
    if(g===3){this.trauma=.48;this.actor.impulse('hit');this.sound.play('hurt');this.spin=0;this.stop=.065;}
    else{
      this.score+=[180,115,40][g];this.dance=.24;
      if(!g){this.spin=.23;this.actor.impulse('flap');}else this.actor.impulse('peck');
      this.fx.burst(laneX(i),.55,line,g===0?.65:.45,'');
      if(g<2&&j.combo%4===0){this.earned++;this.book.seeds++;}
    }
    if(!j.life)this.finish(false);
  }
  jump(){
    if(this.done||this.paused||this.transition||this.mode===3||this.comet||this.mode===6)return;
    this.buffer=bufferTime;this.waypoint=null;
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
  attack(kind:'dash'|'peck'='peck'){
    if(this.done||this.paused||this.transition||this.mode===3)return;
    this.waypoint=null;
    if(this.comet&&kind==='peck'){
      if(this.comet.fan(this.pos)){this.actor.impulse('peck');this.sound.play('dash');}
      return;
    }
    this.queue[kind]=bufferTime;
  }
  private confirm(){
    if(this.peck<.195)this.confirmed=true;
    this.cooldown=0;
    if(!this.ground&&this.swing==='dash')this.air=0;
  }
  private begin(kind:'peck'|'dash',dx:number,dz:number){
    this.queue[kind]=0;this.swing=kind;this.peck=0;this.confirmed=false;
    this.strike.id=++this.serial;this.guard=.11;
    this.actor.impulse('peck');
    const c=this.input.getState();
    if(kind==='peck'&&!this.ground&&(c.hold||c.keys.has('Space'))){
      this.guard=0;this.pound=true;this.vel.set(0,-19,0);this.sound.play('dash');return;
    }
    if(dx||dz)this.yaw=Math.atan2(dx,dz);
    this.dir.set(sin(this.yaw),0,cos(this.yaw));
    (this.course??this.arena??this.extra)?.aim(this.pos,this.dir);
    this.yaw=Math.atan2(this.dir.x,this.dir.z);
    if(kind==='dash'){if(this.comet)this.comet.evade=.24;this.kick=4;this.sound.play('dash');}
    else this.sound.play('flap');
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
    this.sound.play(b?.kind==='bell'?'bell':b?.kind==='seed'?'seed':'hit',this.combo,power);
    navigator.vibrate?.(Math.round(power*13));
  }
  collect(b:Body){
    this.earned++;this.book.seeds++;this.persist();this.impact(b,'+1',.7);
    b.knocked=true;b.life=.38;b.vy=5;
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
    }
  }
  floor(){return this.course?.floor(this.pos)??0;}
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
    const dashing=this.swing==='dash'&&this.peck<.105;
    this.cooldown-=dt;this.lock-=dt;this.peck+=dt;
    if(dashing&&this.peck>=.105){
      v.x=v.z=0;
      if(this.mode&&(!this.confirmed||this.mode>=4)){this.lock=this.mode<=2?.105:0;this.cooldown=.45;}
    }
    const free=this.lock<=0&&!this.pound;
    if(free&&this.buffer>0&&this.peck>=.105&&(this.coyote||this.air<3)){
      if(!this.coyote)this.air++;
      this.buffer=this.coyote=0;this.ground=false;this.peck=1;
      v.y=6.65;this.actor.impulse('flap');this.sound.play('flap');this.fx.trail(p.x,p.y,p.z,true);
    }
    if(free){
      if(this.cooldown<=0&&this.queue.dash>0&&this.peck>=.105)this.begin('dash',dx,dz);
      else if((this.mode>=4||this.cooldown<=0)&&this.queue.peck>0&&this.peck>=.195)this.begin('peck',dx,dz);
    }
    this.buffer-=dt;this.queue.peck-=dt;this.queue.dash-=dt;
    const dash=this.swing==='dash'&&this.peck<.105&&!this.pound;
    if(!this.pound){
      if(dash){
        v.copy(this.dir).multiplyScalar(3/.105);this.fx.trail(p.x,p.y+.6,p.z,false);
      }else{
        if(this.lock>0){dx=dz=0;}
        if(v.x*dx+v.z*dz<-.1)this.fx.trail(p.x,p.y,p.z,true);
        v.x=approach(v.x,dx*moveSpeed,dt);v.z=approach(v.z,dz*moveSpeed,dt);
        if(this.peck>=.105&&(dx||dz))this.yaw=Math.atan2(dx,dz);
        v.y=Math.max((hold||keys.has('Space'))?-1.65:-16,v.y-dt*19);
      }
    }
    const old=p.y;p.addScaledVector(v,dt);
    if(this.arena){
      const r=hypot(p.x,p.z);
      if(r>6){p.x*=6/r;p.z*=6/r;}
    }else{
      p.x=clamp(p.x,-5.55,5.55);
      if(!this.course)p.z=clamp(p.z,-3.6,4.45);
    }
    const floor=this.floor();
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
    if(slam||dash||(!this.pound&&this.peck>=.045&&this.peck<.105)){
      const s=this.strike;
      s.kind=slam?'slam':this.swing;s.radius=slam?3.25:strikeRadius(dash);
      if((this.course??this.arena??this.extra)?.strike(s)){
        this.confirm();
        if(this.mode>=4&&this.mode<=6){
          this.sound.play('hit',1,.65);this.actor.impulse('hit');
          this.kick=1.8;navigator.vibrate?.(8);
        }
      }
      if(!this.mode)for(const b of this.bodies){
        const q=b.obj.position,a=q.x-p.x,c=q.z-p.z;
        if(Math.abs(q.y-p.y-.7)<2.15&&hypot(a,c)<(slam?3.25:1.72)&&(slam||a*this.dir.x+c*this.dir.z>-.65)){
          this.hit(b);if(this.transition)break;
        }
      }
    }
    this.extra?.step(dt,p,v);
    this.comet?.step(dt,p);
    this.arena?.step(dt,p,this.guard);this.guard=Math.max(0,this.guard-dt);
    this.course?.step(dt,p,v,this.pound);

    this.bounce-=dt;
    if(!this.mode&&landed&&this.bounce<=0&&hypot(p.x+2.1,p.z-3.35)<1.05){
      v.y=11;this.ground=false;this.bounce=1.45;this.actor.impulse('flap');this.sound.play('joy');this.fx.burst(p.x,.5,p.z,.8,'퐁!');
    }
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
      }else if(b.kind==='seed'&&!this.mode){
        b.obj.rotation.y+=dt*4;
        if(q.y>.34||b.vy>0){
          q.x+=b.vx*dt;q.z+=b.vz*dt;q.y=Math.max(.34,q.y+b.vy*dt);b.vy-=dt*14;
          q.x=clamp(q.x,-5.4,5.4);
        }
        if(d<1.15&&Math.abs(p.y+.5-q.y)<1.3)this.collect(b);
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
    const dash=this.hint.parentElement?.querySelector<HTMLElement>('.ac-dash');
    if(dash){
      write(dash,this.cooldown>0?(Math.ceil(this.cooldown*10)/10).toFixed(1)+'초':'대시');
      dash.toggleAttribute('data-cooling',this.cooldown>0);
    }
    const b=this.bodies.find(o=>o.kind==='cabinet'&&hypot(o.obj.position.x-this.pos.x,o.obj.position.z-this.pos.z)<2);
    const hint=this.extra?.hud??this.comet?.hud??this.course?.hud??this.arena?.hud??(this.mode===3?this.combo+' COMBO':b?games[b.index===3?11:b.index+1]+' · 쪼기':'게임기를 톡 누르거나 다가가서 쪼아요');
    write(this.hint,this.warning?'저장 공간을 확인해 주세요':hint);
    write(this.stat,this.mode?(this.mode===2?'체력 '+this.arena?.hp+'  ·  ':'')+this.score+'점':'');
    if(this.comet){
      const fan=this.hint.parentElement?.querySelector<HTMLElement>('.ac-hit');
      if(fan)write(fan,this.comet.burst>0?this.comet.burst.toFixed(1)+'초':'확산탄');
    }
    write(this.timer,this.mode>=4?'':this.mode===2?Math.floor(this.clock)+'초':this.mode?(this.clock<0?'준비':Math.max(0,Math.ceil(this.limit-this.clock))+'초'):'');
    if(this.mode===3&&this.sound.now()>this.feedback)this.status.textContent=this.timing.textContent='';
  }
  private pups=new Map<Pet,ReturnType<typeof makePepper>>();
  private preview?:ReturnType<typeof makePepper>;
  showOutfit(pet:Pet,look:Outfit){
    if(this.preview)this.preview.root.visible=false;
    this.actor.root.visible=pet==='bird';
    this.preview=undefined;
    if(pet==='bird'){
      this.actor.wardrobe.dress(look);
      return;
    }
    let pup=this.pups.get(pet);
    if(!pup){
      pup=makePepper(pet==='big');
      pup.root.scale.setScalar(.018);
      this.root.add(pup.root);
      this.pups.set(pet,pup);
    }
    this.preview=pup;
    pup.root.visible=true;
    pup.wardrobe.dress(look);
  }
  leaveShop(look:Outfit){
    this.showOutfit('bird',look);
    for(const pup of this.pups.values())release(pup.root);
    this.pups.clear();
    this.shopping=this.detail=false;
    this.stage.visible=true;
    this.tags.forEach(t=>t.hidden=false);
  }
  shopping=false;turntable=-.24;detail=false;
  celebrate(){this.sound.play('joy');this.fx.burst(this.pos.x,1.6,this.pos.z,1,'코디 완료!');}
  frame(delta:number){
    if(this.shopping){
      this.actor.root.position.set(0,0,0);
      if(this.preview){
        const pup=this.preview;
        pup.root.rotation.y=this.turntable;
        pup.animate(performance.now()/1000,0,false);
        pup.root.position.set(0,0,0);
        if(this.detail){
          const face=pup.mouth.getWorldPosition(this.tagPosition);
          pup.root.position.set(-face.x,1.3-face.y,-face.z);
        }
      }else this.actor.update(delta,0,0,0,this.turntable,0);
      this.shadow.position.set(0,.012,0);this.shadow.scale.set(.51,.33,1);this.shadow.material.opacity=.17;
      this.camera.position.set(0,this.detail?1.66:1.42,this.detail?(this.preview?2.12:1.7):3.64);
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
    const unaffected=this.mode>=4;
    const dt=unaffected?real:this.stop>0?real*.02:this.wind>0?real*.36:real;
    this.stop-=real;this.wind-=real;this.time+=dt;
    if(this.transition>0){
      this.transition-=real;
      if(this.transition<=0){
        this.transition=0;
        if(this.destination===4&&this.enterDash)this.enterDash();
        else this.start(this.destination);
        return;
      }
    }else if(this.highway){
      if(!this.audioReady()){this.finish(false);return;}
      this.clock=this.songTime();
      this.highway.render(this.clock,this.speed,this.pressed);
      if(this.clock>=this.limit+.15)this.finish(true);
    }else if(!this.selecting){
      // The time trial counts real play time even when physics has to clamp a slow frame.
      const now=performance.now();
      this.elapsed+=this.course?(now-this.courseTick)/1000:real;
      this.courseTick=now;this.clock=this.elapsed;
      if(this.course&&this.clock>=this.limit){this.finish(false);return;}
      const steps=Math.max(1,Math.ceil(dt*200));
      for(let i=0;i<steps&&!this.transition&&!this.done;i++){
        this.physics(dt/steps);
        if(!this.mode)this.objects(dt/steps);
      }
      if(this.course&&this.elapsed>=this.limit)this.finish(false);
    }
    this.dance=Math.max(0,this.dance-dt);
    const p=this.pos,v=this.vel;
    this.actor.root.position.copy(p);
    if(!this.mode)this.actor.root.position.y+=.065;
    this.spin=Math.max(0,this.spin-real);
    if(this.spin)this.actor.root.position.y+=.8*sin(PI*this.spin/.23);
    this.actor.update(unaffected&&this.stop>0?dt*.1:dt,v.x,v.y,v.z,(this.comet?PI:this.yaw)+2*PI*this.spin/.23,Math.min(1,this.dance*4));
    const floor=Math.max(-.85,this.floor()),h=clamp(p.y-floor,0,5);
    this.shadow.position.set(p.x,floor+.098,p.z);
    this.shadow.material.opacity=.29-h*.04;this.shadow.scale.set(.6-h*.055,.47-h*.04,1);
    const cam=this.camera;
    const cab=this.transition?this.bodies[0].obj.position:null;
    const sky=this.mode===1;
    const lead=this.swing==='dash'&&this.peck<.105?.8:0;
    const targetX=cab?cab.x:sky?p.x*.68+lead*this.dir.x:0;
    const targetZ=cab?cab.z:sky?p.z-2.7+lead*this.dir.z:this.mode===3?-1:0;
    this.focus.x=damp(this.focus.x,targetX,cab?8:7,real);
    this.focus.y=damp(this.focus.y,sky?1.4+Math.max(0,p.y)*.43:.65,7,real);
    this.focus.z=damp(this.focus.z,targetZ,cab?8:7,real);
    this.trauma=Math.max(0,this.trauma-real*3.8);this.kick*=Math.exp(-real*12);
    const shake=this.trauma**2,t=performance.now()*.001;
    const angle=[.62,.68,.94,.87][this.mode]??1.08;
    const width=[13.5,10.8,14,11.4][this.mode]??14;
    const distance=Math.max(12,width/Math.min(1.1,cam.aspect))*(cab?.54+this.transition:1);
    cam.position.set(this.focus.x+.15*shake*sin(t*81),this.focus.y+sin(angle)*distance+.1*shake*sin(t*73),this.focus.z+cos(angle)*distance);
    cam.lookAt(this.focus);cam.rotateZ(.028*shake*sin(t*57));
    const beatZoom=this.highway&&this.clock>0?.55*Math.pow(Math.max(0,cos(2*PI*this.clock*songs[this.song].bpm/60)),6):0;
    cam.fov=53.13+this.kick-beatZoom;cam.updateProjectionMatrix();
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
    this.persist();this.clear();this.actor.dispose();release(this.root);
    for(const child of [...this.scene.children])release(child);
  }
}
