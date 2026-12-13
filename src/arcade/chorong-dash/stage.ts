import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {ChorongActor} from '../ChorongActor';
import type {Note} from './types';
import {scenery} from './scenery';
import {colorOf,confetti,cyan,gold,mint,toy} from './toys';

const tau=Math.PI*2, target=-4.2, ys=[1.85,-1.15], white=0xffffff;
const {sin,cos,exp,max,min}=Math;
type Burst={time:number,lane:number,count:number,color:number};
type Flight={mesh:T.Mesh,time:number,lane:number,miss:boolean};

function ring(radius:number,width:number,color:number,arc=tau){
  return new T.Mesh(new T.TorusGeometry(radius,width,6,48,arc),new T.MeshBasicMaterial({color}));
}

function receiver(lane:number){
  const group=new T.Group();
  const disk=new T.Mesh(new T.CircleGeometry(.81,36),new T.MeshBasicMaterial({
    color:0x593987,transparent:true,opacity:.49,depthWrite:false
  }));
  disk.position.z=-.1;
  group.add(disk,ring(.84,.092,colorOf(lane)),ring(.84,.045,white),ring(.63,.019,white));
  for(let i=0;i<4;i++){
    const part=ring(.99,.045,i%2?white:colorOf(lane),1);
    part.rotation.z=i*tau/4;
    group.add(part);
  }
  group.position.set(target,ys[lane],-.9);
  return group;
}

function release(root:T.Object3D){
  const resources=new Set<{dispose():void}>();
  root.traverse(node=>{
    if(!(node instanceof T.Mesh))return;
    if(node instanceof T.SkinnedMesh)resources.add(node.skeleton);
    if(node instanceof T.InstancedMesh)resources.add(node);
    resources.add(node.geometry);
    for(const mat of [node.material].flat()){
      resources.add(mat);
      for(const tex of Object.values(mat))if(tex instanceof T.Texture)resources.add(tex);
    }
  });
  resources.forEach(r=>r.dispose());
}

export class DashStage {
  private renderer:T.WebGLRenderer;
  private scene=new T.Scene();
  private camera=new T.OrthographicCamera(-7.5,7.5,9,-9,.1,60);
  private scroll=scenery(this.scene);
  private actors:ChorongActor[]=[];
  private pivots=[new T.Group(),new T.Group()];
  private targets=[receiver(0),receiver(1)];
  private slash=[ring(1.13,.102,white,3.9),ring(1.13,.102,white,3.9)];
  private beats=new T.InstancedMesh(new T.CircleGeometry(.07,8),new T.MeshBasicMaterial({color:white}),80);
  private particles=(['star','heart','feather'] as const).map(shape=>new T.InstancedMesh(
    confetti(shape),new T.MeshBasicMaterial({side:T.DoubleSide}),220
  ));
  private dummy=new T.Object3D();
  private toyMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.46});
  private shapes=new Map<string,T.BufferGeometry>();
  private pool:T.Mesh[]=[];
  private tails:T.Mesh[]=[];
  private cores:ReturnType<typeof ring>[]=[];
  private damaged=-Infinity;
  private flights:Flight[]=[];
  private bursts:Burst[]=[];
  private last=-Infinity;
  private strike=[-Infinity,-Infinity];
  private motion=[0,0];
  private combo=0;
  private primary=1;
  private beams:T.Mesh[]=[];
  private carrier=new T.Group();
  private twinUntil=-Infinity;
  private stop=-Infinity;
  private freeze=0;
  private distance=0;
  private closed=false;
  readonly ready:Promise<void>;

  constructor(canvas:HTMLCanvasElement){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
    this.renderer.setPixelRatio(min(window.devicePixelRatio||1,2));
    this.camera.position.z=18;
    const ship=(color:number,x:number,y:number,z:number,w:number,h:number)=>{
      const part=new T.Mesh(new T.SphereGeometry(1,18,12),new T.MeshStandardMaterial({color}));
      part.scale.set(w,h,.45);part.position.set(x,y,z);this.carrier.add(part);
    };
    ship(0x864385,0,0,0,1,.45);ship(0xff679e,0,.22,.15,.8,.52);
    ship(0xffc643,0,.04,.4,1.1,.19);
    for(const side of [-1,1]){
      ship(0x552555,side*.25,.44,.56,.1,.15);
      ship(0x87ffeb,side*.65,.05,.79,.09,.085);
    }
    this.scene.add(this.carrier);
    const key=new T.DirectionalLight(0xfff6ed,1.85), rim=new T.DirectionalLight(0xffc3ee,1.7);
    key.position.set(-4,8,6);rim.position.set(4,6,-6);
    this.scene.add(key,rim,new T.HemisphereLight(0xfffbff,0xffdae6,1.8),
      ...this.pivots,...this.targets,...this.slash,this.beats,...this.particles);
    for(const mesh of [this.beats,...this.particles])mesh.frustumCulled=false;
    for(const [lane,y] of ys.entries()){
      const rail=new T.Mesh(new T.PlaneGeometry(23,1.52),new T.MeshBasicMaterial({
        color:lane?0x923c84:0x386fb4,transparent:true,opacity:.34,depthWrite:false
      }));
      rail.position.set(0,y,-3);
      rail.renderOrder=-2;
      this.scene.add(rail);
      for(const sign of [-1,1]){
        const edge=new T.Mesh(new T.PlaneGeometry(23,.045),new T.MeshBasicMaterial({color:white}));
        edge.position.set(0,y+sign*.76,-2.9);
        this.scene.add(edge);
      }
    }
    this.ready=new GLTFLoader().loadAsync('/parrot.glb').then(({scene,animations})=>{
      if(this.closed){release(scene);return;}
      const twin=clone(scene) as T.Group;
      for(const [i,model] of [scene,twin].entries()){
        const actor=new ChorongActor(model,animations);
        this.actors.push(actor);
        if(i){
          const holo=new T.MeshStandardMaterial({color:cyan,emissive:0x136aaa,transparent:true,opacity:.54});
          actor.root.traverse(node=>{if(node instanceof T.Mesh)node.material=holo;});
        }
        actor.root.position.y=-1.07;
        this.pivots[i].add(actor.root);
      }
    });
  }

  attack(lane:number,time:number){
    this.primary=lane;
    this.motion[lane]=this.combo++%3;
    this.strike[lane]=time;
    this.actors[0]?.impulse(this.motion[lane]===1?'flap':'peck');
  }

  private shape(n:Note){
    const key=n.kind+n.lane;
    if(!this.shapes.has(key))this.shapes.set(key,toy(n.kind,n.lane));
    return this.shapes.get(key)!;
  }

  hit(note:Note,kind:string,time:number,stopMs:number){
    if(note.kind==='pair'&&kind!=='MISS'){
      this.twinUntil=time+.28;
      this.primary=0;
      this.actors[1]?.impulse('peck');
      this.impact({...note,lane:note.lane===1?0:1},kind,time,stopMs);
    }
    this.impact(note,kind,time,stopMs);
  }

  private impact(note:Note,kind:string,time:number,stopMs:number){
    const {lane}=note, miss=kind==='MISS',tick=kind==='TICK'||kind==='MASH';
    const stop=time+stopMs/1000;
    if(stop>=this.stop){this.stop=stop;this.freeze=stopMs/1000;}
    if(miss){
      this.combo=0;
      this.damaged=time;
      this.actors[0]?.impulse('hit');
    }
    this.bursts.push({time,lane,count:tick?6:miss?9:26,
      color:miss?0xff304a:note.kind==='heal'?mint:kind==='PERFECT'?gold:colorOf(lane)});
    if(!tick&&kind!=='DODGE'){
      const mesh=new T.Mesh(this.shape(note),this.toyMaterial);
      this.scene.add(mesh);
      this.flights.push({mesh,time:stop,lane,miss});
    }
  }

  private enemies(notes:Note[],time:number,velocity:number,beat:number){
    let count=0, bars=0, pairs=0;
    this.carrier.visible=false;
    this.carrier.position.set(6.25,4.08+.13*sin(beat),-.75);
    const spawn=(note:Note)=>{
      let mesh=this.pool[count++];
      if(!mesh){
        mesh=new T.Mesh(this.shape(note),this.toyMaterial);
        this.pool.push(mesh);this.scene.add(mesh);
      }
      mesh.visible=true;
      mesh.geometry=this.shape(note);
      return mesh;
    };
    for(const note of notes){
      const {lane,kind}=note, delta=note.time-time;
      if(delta*velocity>14)break;
      const long=note.end!==undefined;
      const x=target+(long?max(0,delta):delta)*velocity;
      const y=ys[lane];
      if(x< -9)continue;
      if(long){
        const width=max(0,(note.end!-time)*velocity+target-x);
        let bar=this.tails[bars++];
        if(!bar){
          bar=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());
          this.tails.push(bar);
          const core=ring(.27,.075,white);
          core.add(new T.Mesh(new T.CircleGeometry(.24,16),bar.material));
          this.cores.push(core);
          this.scene.add(bar,core);
        }
        bar.visible=width>.01;
        const core=this.cores[bars-1];
        core.visible=bar.visible;
        core.position.set(x+width,y,-.5);
        bar.position.set(x+width/2,y,-.65);
        bar.scale.set(width,.28+.05*cos(beat),.08);
        (bar.material as T.MeshBasicMaterial).color.set(kind==='mash'?gold:0x956afa);
      }
      const mesh=spawn(note);
      if(kind==='pair'){
        let laser=this.beams[pairs++];
        if(!laser){
          laser=new T.Mesh(new T.BoxGeometry(.115,3,.05),new T.MeshBasicMaterial({color:0xfff489}));
          this.beams.push(laser);this.scene.add(laser);
        }
        laser.visible=true;laser.position.set(x,.35,-.42);laser.scale.x=1.2+.5*sin(beat*2);
        const opposite=lane===1?0:1;
        const copy=spawn({...note,lane:opposite});
        copy.position.set(x,ys[opposite],.1);
        copy.rotation.z=-.115*sin(beat);
        copy.scale.setScalar(1+.045*cos(beat));
      }
      const u=T.MathUtils.clamp(delta*velocity/10,0,1);
      if(kind==='curve'&&x<=7.6)this.carrier.visible=true;
      const arc=kind==='curve'?(this.carrier.position.y-y)*u*u+.62*sin(Math.PI*u):.08*sin(beat)*u;
      mesh.position.set(x,y+arc,.1);
      mesh.rotation.z=kind==='saw'?time*5:kind==='curve'?.3*cos(Math.PI*u)*u:.115*sin(beat);
      mesh.scale.setScalar(1+.045*cos(beat));
    }
    for(let i=pairs;i<this.beams.length;i++)this.beams[i].visible=false;
    for(let i=count;i<this.pool.length;i++)this.pool[i].visible=false;
    for(let i=bars;i<this.tails.length;i++)this.tails[i].visible=this.cores[i].visible=false;
  }

  private effects(time:number,fever:boolean){
    this.flights=this.flights.filter(({mesh,time:start,lane,miss})=>{
      const age=max(0,time-start);
      if(age>.47){mesh.removeFromParent();return false;}
      mesh.position.set(target+(miss?-9:14)*age,ys[lane]+(miss?-3:11)*age-15*age*age,1);
      mesh.rotation.z=age*(miss?8:-16);
      mesh.scale.setScalar((1-age/.47)*(1+.25*exp(-age*16)));
      return true;
    });
    for(const batch of this.particles)batch.count=0;
    const dummy=this.dummy, tint=new T.Color();
    const particle=(index:number,x:number,y:number,a:number,w:number,h:number,color:number)=>{
      const batch=this.particles[index];
      if(batch.count>=220)return;
      dummy.position.set(x,y,3);dummy.rotation.z=a;dummy.scale.set(w,h,1);
      dummy.updateMatrix();
      batch.setMatrixAt(batch.count,dummy.matrix);
      batch.setColorAt(batch.count++,tint.set(color));
    };
    this.bursts=this.bursts.filter(b=>{
      const t=max(0,time-b.time)/.55;
      if(t>=1)return false;
      for(let i=0;i<b.count;i++){
        const a=i*2.4+b.time,r=(1-(1-t)**3)*(1+i%7*.32);
        const s=(.12+i%4*.045)*(1-t);
        particle(i%3,target+cos(a)*r,ys[b.lane]+sin(a)*r-t*t*1.6,a+t*6,s,s,i%4?b.color:white);
      }
      return true;
    });
    if(fever)for(let i=0;i<58;i++){
      const x=10-T.MathUtils.euclideanModulo(time*(9+i%9)+i*4.17,20);
      const y=(i%2?1:-1)*(2.75+i*1.73%6);
      particle(0,x,y,0,i%3?.36:.12,.055,i%2?white:gold);
    }
    for(const batch of this.particles){
      batch.instanceMatrix.needsUpdate=true;
      if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
    }
  }

  draw(time:number,notes:Note[],airY:number,fever:boolean,bpm:number,speed:number,shake:number,hold:boolean){
    if(this.closed)return;
    const canvas=this.renderer.domElement,w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=this.renderer.getPixelRatio();
    if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr))this.renderer.setSize(w,h,false);
    if(time<this.last-.1){
      this.flights.forEach(f=>f.mesh.removeFromParent());
      this.flights=[];this.bursts=[];this.combo=0;
      this.damaged=-Infinity;this.twinUntil=-Infinity;this.stop=-Infinity;this.strike.fill(-Infinity);this.distance=0;
    }
    const dt=T.MathUtils.clamp(time-this.last,0,.06);
    this.last=time;
    const beat=time*bpm/60*tau,velocity=6.4*speed;
    this.distance+=dt*velocity;
    this.scroll(time,this.distance,fever);
    const half=T.MathUtils.clamp(7.5*h/w,4.1,10.9);
    this.camera.top=half;this.camera.bottom=-half;
    this.camera.position.set(shake*.11*sin(time*147),.35+shake*.1*cos(time*174),18);
    this.camera.zoom=1+.026*shake+.007*Math.pow(.5+.5*cos(beat),6);
    this.camera.updateProjectionMatrix();
    this.beats.count=0;
    const twin=time<this.twinUntil;
    for(let i=0;i<2;i++){
      const lane=i?1:this.primary;
      const elapsed=max(0,(time<this.stop?this.stop-this.freeze:time)-this.strike[lane]);
      const p=min(1,elapsed/.235), thrust=sin(p*Math.PI), motion=this.motion[lane];
      const pivot=this.pivots[i];
      pivot.visible=(!i||twin)&&(time-this.damaged>.28||sin((time-this.damaged)*65)>-.45);
      this.actors[i]?.update(time<this.stop?0:dt,2,0,0,1.24,.17);
      pivot.position.set(target-1.48+thrust*1.48, (twin?ys[i]:airY)+.08*cos(beat)+
        (motion===0?.43*thrust:motion===2?-.24*thrust:0),.75);
      pivot.rotation.z=hold&&!i?time*18:motion===1?-p*tau:thrust*(motion===0?.46:-.78);
      pivot.scale.set(1.08+.23*thrust,1.08-.17*thrust,1.08);
      const y=ys[i],strike=min(1,max(0,time-this.strike[i])/.235);
      const active=hold&&notes[0]?.lane===i;
      const ring=this.targets[i];
      ring.rotation.z=(i?-1:1)*beat*.24;
      ring.scale.setScalar(1+.04*cos(beat)+.14*sin(strike*Math.PI));
      const slash=this.slash[i];
      slash.visible=strike<1||active;
      slash.position.set(target-.14,y,2);
      slash.rotation.z=(i?-1:1)*(strike<1?strike*5:time*8);
      slash.scale.setScalar(.72+sin(strike*Math.PI)*.44);
      slash.material.color.set(active?gold:white);
      const step=velocity*60/max(1,bpm);
      for(let x=target-T.MathUtils.euclideanModulo(time*velocity,step);x<9&&this.beats.count<80;x+=step){
        this.dummy.position.set(x,y,-1.5);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.beats.setMatrixAt(this.beats.count++,this.dummy.matrix);
      }
    }
    this.beats.instanceMatrix.needsUpdate=true;
    this.enemies(notes,time,velocity,beat);
    this.effects(time,fever);
    this.renderer.render(this.scene,this.camera);
  }

  dispose(){
    this.closed=true;
    this.actors.forEach(a=>a.dispose());
    for(const geometry of this.shapes.values())this.scene.add(new T.Mesh(geometry,this.toyMaterial));
    release(this.scene);
    this.scene.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
