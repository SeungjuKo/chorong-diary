import * as T from 'three'
import {Clay} from './art.ts'
import type {Hooks} from './combat'

const {sin,cos,hypot}=Math
const cream=0xfff4dc,rose=0xf45278,gold=0xffcb48,blue=0x4973b5
function ship(boss:boolean){
  const b=new Clay()
  b.blob(boss?rose:0x9762d4,0,0,0,.72,.29,.48)
  b.blob(0x6cd6df,0,.18,.03,.39,.35,.36)
  b.hoop(cream,0,.15,0,.39,.04,true)
  for(const s of [-1,1]){
    b.blob(blue,s*.13,.37,.32,.045,.072,.04)
    b.blob(gold,s*.51,.14,.23,.092)
    if(boss)b.star(gold,s*.62,.37,0,.24)
  }
  b.blob(cream,0,.01,.45,.115)
  return b.finish()
}
type Shot={mesh:T.Mesh;x:number;z:number;friendly:boolean}
export class Comet {
  hud=''
  hp=4
  burst=0
  evade=0
  private elapsed=0
  private invulnerable=0
  private reload=0
  private wave=0
  private done=false
  private enemies=Array.from({length:5},(_,i)=>({obj:ship(i===4),hp:0,timer:0,flash:0}))
  private bullets:Shot[]=[]
  private stars:T.Group[]=[]
  private hooks:Hooks
  constructor(stage:T.Group,hooks:Hooks){
    this.hooks=hooks
    const field=new Clay()
    field.box(blue,0,-.38,.35,12.6,.5,9.6,.22)
    field.box(0x9383cb,0,-.14,.35,12.35,.24,9.35,.12)
    for(const s of [-1,1]){
      field.box(cream,6*s,.06,.35,.18,.18,9,.08)
      for(let i=0;i<7;i++)field.blob(i%2?gold:rose,s*6,.13,i*1.35-3.7,.1)
    }
    stage.add(field.finish())
    for(let i=0;i<3;i++){
      const sky=new Clay()
      for(let j=0;j<12;j++){
        const x=5.3*sin(j*7+i*1.2),z=(j%3)*.94
        if(j%4===1)sky.star(cream,x,.01,z,.12,true)
        else sky.blob(0xd6baf4,x,.01,z,.066,.02,.066)
      }
      const strip=sky.finish()
      strip.position.z=-4+i*3
      stage.add(strip);this.stars.push(strip)
    }
    for(const enemy of this.enemies)stage.add(enemy.obj)
    const geo=new T.SphereGeometry(.165,10,8)
    const materials=[0xff395d,0x80fff4].map(color=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.32}))
    for(let i=0;i<96;i++){
      const friendly=i<32
      const mesh=new T.Mesh(geo,materials[Number(friendly)])
      if(friendly)mesh.scale.set(.62,.6,1.65)
      mesh.visible=false;stage.add(mesh)
      this.bullets.push({mesh,x:0,z:0,friendly})
    }
    this.form()
  }
  private form(){
    this.enemies.forEach((e,i)=>{
      const boss=i===4
      e.obj.visible=boss===(this.wave===2)
      e.hp=e.obj.visible?(boss?42:4+this.wave*2):0
      e.timer=.9+i*.24
      e.obj.scale.setScalar(boss?1.85:1)
      e.obj.position.set(boss?0:(i-1.5)*2.5,.72,-3)
    })
    for(const b of this.bullets)b.mesh.visible=false
  }
  private fire(p:T.Vector3,angle:number,speed:number,friendly:boolean){
    const b=this.bullets.find(b=>b.friendly===friendly&&!b.mesh.visible)
    if(!b)return
    b.mesh.visible=true;b.mesh.position.set(p.x,.7,p.z)
    b.x=sin(angle)*speed;b.z=cos(angle)*speed
  }
  fan(p:T.Vector3){
    if(this.burst>0||this.done)return false
    for(let i=-3;i<=3;i++)this.fire(p,Math.PI+i*.18,12,true)
    this.burst=1.3;return true
  }
  step(dt:number,p:T.Vector3){
    if(this.done)return
    this.elapsed+=dt;this.reload-=dt;this.burst-=dt;this.invulnerable-=dt;this.evade-=dt
    p.z=Math.max(-.6,p.z)
    for(const s of this.stars){
      s.position.z=(s.position.z+6.8+dt*1.9)%9-6.8
      s.visible=s.position.z>=-4.1
    }
    if(this.reload<=0){this.fire(p,Math.PI,13,true);this.reload=.17}
    for(const [i,e] of this.enemies.entries()){
      if(!e.hp)continue
      const boss=i===4,q=e.obj.position
      q.x=boss?3.85*sin(this.elapsed*1.35):(i-1.5)*2.5+sin(this.elapsed*1.8+i)*.94
      q.z=-2.98+.48*cos(this.elapsed*2+i)
      e.obj.rotation.z=.12*sin(this.elapsed*3+i)
      e.flash=Math.max(0,e.flash-dt)
      const body=e.obj.children[0] as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
      body.material.emissive.setScalar(e.flash*14)
      e.timer-=dt
      if(e.timer<=0){
        const angle=Math.atan2(p.x-q.x,p.z-q.z)
        const count=boss?(e.hp<20?3:2):this.wave
        for(let j=-count;j<=count;j++)this.fire(q,angle+j*.29,3.4+this.wave*.62,false)
        e.timer=boss?(e.hp<20?.54:.78):1.9-this.wave*.26
      }
    }
    for(const b of this.bullets){
      if(!b.mesh.visible)continue
      const q=b.mesh.position;q.x+=dt*b.x;q.z+=dt*b.z
      if(Math.abs(q.x)>6||q.z< -4.3||q.z>5){b.mesh.visible=false;continue}
      if(b.friendly){
        for(const e of this.enemies){
          if(!e.hp||q.distanceTo(e.obj.position)>.66*e.obj.scale.x)continue
          b.mesh.visible=false;e.flash=.08
          if(--e.hp===0){
            e.obj.visible=false;this.hooks.hit(e.obj.position,'격파!',this.wave===2?1000:160)
          }
          break
        }
      }else if(hypot(q.x-p.x,q.z-p.z)<.42&&this.evade<=0&&this.invulnerable<=0){
        b.mesh.visible=false;this.invulnerable=1.25;this.hp--
        this.hooks.hurt(p,'피격!')
      }
    }
    if(!this.hp||this.elapsed>=75){this.done=true;this.hooks.finish(false);return}
    if(this.enemies.every(e=>!e.hp)){
      if(++this.wave===3){this.done=true;this.hooks.finish(true);return}
      this.form()
    }
    this.hud=(this.wave===2?'대장 '+this.enemies[4].hp:'편대 '+(this.wave+1)+'/2')+' · 체력 '+this.hp+' · '+Math.ceil(75-this.elapsed)+'초'
  }
}
