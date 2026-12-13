import * as T from 'three'
import { Clay } from './art.ts'
import type { Hooks, Strike } from './combat'

const cream=0xfff5db, plum=0x673f76, rose=0xff587a, gold=0xffbc32, mint=0x40cd95
const colors=[rose,gold,0x459aff,mint]
const labels=['분홍 ●','노랑 ★','파랑 ◆','초록 ✚']
const {sin,cos,PI,hypot}=Math
const pick=(n:number)=>Math.floor(Math.random()*n)
const distance=(a:T.Vector3,b:T.Vector3)=>hypot(a.x-b.x,a.z-b.z)
const fences=[[-2.8,-.9],[0,1.6],[2.8,-.9]]
const stops=[[-4.45,3.3],[4.45,-2.5],[-4.45,-2.5],[4.45,3.3]]

function place(stage:T.Group,b:Clay,x:number,z:number){
  const root=b.finish()
  root.position.set(x,0,z)
  stage.add(root)
  return root
}

function board(stage:T.Group,mode:number){
  const b=new Clay()
  const base=mode===9?0x85ddab:mode===7?0xbf9de7:0x85c6ff
  b.box(plum,0,-.65,.4,12.7,.8,9.7,.35)
  b.box(cream,0,-.39,.4,12.55,.56,9.55,.26)
  b.box(base,0,-.21,.4,12.2,.42,9.2,.2)
  for(const sign of [-1,1]){
    for(let i=0;i<17;i++)b.blob(cream,sign*5.88,0,i*.51-3.7,.07)
    for(let i=0;i<22;i++)b.blob(cream,i*.5-5.25,0,.4+sign*4.38,.07)
    for(let i=0;i<5;i++){
      const x=sign*(3.3+i*.73)
      b.blob(cream,x,-.32,-4.7,1,i%2?.89:.68,.78)
      b.star(colors[i%4],x,i%2?1.12:.64,-4.6,.28)
    }
  }
  if(mode===9){
    for(const [x,z] of fences){
      b.box(0xbb7256,x,.19,z,.72,.4,5.55,.19)
      for(let i=-4;i<=4;i++){
        b.box(i%2?0x26997f:0x34b486,x,.57,z+i*.61,.69,.83,.7,.25)
        if(i%2===0){
          b.blob(cream,x,.97,z+i*.61,.16,.09,.16)
          b.blob(gold,x,1.04,z+i*.61,.075)
        }
      }
    }
    for(const [x,z] of stops){
      b.disc(cream,x,.01,z,1,.02)
      b.hoop(gold,x,.03,z,.88,.045,true)
    }
  }
  place(stage,b,0,0)
}

function tile(stage:T.Group,x:number,z:number,k:number,wide:boolean){
  const b=new Clay()
  if(wide){
    b.box(plum,0,-.03,0,2.78,.2,2.68,.09)
    b.box(colors[k],0,.02,0,2.71,.16,2.61,.08)
  }else{
    b.disc(plum,0,.04,0,1.41,.12)
    b.disc(cream,0,.1,0,1.31,.12)
    b.disc(colors[k],0,.15,0,1.16,.12)
  }
  const y=wide?.12:.23
  if(k===0)b.disc(cream,0,y,0,.48,.03)
  if(k===1)b.star(cream,0,y,0,.74,true)
  if(k===2)b.box(cream,0,y,0,.83,.04,.83,.015,0,PI/4)
  if(k===3){
    b.box(cream,0,y,0,.39,.04,1.18)
    b.box(cream,0,y+.005,0,1.18,.04,.39)
  }
  const root=place(stage,b,x,z)
  const glow=new T.Mesh(new T.TorusGeometry(1.16,.09,8,36),new T.MeshBasicMaterial({color:0xfffa85}))
  glow.rotation.x=PI/2
  glow.position.y=y+.09
  glow.visible=false
  root.add(glow)
  return {root,glow,k}
}

function props(stage:T.Group){
  const gift=new Clay()
  gift.box(rose,0,.41,0,.79,.78,.79,.1)
  gift.box(gold,0,.41,0,.19,.81,.81)
  gift.box(gold,0,.41,0,.81,.81,.19)
  for(const s of [-1,1])gift.hoop(gold,s*.15,.92,0,.14,.055)
  const mail=new Clay()
  mail.disc(plum,0,.4,0,.13,.8)
  mail.box(0x448cde,0,1,0,1.24,.96,.92,.25)
  mail.box(plum,0,1.14,.46,.85,.12,.06)
  mail.star(cream,0,.82,.49,.22)
  mail.box(rose,.64,1.48,0,.06,.65,.06)
  mail.box(rose,.84,1.71,0,.42,.2,.07)
  const beacon=new Clay()
  beacon.hoop(0xfffa64,0,.09,0,1,.095,true)
  beacon.star(gold,0,2,0,.39)
  const spikes=[-1,1].map(s=>{
    const b=new Clay()
    b.blob(plum,0,.39,0,.44)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      b.add(new T.ConeGeometry(.13,.32,6),rose,-sin(a)*.51,.39+cos(a)*.51,0,0,0,a)
    }
    for(const x of [-.16,.16])b.blob(cream,x,.43,.4,.07)
    return place(stage,b,s*1.4,.4)
  })
  return {gift:place(stage,gift,0,0),mail:place(stage,mail,0,0),beacon:place(stage,beacon,0,0),spikes}
}

export class Puzzles {
  hud=''
  private mode:number
  private hooks:Hooks
  private pads:ReturnType<typeof tile>[]=[]
  private route?:ReturnType<typeof props>
  private sequence:number[]=[]
  private target=0
  private round=0
  private mistakes=0
  private time=0
  private left=0
  private carried=false
  private immune=0
  private last=-1
  private done=false
  private prev=new T.Vector3(-2.65,0,3.18)
  constructor(mode:number,stage:T.Group,hooks:Hooks){
    this.mode=mode;this.hooks=hooks
    board(stage,mode)
    if(mode===7){
      colors.forEach((_,i)=>this.pads.push(tile(stage,i%2?2.33:-2.33,i<2?-1.85:2.35,i,false)))
      this.memory()
    }else if(mode===8){
      for(let j=0;j<3;j++)for(let i=0;i<4;i++)
        this.pads.push(tile(stage,(i-1.5)*2.85,(j-1)*2.84+.36,(i+j)%4,true))
      this.left=3.6;this.target=pick(4)
    }else{
      this.route=props(stage);this.left=65;this.moveGift()
    }
  }
  private end(won:boolean){this.done=true;this.hooks.finish(won)}
  private memory(){
    this.sequence=Array.from({length:this.round+2},()=>pick(4))
    this.time=-1.15-this.sequence.length*.74
    this.left=6+this.sequence.length*2
    this.target=0
  }
  private miss(p:T.Vector3){
    this.hooks.hurt(p,'실수!')
    if(++this.mistakes>=2)this.end(false)
  }
  aim(p:T.Vector3,dir:T.Vector3){
    if(this.mode!==7)return
    const pad=this.pads.find(a=>distance(a.root.position,p)<1.64)
    if(pad&&distance(pad.root.position,p)>.05)dir.subVectors(pad.root.position,p).setY(0).normalize()
  }
  strike(s:Strike){
    if(this.mode!==7||this.done||this.time<0||s.id===this.last)return false
    const i=this.pads.findIndex(a=>distance(a.root.position,s.p)<1.64)
    if(i<0)return false
    this.last=s.id
    if(i!==this.sequence[this.target]){this.miss(s.p);return false}
    this.hooks.hit(this.pads[i].root.position,'정답!',100)
    if(++this.target===this.sequence.length){
      if(++this.round===5)this.end(true)
      else this.memory()
    }
    return true
  }
  private moveGift(){
    const r=this.route!
    this.carried=false
    const [x,z]=stops[this.round], [mx,mz]=stops[(this.round+1)%4]
    r.gift.position.set(x,0,z);r.mail.position.set(mx,0,mz)
    r.beacon.position.copy(r.gift.position)
  }
  step(dt:number,p:T.Vector3,v:T.Vector3){
    if(this.done)return
    this.time+=dt
    if(this.mode===7){
      const t=this.time+this.sequence.length*.74
      const index=Math.floor(t/.74)
      const lit=t>=0&&t%.74<.54?this.sequence[index]:undefined
      for(const pad of this.pads){
        pad.glow.visible=pad.k===lit
        pad.root.position.y=pad.glow.visible?.45:0
        const m=(pad.root.children[0] as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material
        m.emissive.setScalar(pad.glow.visible?.55:0)
      }
      if(this.time>=0)this.left-=dt
      this.hud=this.time<0?'기억하세요 · '+(labels[lit??-1]??'…'):
        (this.round+1)+'/5 · 쪼기 '+this.target+'/'+this.sequence.length+' · '+Math.ceil(this.left)+'초 · 실수 '+this.mistakes
      if(this.left<=0)this.end(false)
      return
    }
    this.left-=dt
    if(this.mode===8){
      const safe=this.left<=.3
      for(const pad of this.pads)pad.glow.visible=safe&&pad.k===this.target
      this.hud=(this.round+1)+'/12 · '+labels[this.target]+' · '+this.left.toFixed(1)+'초 · 실수 '+this.mistakes
      if(this.left<=0){
        const on=this.pads.some(a=>a.k===this.target&&Math.abs(a.root.position.x-p.x)<1.43&&Math.abs(a.root.position.z-p.z)<1.42)
        if(on&&p.y<.14)this.hooks.hit(p,'안전!',150)
        else this.miss(p)
        if(this.done)return
        if(++this.round===12)return this.end(true)
        this.target=(this.target+1+pick(3))%4
        this.left=2.8-this.round*.145
      }
      return
    }
    // Resolve each wall on the axis where the player entered, including dash steps.
    for(const [x,z] of fences){
      if(Math.abs(p.x-x)>=.66||Math.abs(p.z-z)>=3.05)continue
      if(Math.abs(this.prev.x-x)>=.66){p.x=x+Math.sign(this.prev.x-x)*.66;v.x=0}
      else{p.z=z+(this.prev.z<z?-1:1)*3.05;v.z=0}
    }
    this.prev.copy(p)
    const r=this.route!
    this.immune-=dt
    for(const spike of r.spikes){
      spike.position.z=.38+3.17*sin(this.time*1.8+spike.position.x)
      spike.rotation.y+=dt*2
      if(this.immune<=0&&p.y<.86&&distance(spike.position,p)<.81){
        this.hooks.hurt(p,'−3초');this.left-=3;this.immune=1.35
      }
    }
    if(this.left<=0)return this.end(false)
    if(!this.carried&&distance(p,r.gift.position)<1){
      this.carried=true;r.beacon.position.copy(r.mail.position)
      this.hooks.hit(p,'출발!',0)
    }
    if(this.carried){
      r.gift.position.copy(p);r.gift.position.y+=1.95
      if(distance(p,r.mail.position)<1){
        this.hooks.hit(p,'배달!',500)
        if(++this.round===4)return this.end(true)
        this.moveGift()
      }
    }
    r.beacon.rotation.y+=dt*2.4
    this.hud=this.round+'/4 · '+(this.carried?'우편함으로':'선물 찾기')+' · '+Math.ceil(this.left)+'초'
  }
}
