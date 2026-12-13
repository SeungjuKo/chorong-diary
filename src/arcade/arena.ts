import * as T from 'three'
import { toy } from './art.ts'
import { hurtRadius } from './motion.ts'
import type { Hooks, Strike } from './combat'

const {sin,cos,PI,hypot} = Math
const V = T.Vector3
const rose=0xff3157, mint=0x39ffd9, amber=0xffac28, plum=0x542c69
type Kind='rush'|'shield'|'bomb'|'gun'|'boss'
const waves:Kind[][]=[
  ['rush','gun','shield','bomb'],
  ['gun','rush','bomb','shield','rush','gun'],
  ['shield','bomb','gun','rush','shield','bomb','rush'],
  ['boss']
]
function part(parent:T.Object3D, geom:T.BufferGeometry, color:number, x=0,y=0,z=0, lit=true) {
  const material=lit?new T.MeshStandardMaterial({color}):new T.MeshBasicMaterial({color})
  const mesh=new T.Mesh(geom,material)
  mesh.position.set(x,y,z)
  parent.add(mesh)
  return mesh
}
function ring(parent:T.Object3D,color:number) {
  const mesh=part(parent,new T.RingGeometry(.91,1,64),color,0,.06,0,false)
  mesh.rotation.x=-PI/2
  mesh.visible=false
  return mesh
}
function enemy(stage:T.Group,kind:Kind) {
  const root=new T.Group()
  const body=toy('enemy',{rush:1,gun:0,shield:2,bomb:1,boss:2}[kind])
  root.add(body)
  stage.add(root)
  const radius=kind==='boss'?1.05:kind==='shield'?.6:.45
  body.scale.setScalar(radius/.45)
  const shadow=part(root,new T.CircleGeometry(radius,24),plum,0,.048,0,false)
  shadow.rotation.x=-PI/2
  shadow.material.transparent=true
  shadow.material.opacity=.22
  const stars=ring(root,amber)
  const laser=part(root,new T.BoxGeometry(.1,.04,1),0xff0826,0,.1,0,false)
  laser.visible=false
  let gauge:T.Mesh|undefined
  let tell:ReturnType<typeof ring>|undefined
  if(kind==='shield'){
    part(body,new T.CylinderGeometry(.56,.56,.17,8),plum,0,-.08,.54).rotation.x=PI/2
    part(body,new T.TorusGeometry(.45,.06,6,8),amber,0,-.08,.64)
    part(body,new T.OctahedronGeometry(.23),0x75efff,0,-.08,.65)
    part(body,new T.SphereGeometry(.22),rose,0,.12,-.4,false)
  }else if(kind==='bomb'){
    part(body,new T.TorusGeometry(.55,.13,8,24),amber).rotation.x=PI/2
    part(body,new T.SphereGeometry(.15),rose,0,.56,0,false)
  }else if(kind==='gun'){
    tell=ring(root,rose)
    for(const x of [-.44,.44])
      part(body,new T.CylinderGeometry(.14,.1,.45,12),plum,x,.05,.3).rotation.x=PI/2
  }else if(kind==='rush'){
    for(const x of [-.36,.36])
      part(body,new T.ConeGeometry(.14,.42,10),amber,x,.35,.23).rotation.x=PI/3
  }else{
    tell=ring(root,rose)
    const bar=part(root,new T.BoxGeometry(2.26,.16,.05),plum,0,3.1,0,false)
    bar.rotation.x=-.94
    gauge=part(bar,new T.BoxGeometry(2.18,.105,.03),amber,0,0,.04,false)
    // Wind-up sun with a toothed brass flywheel.
    part(body,new T.TorusGeometry(.63,.1,10,40),amber,0,.08,-.25)
    for(let i=0;i<12;i++){
      const a=i*PI/6
      part(body,new T.BoxGeometry(.17,.2,.16),amber,.72*sin(a),.08+.72*cos(a),-.25).rotation.z=-a
    }
    for(const x of [-.61,.61]){
      part(body,new T.SphereGeometry(.25),plum,x,0,.2)
      part(body,new T.TorusGeometry(.16,.055,8,16),rose,x,0,.405)
    }
    part(body,new T.OctahedronGeometry(.18),mint,0,.4,.29,false)
  }
  root.visible=false
  return {root,body,gauge,tell,kind,radius,laser,stars,dir:new V(),hp:0,stun:0,timer:0,
    state:'',last:-1,phase:0,burst:0,stagger:0,flash:0}
}
type Enemy=ReturnType<typeof enemy>
type Shot={mesh:ReturnType<typeof part>,v:T.Vector3,friendly:boolean}
const distance=(a:T.Vector3,b:T.Vector3)=>hypot(a.x-b.x,a.z-b.z)

export class Arena {
  hp=5
  hud='1 / 4'
  private enemies:Enemy[]=[]
  private shots:Shot[]=[]
  private rings:ReturnType<typeof ring>[]=[]
  private pulse:ReturnType<typeof ring>
  private wave=0
  private next=0
  private spawn=.7
  private immune=0
  private canParry=false
  private used=false
  private done=false
  private time=0
  private hooks:Hooks
  private stage:T.Group

  constructor(stage:T.Group,hooks:Hooks){
    this.stage=stage
    this.hooks=hooks
    const basket=toy('basket',0)
    basket.position.y=.59
    basket.scale.setScalar(1.34)
    stage.add(basket)
    this.pulse=ring(stage,mint)
  }

  private spawnEnemy(kind:Kind){
    let e=this.enemies.find(o=>o.kind===kind&&!o.hp)
    if(!e){
      e=enemy(this.stage,kind)
      this.enemies.push(e)
    }
    const a=kind==='boss'?PI:2.4*(this.next+this.wave*4)+.55
    e.root.position.set(sin(a),0,cos(a)).multiplyScalar(kind==='boss'?4:5.8)
    e.dir.copy(e.root.position).normalize().negate()
    e.root.visible=true
    e.hp=kind==='boss'?62:kind==='rush'?2:1
    e.state='approach'
    e.timer=kind==='rush'?1.35:1
    e.stun=e.flash=e.phase=e.burst=e.stagger=0
    e.last=-1
    e.body.position.y=e.radius+.08
    this.next++
    this.spawn=[4,3.2,2.5,0][this.wave]
  }

  aim(p:T.Vector3,dir:T.Vector3){
    let closest=4
    const best=dir.clone()
    for(const e of this.enemies){
      if(!e.hp)continue
      const d=e.root.position.clone().sub(p).setY(0)
      const len=d.length()
      if(len>.01&&len<=closest&&d.normalize().dot(dir)>=Math.SQRT1_2-Number.EPSILON){
        best.copy(d)
        closest=len
      }
    }
    dir.copy(best)
  }

  private damage(e:Enemy,amount:number,label:string){
    e.hp=Math.max(0,e.hp-amount)
    e.flash=.13
    const boss=e.kind==='boss'
    if(boss&&!e.stun){
      e.stagger+=amount
      if(e.stagger>=10){
        e.stagger=0
        this.stun(e,3)
        label='그로기!'
      }
    }
    if(!e.hp)e.root.visible=false
    this.hooks.hit(e.root.position.clone().add(e.body.position),e.hp?label:boss?'태엽 해제!':'격파!',e.hp?35:boss?2000:180)
  }

  strike(s:Strike){
    if(this.done)return false
    let hit=false
    for(const e of this.enemies){
      if(!e.hp||e.last===s.id)continue
      const delta=e.root.position.clone().sub(s.p).setY(0)
      const d=delta.length()
      if(d>s.radius+e.radius||Math.abs(e.body.position.y-s.p.y-.75)>e.radius+.45)continue
      if(s.kind==='peck'&&d>.2&&delta.normalize().dot(s.dir)<.35)continue
      // Rush contact is resolved in step, including when strike runs first.
      if(e.state==='rush')continue
      e.last=s.id
      const behind=delta.normalize().dot(e.dir)>.2
      if(e.kind==='shield'&&s.kind!=='slam'&&!(behind&&s.kind==='dash')){
        this.hooks.block()
        continue
      }
      if(e.kind==='rush'&&!behind&&!e.stun&&s.kind!=='slam')continue
      const heavy=s.kind==='slam'||s.kind==='dash'
      this.damage(e,e.kind==='boss'?(heavy?2:1)*(e.stun?2:1):2,behind?'뒤쪽!':'퐁!')
      hit=true
    }
    return hit
  }

  private stun(e:Enemy,seconds:number){
    e.stun=seconds
    e.state='recover'
    e.laser.visible=false
    e.timer=.35
    e.burst=0
  }

  private contact(pos:T.Vector3,source?:Enemy){
    if(this.canParry&&!this.used){
      this.used=true
      this.immune=Math.max(this.immune,.46)
      this.pulse.position.set(pos.x,.09,pos.z)
      this.pulse.visible=true
      this.pulse.scale.setScalar(.1)
      for(const e of this.enemies){
        if(!e.hp||e.kind==='boss')continue
        if(e===source||distance(pos,e.root.position)<2.4)this.stun(e,1.8)
      }
      this.hooks.parry(pos)
      return true
    }
    this.hurt(pos,'앗!')
    return false
  }

  private hurt(pos:T.Vector3,text:string){
    if(this.immune>0||this.done)return
    this.immune=1.45
    this.hp--
    this.hooks.hurt(pos,text)
    if(!this.hp){
      this.done=true
      this.hooks.finish(false)
    }
  }

  private fire(e:Enemy,angle:number,speed:number){
    let shot=this.shots.find(s=>!s.mesh.visible)
    if(!shot){
      const mesh=part(this.stage,new T.SphereGeometry(.16,10,8),rose,0,0,0,false)
      part(mesh,new T.SphereGeometry(.09,8,6),0xfffacf,0,.09,.04,false)
      shot={mesh,v:new V(),friendly:false}
      this.shots.push(shot)
    }
    shot.mesh.visible=true
    shot.mesh.material.color.set(rose)
    shot.mesh.position.copy(e.root.position).setY(.75)
    shot.v.set(sin(angle),0,cos(angle)).multiplyScalar(speed)
    shot.friendly=false
  }

  private projectiles(dt:number,core:T.Vector3){
    for(const shot of this.shots){
      const {mesh,v}=shot
      if(!mesh.visible)continue
      const q=mesh.position.addScaledVector(v,dt)
      if(hypot(q.x,q.z)>6.6){mesh.visible=false;continue}
      if(shot.friendly){
        for(const e of this.enemies){
          if(!e.hp||e.kind==='shield'||distance(q,e.root.position)>e.radius+.16)continue
          if(e.kind!=='boss')this.stun(e,1.6)
          this.damage(e,4,'반사!')
          mesh.visible=false
          if(e.kind==='boss'&&!e.hp)return
          break
        }
      }else if(q.distanceTo(core)<=hurtRadius+.16){
        if(this.contact(q.clone())){
          shot.friendly=true
          mesh.material.color.set(mint)
          v.multiplyScalar(-2)
        }else mesh.visible=false
      }
    }
    for(const r of this.rings){
      if(!r.visible)continue
      r.scale.setScalar(r.scale.x+dt*3.7)
      const d=distance(core,r.position)
      if(r.scale.x>5.5)r.visible=false
      else if(core.y<1.14&&d>=r.scale.x*.91-hurtRadius&&d<=r.scale.x+hurtRadius){
        this.contact(core)
        r.visible=false
      }
    }
  }

  private boss(e:Enemy,aim:number){
    if(e.timer>0)return
    const angry=e.hp<=30
    const pattern=e.phase%3
    if(pattern===0){
      const n=angry?16:12
      for(let i=0;i<n;i++)this.fire(e,aim+2*PI*i/n+e.burst*PI/n,3)
    }else if(pattern===1){
      for(let i=-1;i<=1;i++)this.fire(e,aim+i*.34,4.1)
    }else{
      for(let i=0;i<4;i++)this.fire(e,i*PI/2+e.burst*.31,3.1)
    }
    e.timer=[.55,.42,.16][pattern]
    if(++e.burst>=[2,angry?5:3,angry?12:9][pattern]){
      e.burst=0
      e.phase++
      e.timer=angry?1:1.55
    }
  }

  private move(e:Enemy,dt:number,core:T.Vector3){
    const q=e.root.position
    const aim=Math.atan2(core.x-q.x,core.z-q.z)
    const radius=hypot(q.x,q.z)
    e.timer-=dt
    if(e.kind==='rush'){
      if(e.state==='recover'){
        if(e.timer<=0){e.state='approach';e.timer=.8}
      }else if(e.state==='approach'){
        e.dir.set(sin(aim),0,cos(aim))
        q.addScaledVector(e.dir,Math.min(dt*1.3,Math.max(0,distance(core,q)-1.5)))
        if(e.timer<=0){
          e.state='lock'
          e.timer=.4
          e.laser.visible=true
          // Clip the warning strip at the circular fence.
          const b=q.dot(e.dir)
          const length=Math.sqrt(Math.max(0,b*b+36-q.lengthSq()))-b
          e.laser.scale.z=length
          e.laser.position.z=length*.5
        }
      }else if(e.state==='lock'){
        e.laser.scale.x=1+1.4*Math.abs(sin(this.time*22))
        if(e.timer<=0){
          e.state='rush'
          e.laser.visible=false
          e.timer=1.15
        }
      }else{
        q.addScaledVector(e.dir,dt*11)
        const contact=distance(q,core)<=hurtRadius+e.radius&&Math.abs(core.y-.64)<.69
        if(contact)this.contact(core,e)
        if(!e.stun&&(contact||q.length()>=6||e.timer<=0)){
          q.clampLength(0,5.9)
          e.state='recover'
          e.timer=1.65
        }
      }
    }else if(e.kind==='shield'){
      if(radius<=1.1){
        this.hurt(q.clone(),'바구니!')
        e.hp=0
        e.root.visible=false
      }else q.addScaledVector(e.dir,dt*(.74+this.wave*.13))
    }else{
      e.dir.set(sin(aim),0,cos(aim))
      if(e.kind==='boss'){
        this.boss(e,aim)
      }else if(e.kind==='gun'){
        if(e.timer<=0){
          this.fire(e,aim,3.3+this.wave*.4)
          e.timer=1.85-this.wave*.18
        }
      }else if(e.state==='jump'){
        const t=Math.min(1,1-e.timer/.86)
        e.body.position.y+=6*t*(1-t)
        q.addScaledVector(e.dir,dt*3.2).clampLength(0,5.8)
        if(e.timer<=0){
          let r=this.rings.find(o=>!o.visible)
          if(!r){
            r=ring(this.stage,rose)
            this.rings.push(r)
          }
          r.visible=true
          r.position.set(q.x,.085,q.z)
          r.scale.setScalar(.15)
          e.timer=1.8
          e.state='recover'
        }
      }else if(e.timer<=0){
        e.state='jump'
        e.timer=.86
      }
    }
  }

  step(dt:number,p:T.Vector3,parry:number){
    if(this.done)return
    this.time+=dt
    this.immune-=dt
    this.canParry=parry>0
    if(!this.canParry)this.used=false
    const core=p.clone().setY(p.y+.75)
    this.spawn-=dt
    const list=waves[this.wave]
    if(this.next<list.length&&this.spawn<=0)this.spawnEnemy(list[this.next])
    if(this.pulse.visible){
      this.pulse.scale.setScalar(this.pulse.scale.x+dt*10)
      this.pulse.visible=this.pulse.scale.x<2.4
    }
    for(const e of this.enemies){
      if(!e.hp)continue
      e.body.position.y=e.radius+.12+.055*sin(this.time*6)
      e.stun=Math.max(0,e.stun-dt)
      e.flash=Math.max(0,e.flash-dt)
      if(!e.stun)this.move(e,dt,core)
      if(e.tell){
        e.tell.visible=!e.stun&&e.timer<=.5&&e.burst===0
        e.tell.scale.setScalar(e.radius+Math.max(0,e.timer)*1.8)
      }
      if(e.gauge){
        e.gauge.scale.x=e.stun?e.stun/3:e.stagger/10
        e.gauge.position.x=(e.gauge.scale.x-1)*1.09
        e.root.rotation.y=0
        e.body.rotation.y=Math.atan2(e.dir.x,e.dir.z)
      }else e.root.rotation.y=Math.atan2(e.dir.x,e.dir.z)
      e.stars.visible=e.stun>0
      e.stars.scale.setScalar(e.radius*1.45)
      e.stars.position.y=e.radius*2+.28
      e.body.rotation.z=e.stun?.24*sin(this.time*16):.05*sin(this.time*5)
      e.body.rotation.x=e.state==='rush'?.5:0
      const body=e.body.children[0] as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
      body.material.emissive.setScalar(e.flash*5)
      if(e.kind==='boss'){
        this.hud='태엽왕 '+e.hp+' · '+(e.stun?'그로기 '+e.stun.toFixed(1):'경직 '+e.stagger+'/10')
      }
      if(this.done)return
    }
    if(this.wave<3){
      const first=this.enemies.find(e=>e.hp&&e.kind==='shield')??this.enemies.find(e=>e.hp)
      const hint=!first?'다음 적 준비':first.kind==='shield'?'방패 · 급강하':first.kind==='rush'?'돌진 · 패링':first.kind==='gun'?'탄환 · 반사':'파동 · 점프'
      this.hud=(this.wave+1)+'/4 · '+hint
      if(!first)this.spawn=Math.min(this.spawn,2.45)
    }
    // A lethal strike resolves before any lingering projectile in this tick.
    if(this.next<list.length||this.enemies.some(e=>e.hp))this.projectiles(dt,core)
    if(!this.done&&this.next===list.length&&!this.enemies.some(e=>e.hp)){
      for(const s of this.shots)s.mesh.visible=false
      for(const r of this.rings)r.visible=false
      if(this.wave===waves.length-1){
        this.done=true
        this.hooks.finish(true)
      }else{
        if(this.hp<5){this.hp++;this.hooks.hit(p,'회복 +1',0)}
        this.wave++
        this.next=0
        this.spawn=1.5
        this.hud=this.wave===3?'태엽왕 등장!':(this.wave+1)+' / 4'
      }
    }
  }
}
