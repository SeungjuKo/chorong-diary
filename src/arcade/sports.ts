import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Hooks, Strike } from './combat'

const V=T.Vector3, {abs,hypot,sign,PI}=Math, clamp=T.MathUtils.clamp
const cream=0xfff6dd, grape=0x634078, coral=0xff5779, lemon=0xffcb42, blue=0x4083eb
const side=5.2, top=-3.3, bottom=4.1, gate=1.93
const holes=[
  {x:0,z:-2.6,posts:[]},
  {x:3.9,z:-2.5,posts:[[2.6,-.53],[-1,-1]]},
  {x:-4.1,z:-2.65,posts:[[-1.42,-1.45],[-3.4,.63],[1,-.7]]}
]
function piece(parent:T.Object3D,g:T.BufferGeometry,color:number,x=0,y=0,z=0){
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.54}))
  m.position.set(x,y,z)
  parent.add(m)
  return m
}
function box(parent:T.Object3D,color:number,x:number,y:number,z:number,w:number,h:number,d:number){
  return piece(parent,new RoundedBoxGeometry(w,h,d,2,.12),color,x,y,z)
}
function disc(parent:T.Object3D,color:number,x:number,y:number,z:number,r:number,h:number){
  return piece(parent,new T.CylinderGeometry(r,r,h,32),color,x,y,z)
}
function hoop(parent:T.Object3D,color:number,x:number,y:number,z:number,r:number){
  piece(parent,new T.TorusGeometry(r,.035,6,48),color,x,y,z).rotation.x=PI/2
}
function table(stage:T.Group,mode:number){
  const turf=mode===4?0x99e2fa:mode===5?0x84dfab:0xc0afff
  box(stage,grape,0,-.36,.4,11.65,.56,8.7)
  box(stage,turf,0,-.093,.4,11.2,.24,8.25)
  for(const s of [-1,1]){
    box(stage,cream,s*5.56,.13,.4,.28,.32,8.3)
    for(let i=0;i<9;i++)disc(stage,i%2?coral:lemon,s*5.56,.3,-3.2+i*.9,.084,.035)
    const z=.4+s*4.03
    if(mode===4){
      const color=s===1?blue:coral
      box(stage,color,0,.045,z,gate*2,.07,.36)
      for(const k of [-1,1]){
        box(stage,cream,k*3.79,.13,z,3.62,.32,.28)
        disc(stage,color,k*2.05,.27,z,.16,.5)
      }
    }else box(stage,mode===6&&s===1?coral:cream,0,.13,z,11.31,.32,.28)
  }
  if(mode===4){
    box(stage,cream,0,.037,.4,10.84,.015,.08)
    hoop(stage,cream,0,.056,.4,1.31)
    for(const x of [-3,3])for(const z of [-1.69,2.49])hoop(stage,cream,x,.056,z,.53)
  }
  if(mode===5)for(let i=-2;i<=2;i++)box(stage,0x98e5b2,i*2.18,.029,.4,1.09,.01,7.78)
}
function ricochet(b:T.Vector3,v:T.Vector3,c:T.Vector3,r:number){
  const x=b.x-c.x,z=b.z-c.z,d=hypot(x,z)
  if(d>=r||!d)return false
  b.x=c.x+x*r/d
  b.z=c.z+z*r/d
  const dot=(v.x*x+v.z*z)/(d*d)
  if(dot>=0)return false
  v.x-=2*dot*x
  v.z-=2*dot*z
  return true
}

export class Sports {
  hud=''
  private mode:number
  private hooks:Hooks
  private ball=new T.Group()
  private b=this.ball.position
  private speed=new V()
  private paddle=new T.Group()
  private cup=new T.Group()
  private guide=new T.Group()
  private posts:T.Group[]=[]
  private bricks:T.Mesh[]=[]
  private goals=0
  private against=0
  private serve=.85
  private clock=0
  private strokes=0
  private level=0
  private lives=3
  private left=18
  private last=-1
  private done=false

  constructor(mode:number,stage:T.Group,hooks:Hooks){
    this.mode=mode
    this.hooks=hooks
    table(stage,mode)
    stage.add(this.ball,this.paddle,this.cup,this.guide)
    this.b.set(0,.26,1.16)
    disc(this.ball,grape,0,-.207,0,.224,.015)
    if(mode===4){
      this.b.z=.4
      disc(this.ball,grape,0,-.08,0,.31,.17)
      disc(this.ball,lemon,0,.03,0,.26,.08)
      hoop(this.ball,cream,0,.07,0,.15)
      this.paddle.position.z=-2.48
      disc(this.paddle,coral,0,.2,0,.72,.31)
      hoop(this.paddle,cream,0,.35,0,.59)
      piece(this.paddle,new T.SphereGeometry(.41,20,14),coral,0,.4)
      for(const s of [-1,1]){
        piece(this.paddle,new T.SphereGeometry(.065),grape,s*.16,.51,.36)
        piece(this.paddle,new T.SphereGeometry(.115),coral,s*.28,.77)
      }
    }else{
      piece(this.ball,new T.SphereGeometry(.22,24,16),cream)
      hoop(this.ball,mode===5?coral:lemon,0,-.18,0,.28)
      if(mode===5)this.green(stage)
      else{
        box(this.paddle,blue,0,.23,0,2.66,.36,.45)
        box(this.paddle,cream,0,.42,0,1.87,.045,.21)
        for(const x of [-1.17,1.17])box(this.paddle,lemon,x,.24,0,.36,.39,.48)
        this.paddle.position.z=2.65
        this.b.z=2.18
        for(let i=0;i<18;i++){
          const row=Math.floor(i/6)
          const tile=box(stage,[coral,lemon,0x49cebf][row],(i%6-2.5)*1.7,.29,-2.83+row*.93,1.57,.49,.77)
          for(const x of [-.4,.4])disc(tile,cream,x,.26,0,.14,.075)
          this.bricks.push(tile)
        }
      }
    }
    this.status()
  }

  private green(stage:T.Group){
    disc(this.cup,grape,0,.055,0,.48,.021)
    hoop(this.cup,cream,0,.074,0,.5)
    disc(this.cup,cream,0,.8,-.29,.04,1.54)
    box(this.cup,coral,.35,1.35,-.29,.68,.39,.07)
    disc(this.cup,lemon,0,1.6,-.29,.09,.12)
    for(let i=1;i<=6;i++)disc(this.guide,cream,0,.066,i*.29,.06,.035)
    for(let i=0;i<3;i++){
      const post=new T.Group()
      stage.add(post)
      disc(post,cream,0,.24,0,.44,.39)
      disc(post,coral,0,.46,0,.48,.16)
      hoop(post,lemon,0,.54,0,.29)
      this.posts.push(post)
    }
    this.placeHole()
  }

  private placeHole(){
    const hole=holes[this.level]
    this.cup.position.set(hole.x,0,hole.z)
    this.posts.forEach((post,i)=>{
      const point=hole.posts[i]
      post.visible=!!point
      if(point)post.position.set(point[0],0,point[1])
    })
    this.b.set(0,.26,1.16)
    this.speed.setScalar(0)
    this.strokes=0;this.clock=0
    this.showGuide()
  }

  private showGuide(){
    this.guide.visible=true
    this.guide.position.set(this.b.x,0,this.b.z)
    this.guide.lookAt(this.cup.position)
    this.guide.scale.z=Math.min(1,this.guide.position.distanceTo(this.cup.position)/2)
  }

  private status(){
    this.hud=this.mode===4?'나 '+this.goals+' : '+this.against+' 상대 · 3골':
      this.mode===5?(this.level+1)+'홀 · '+this.strokes+'/5타':
      '♥ '+this.lives+' · 남은 블록 '+this.left
  }

  private finish(won:boolean){
    this.done=true
    this.hooks.finish(won)
  }

  aim(p:T.Vector3,dir:T.Vector3){
    if(this.done||this.mode===6)return
    if(hypot(p.x-this.b.x,p.z-this.b.z)<1.74){
      const target=this.mode===5?this.cup.position:this.b
      const origin=this.mode===5?this.b:p
      dir.set(target.x-origin.x,0,target.z-origin.z).normalize()
    }
  }

  strike(s:Strike){
    if(this.done||s.id===this.last||s.p.y>1.4)return false
    if(this.mode===6){
      if(this.speed.z!==0&&(abs(this.b.x-s.p.x)>s.radius+.35||abs(this.b.z-2.65)>s.radius))return false
      this.speed.set(clamp((this.b.x-s.p.x)*.74+s.dir.x*.48,-1,1)||.34,0,-1).setLength(9.5)
    }else{
      if(hypot(this.b.x-s.p.x,this.b.z-s.p.z)>s.radius+.22)return false
      if(this.mode===5){
        if(this.speed.lengthSq())return false
        this.strokes++
        this.guide.visible=false
        this.speed.subVectors(this.cup.position,this.b).setY(0).setLength(s.kind==='peck'?7:10)
      }else{
        this.serve=0
        this.speed.set(clamp((this.b.x-s.p.x)*1.12,-1.3,1.3),0,-1).setLength(s.kind==='peck'?8:11)
      }
    }
    this.last=s.id
    this.status()
    return true
  }

  step(dt:number,p:T.Vector3,v:T.Vector3){
    if(this.done)return
    if(this.mode===4&&p.z<.41){p.z=.41;v.z=Math.max(0,v.z)}
    if(this.mode===6){
      p.x=clamp(p.x,-4.05,4.05)
      p.z=3.35
      v.z=0
      this.paddle.position.x=p.x
    }
    // Cap travel per collision check below the thinnest obstacle.
    while(dt>0&&!this.done){
      const t=Math.min(dt,1/120)
      dt-=t
      this.b.addScaledVector(this.speed,t)
      if(abs(this.b.x)>side){
        this.b.x=sign(this.b.x)*side
        this.speed.x=-sign(this.b.x)*abs(this.speed.x)
      }
      if(this.mode===4)this.hockey(t,p)
      else{
        if(this.b.z<top){this.b.z=top;this.speed.z=abs(this.speed.z)}
        if(this.mode===5)this.golf(t)
        else this.breakout(t)
      }
    }
  }

  private hockey(dt:number,p:T.Vector3){
    const b=this.b,u=this.speed,bot=this.paddle.position
    if(this.serve>0){
      this.serve-=dt
      if(this.serve<=0)u.set((this.goals+this.against)%2?2.6:-2.6,0,4.45)
      return
    }
    const move=(2.5+this.goals*.48)*dt
    bot.x+=clamp(b.x-bot.x,-move,move)
    bot.x=clamp(bot.x,-3.75,3.75)
    if(ricochet(b,u,bot,1.02))u.set((b.x-bot.x)*1.45,0,1).setLength(6+this.goals)
    if(p.y<.55&&u.z>0&&b.z<p.z&&ricochet(b,u,p,.85))u.set((b.x-p.x)*1.9,0,-1).setLength(6.8)
    if(b.z>=top&&b.z<=bottom)return
    const scored=b.z<top
    if(abs(b.x)>gate){
      b.z=scored?top:bottom
      u.z*=-1
      return
    }
    if(scored){this.goals++;this.hooks.hit(b,'골!',400)}
    else{this.against++;this.hooks.hurt(b,'실점')}
    this.status()
    if(this.goals===3||this.against===3)return this.finish(scored)
    this.serve=.95
    b.z=.4;b.x=bot.x=0
    u.setScalar(0)
  }

  private golf(dt:number){
    const b=this.b,u=this.speed
    // The striped bumper crosses the direct path. Wait for an opening before swinging.
    this.clock+=dt
    if(this.level>0){
      const post=this.posts[0]
      const home=holes[this.level].posts[0]
      post.position.x=home[0]+1.37*Math.sin(this.clock*(this.level===1?2:3.1))
      post.rotation.y=this.clock*2
      if(!u.lengthSq()&&post.position.distanceTo(b)<.75){
        u.set(Math.sign(Math.cos(this.clock*(this.level===1?2:3.1)))*2,0,.8)
        this.guide.visible=false
      }
    }
    if(!u.lengthSq())return
    if(b.z>bottom){b.z=bottom;u.z=-abs(u.z)}
    for(const post of this.posts)if(post.visible&&ricochet(b,u,post.position,.7))u.multiplyScalar(.75)
    const cup=this.cup.position
    if(hypot(b.x-cup.x,b.z-cup.z)<.46&&u.length()<6.55){
      this.hooks.hit(b,this.strokes===1?'홀인원!':'홀인!',700-this.strokes*100)
      if(this.level===2)return this.finish(true)
      this.level++
      this.placeHole()
      this.status()
      return
    }
    u.setLength(Math.max(0,u.length()-5.8*dt))
    if(!u.lengthSq()){
      if(this.strokes===5)return this.finish(false)
      this.showGuide()
    }
  }

  private breakout(dt:number){
    const b=this.b,u=this.speed,pad=this.paddle.position
    if(!u.z){
      b.x=pad.x
      this.serve-=dt
      if(this.serve<=0)u.set(2.8,0,-6)
      return
    }
    if(u.z>0&&b.z>=2.2&&b.z<2.53&&abs(b.x-pad.x)<1.52){
      b.z=2.2
      u.set((b.x-pad.x)*.88||.18,0,-1).setLength(6.8+(18-this.left)*.13)
    }
    if(b.z>bottom){
      this.lives--
      this.status()
      this.hooks.hurt(b,'놓쳤어요')
      if(!this.lives)return this.finish(false)
      b.set(pad.x,.26,2.18)
      u.setScalar(0)
      this.serve=1.15
      return
    }
    for(const brick of this.bricks){
      if(!brick.visible)continue
      const x=b.x-brick.position.x,z=b.z-brick.position.z
      if(abs(x)>1||abs(z)>.6)continue
      if(1-abs(x)<.6-abs(z)){u.x=sign(x)*abs(u.x);b.x=brick.position.x+sign(x)}
      else{u.z=sign(z)*abs(u.z);b.z=brick.position.z+sign(z)*.6}
      brick.visible=false
      this.left--
      this.status()
      this.hooks.hit(brick.position,'팡!',100)
      if(!this.left)this.finish(true)
      break
    }
  }
}
