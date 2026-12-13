import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { scenery, toy } from './art.ts'
import type { Hooks, Strike } from './combat'

const icing = [0x70dfca, 0xff94b0, 0xb799fd]
const cream = 0xfff4dd, berry = 0xe93664, gold = 0xffbf38
type Pad = { obj:T.Group, w:number, d:number, life:number, delay:number }
type Gate = { obj:T.Group, radius:number, gap:number, checkpoint:boolean }
type Balloon = { obj:T.Group, rest:number, scored:boolean }
type Rotor = { obj:T.Group, post:T.Group, speed:number, length:number }

export class Course {
  readonly limit = 95
  hud = 'STAGE 1 · 0/4 ↖'
  private pads:Pad[] = []
  private gates:Gate[] = []
  private balloons:Balloon[] = []
  private rotors:Rotor[] = []
  private winds:T.Group[] = []
  private checkpoint = new T.Vector3(0,0,4)
  private next = 0
  private best = 0
  private saved = 0
  private time = 0
  private hooks:Hooks

  constructor(stage:T.Group, hooks:Hooks) {
    this.hooks = hooks
    const clouds = scenery(1,[],false)
    for(let i=0;i<6;i++){
      const row = clouds.clone()
      row.position.set(0,-1,-i*33)
      stage.add(row)
    }
    const materials = new Map<number,T.MeshStandardMaterial>()
    const group = (x:number,y:number,z:number)=>{
      const obj = new T.Group()
      obj.position.set(x,y,z)
      stage.add(obj)
      return obj
    }
    const shape = (parent:T.Group, geo:T.BufferGeometry, color:number,x:number,y:number,z:number)=>{
      if(!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color}))
      const mesh = new T.Mesh(geo,materials.get(color))
      mesh.position.set(x,y,z)
      mesh.receiveShadow = true
      parent.add(mesh)
      return mesh
    }
    const ball = new T.SphereGeometry(.22,12,8)
    const spike = new T.ConeGeometry(.29,.92,8)
    const stripe = new T.BoxGeometry(.6,.035,.13)
    const ring = toy('ring',0)
    let level = 0
    const pad = (x:number,y:number,z:number,w:number,d:number,delay=Infinity)=>{
      const obj = group(x,y,z)
      const fragile = isFinite(delay)
      shape(obj,new RoundedBoxGeometry(w,.6,d,1,.18),fragile?0xe48a50:icing[level],0,-.39,0)
      shape(obj,new RoundedBoxGeometry(w,.22,d,1,.1),fragile?0xffd099:cream,0,-.11,0)
      for(const sign of [-1,1]){
        shape(obj,stripe,fragile?berry:icing[level],sign*.23,.018,0).rotation.y=fragile?sign*.79:-sign*.54
        shape(obj,ball,cream,sign*(w/2-.35),-.4,d/2).scale.set(.48,.48,.23)
      }
      this.pads.push({obj,w,d,life:delay,delay})
    }
    const gate = (x:number,y:number,z:number,gap=0)=>{
      const checkpoint = this.gates.length%2===1
      const radius = [1.52,1.29,1.08][level]
      pad(x,y,z,checkpoint?4.5:3.3,checkpoint?5:3.4)
      const obj = group(x,y+radius-.12,z)
      const rim = ring.clone()
      rim.scale.setScalar(radius)
      obj.add(rim)
      if(checkpoint){
        for(const side of [-1,1]){
          shape(obj,new T.CylinderGeometry(.055,.055,2.6),gold,side*2,1.42-radius,-.8)
          shape(obj,ball,gold,side*2,2.72-radius,-.8)
          shape(obj,new T.BoxGeometry(.6,.46,.07),icing[level],side*2.32,2.25-radius,-.8)
        }
      }
      if(gap){
        for(const s of [-1,1]){
          shape(obj,new RoundedBoxGeometry(.44,2.6,2.1,1,.1),berry,s*(gap+1.12),0,0)
          for(let j=-1;j<=1;j++) for(let k=-1;k<=1;k++)
            shape(obj,spike,0xff7095,s*(gap+.46),j*.7,k*.68).rotation.z=s*Math.PI/2
        }
      }
      this.gates.push({obj,radius,gap,checkpoint})
    }
    const rotor = (x:number,y:number,z:number,speed:number)=>{
      const obj = group(x,y,z), length = 3.65
      shape(obj,new T.CylinderGeometry(.13,.13,length,10),berry,length/2,0,0).rotation.z=Math.PI/2
      shape(obj,new T.CylinderGeometry(.054,.054,length,8),cream,length/2,0,.105).rotation.z=Math.PI/2
      shape(obj,ball,berry,length,0,0)
      shape(obj,ball,gold,0,0,0).scale.setScalar(1.6)
      const post = group(x,y,z)
      shape(post,new T.CylinderGeometry(.09,.09,3),0x77446d,0,-1.5,0)
      this.rotors.push({obj,post,speed,length})
    }
    const wind = (x:number,y:number,z:number)=>{
      const obj = group(x,y,z)
      for(let j=0;j<4;j++)
        shape(obj,new T.TorusGeometry(1.18,.048,6,24),j%2?0x21cadd:cream,0,j,0).rotation.x=Math.PI/2
      this.winds.push(obj)
    }
    const balloon = (x:number,y:number,z:number)=>{
      const obj = toy('balloon',level)
      obj.position.set(x,y,z)
      stage.add(obj)
      this.balloons.push({obj,rest:y,scored:false})
    }

    // Each pair of hoops ends on a flagged restart platform.
    pad(0,0,3,6,6)
    pad(-1,.4,-3,3.4,3.2)
    gate(-2,.65,-9)
    pad(1,.35,-15,3,3,.95)
    gate(2,0,-21)
    wind(.4,-.7,-27)
    gate(-1.8,1.7,-33)
    balloon(0,2.5,-40)
    gate(2,0,-48,.99)

    level = 1
    pad(-1,.4,-54,2.6,2.7,.7)
    rotor(-3,1.4,-56,2.1)
    gate(-2,.8,-60)
    pad(1,1.2,-66,2.4,2.4,.6)
    gate(2.6,.4,-72,.88)
    balloon(.4,1.9,-79)
    wind(-1,-.5,-83)
    gate(-2.7,2,-89)
    rotor(-.8,2.1,-96,-2.55)
    pad(1,1.3,-96,2.4,2.6,.55)
    gate(2.3,0,-103,.84)

    level = 2
    pad(0,.6,-109,2.1,2.3,.48)
    rotor(-3.5,1.55,-111,2.85)
    gate(-2,1,-115,.8)
    balloon(-.3,2.25,-122)
    rotor(4,1.2,-128,-3)
    gate(2.4,.25,-131,.76)
    wind(.2,-.6,-137)
    pad(-1,1.6,-142,2,2,.42)
    rotor(-4,2.4,-145,3.3)
    gate(-2.6,1.8,-149,.74)
    balloon(-.5,2.4,-156)
    balloon(2,1.7,-163)
    rotor(3.5,1.4,-166,-3.4)
    gate(1.6,0,-170,.71)
  }

  private under(p:T.Vector3) {
    return this.pads.find(({obj,w,d})=>obj.visible &&
      Math.abs(p.x-obj.position.x)<=w/2 && Math.abs(p.z-obj.position.z)<=d/2)
  }

  floor(p:T.Vector3) {
    return this.under(p)?.obj.position.y ?? -7
  }

  private reset(p:T.Vector3,v:T.Vector3,reason:string) {
    this.hooks.hurt(p.clone(),reason)
    p.copy(this.checkpoint)
    v.set(0,0,0)
    this.next=this.saved
    this.gates.forEach(({obj},i)=>obj.visible=i>=this.next)
    for(const pad of this.pads){
      pad.life=pad.delay
      pad.obj.visible=true
      pad.obj.rotation.z=0
    }
    for(const b of this.balloons) b.obj.visible=b.obj.position.z<p.z
    this.hooks.refresh()
  }

  step(dt:number,p:T.Vector3,v:T.Vector3,slamming=false) {
    const gate=this.gates[this.next]
    if(!gate) return
    this.time+=dt
    const target=gate.obj.position
    const dx=p.x-target.x, dy=p.y+.75-target.y, dz=p.z-target.z
    const arrow=Math.abs(dx)>.45?(dx>0?'↖':'↗'):'↑'
    const height=dy>.65?'하강':dy<-.65?'날갯짓':'유지'
    this.hud='STAGE '+['1','2','3 EX'][Math.floor(this.next/4)]+' · '+(this.next%4)+'/4 '+arrow+' '+Math.max(0,Math.ceil(dz))+'m · '+height
    if(p.y < -3) return this.reset(p,v,'추락')
    if(dz<-.35) return this.reset(p,v,'고리 통과!')
    if(gate.gap && Math.abs(dz)<1.2 && Math.abs(dx)+.26>gate.gap &&
      Math.abs(dx)<gate.gap+1.6 && Math.abs(dy)<1.5) return this.reset(p,v,'가시!')
    for(const {obj,post,speed,length} of this.rotors){
      const a=obj.rotation.z=this.time*speed
      post.visible=obj.visible=p.z>obj.position.z-1
      if(Math.abs(p.z-obj.position.z)>.39) continue
      const x=p.x-obj.position.x, y=p.y+.75-obj.position.y
      const c=Math.cos(a),s=Math.sin(a)
      const t=T.MathUtils.clamp(x*c+y*s,0,length)
      if(Math.hypot(x-t*c,y-t*s,p.z-obj.position.z)<.39)
        return this.reset(p,v,'레이저!')
    }
    const support=this.under(p)
    for(const pad of this.pads){
      if(!isFinite(pad.delay)||!pad.obj.visible) continue
      if(pad.life===pad.delay&&(pad!==support||Math.abs(p.y-pad.obj.position.y)>.05)) continue
      pad.life-=dt
      pad.obj.rotation.z=.065*Math.sin(this.time*50)
      pad.obj.visible=pad.life>0
    }
    for(const wind of this.winds){
      const {x,y,z}=wind.position
      wind.children.forEach((ring,i)=>ring.position.y=(this.time*3+i)%4)
      if(!slamming && Math.hypot(p.x-x,p.z-z)<1.26 && p.y>y-1.4 && p.y<y+2)
        v.y=Math.max(v.y,7.4)
    }
    for(const b of this.balloons) b.obj.position.y=b.rest+.14*Math.sin(this.time*3)
    if(Math.abs(dz)>.27 || Math.hypot(dx,dy)>gate.radius-.18) return
    gate.obj.visible=false
    this.next++
    if(this.next>this.best) {
      this.best=this.next
      this.hooks.hit(target.clone(),this.next%4===0?'CLEAR!':gate.checkpoint?'SAVE!':'링!',100+25*Math.floor((this.next-1)/4))
    }
    if(gate.checkpoint){
      this.saved=this.next
      this.checkpoint.set(target.x,target.y-gate.radius+.12,target.z)
      this.hooks.refresh()
    }
    if(this.next===this.gates.length) this.hooks.finish(true)
  }

  aim(p:T.Vector3,dir:T.Vector3) {
    let nearest=4
    const forward=dir.clone().normalize()
    for(const {obj} of this.balloons){
      if(!obj.visible) continue
      const delta=obj.position.clone().sub(p)
      delta.y-=.75
      const dist=delta.length()
      if(dist<=nearest && dist>0 && delta.normalize().dot(forward)>=Math.SQRT1_2){
        nearest=dist
        dir.copy(delta)
      }
    }
  }

  strike({p,dir,kind,radius}:Strike) {
    for(const b of this.balloons){
      if(!b.obj.visible) continue
      const delta=b.obj.position.clone().sub(p)
      delta.y-=.75
      if(delta.length()>radius+.45 || (kind==='peck'&&delta.dot(dir)<0)) continue
      b.obj.visible=false
      this.hooks.refresh()
      this.hooks.hit(b.obj.position.clone(),'충전!',b.scored?0:60)
      b.scored=true
      return true
    }
    return false
  }
}
