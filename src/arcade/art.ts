import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const cream = 0xfff4d9, rose = 0xff6483, pink = 0xffb5c8, plum = 0x653855
const gold = 0xffb733, lemon = 0xffec77, mint = 0x72dfb9, teal = 0x229c9f
const lilac = 0xb997ff, wood = 0xc47452, peach = 0xffbc8c, white = 0xfffdfa
const pi = Math.PI, tau = pi * 2
const colors = [mint, rose, lilac]

// Bake local transforms and linear vertex colors once. Each toy retains its own
// material so a hit flash never affects another instance.
export class Clay {
  parts: T.BufferGeometry[] = []
  group = new T.Group()

  add(g: T.BufferGeometry, tint: number, x: number, y: number, z: number, rx=0, ry=0, rz=0) {
    if (g.index) {
      const raw = g
      g = raw.toNonIndexed()
      raw.dispose()
    }
    g.deleteAttribute('uv')
    const color = new T.Color(tint)
    const rgb = new Float32Array(g.attributes.position.count * 3)
    for (let i=0; i<rgb.length; i+=3) color.toArray(rgb,i)
    g.setAttribute('color', new T.BufferAttribute(rgb,3))
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    this.parts.push(g)
  }

  box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,r=.06,rx=0,ry=0,rz=0) {
    this.add(r ? new RoundedBoxGeometry(w,h,d,1,r) : new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz)
  }
  blob(c:number,x:number,y:number,z:number,a:number,b=a,d=a,rz=0) {
    this.add(new T.SphereGeometry(1,14,10).scale(a,b,d),c,x,y,z,0,0,rz)
  }
  disc(c:number,x:number,y:number,z:number,r:number,h:number,base=r,rx=0) {
    this.add(new T.CylinderGeometry(r,base,h,r>2 ? 72 : 28),c,x,y,z,rx)
  }
  hoop(c:number,x:number,y:number,z:number,r:number,t:number,flat=false) {
    this.add(new T.TorusGeometry(r,t,8,r>2 ? 80 : 32),c,x,y,z,flat ? pi/2 : 0)
  }
  star(c:number,x:number,y:number,z:number,r:number,flat=false) {
    const shape = new T.Shape()
    for (let i=0;i<10;i++) {
      const a = pi*i/5, radius = r * (i%2 ? .5 : .88)
      const u = radius*Math.sin(a), v = radius*Math.cos(a)
      if (i) shape.lineTo(u,v)
      else shape.moveTo(u,v)
    }
    shape.closePath()
    this.add(new T.ExtrudeGeometry(shape,{depth:r*.1,bevelThickness:r*.08,bevelSize:r*.08,bevelSegments:2}),c,x,y,z,flat ? -pi/2 : 0)
  }
  finish() {
    const geo = mergeGeometries(this.parts)!
    this.parts.forEach(p=>p.dispose())
    const mesh = new T.Mesh(geo,new T.MeshStandardMaterial({ vertexColors:true, roughness:.72 }))
    mesh.receiveShadow = true
    this.group.add(mesh)
    return this.group
  }
}

function marquee(b: Clay, index: number) {
  const canvas = document.createElement('canvas')
  canvas.width=512
  canvas.height=112
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle='#fff4d9'
  ctx.fillRect(0,0,512,112)
  ctx.fillStyle='#573451'
  ctx.font='76px Cafe24Ssurround, sans-serif'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillText(['하늘 비행','장난감 수비','리듬 파티','CHORONG DASH!'][index],256,58,474)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const sign = new T.Mesh(new T.PlaneGeometry(1.54,.34),new T.MeshStandardMaterial({map,emissive:0x33291d}))
  sign.position.set(0,2.21,.735)
  sign.rotation.x=-.32
  b.group.add(sign)
}

function cabinet(b:Clay,i:number) {
  const c=i===3?0xff477f:colors[i]
  b.box(plum,0,.13,0,1.87,.26,1.49,.1)
  b.box(c,0,.58,0,1.8,.95,1.4,.14)
  b.box(cream,0,.57,.7,.67,.52,.1)
  b.box(plum,0,.6,.76,.38,.12,.06)
  b.blob(gold,0,.59,.8,.115,.115,.055)
  b.box(c,0,1.54,-.16,1.94,1.72,1.17,.18)
  b.box(cream,0,1.55,.43,1.74,1.13,.23,.12,-.23)
  b.box(plum,0,1.55,.54,1.54,.96,.18,.09,-.23)
  b.box(c,0,2.2,.06,2,.52,1.1,.13,-.12)
  b.box(cream,0,2.21,.644,1.78,.41,.15,.07,-.32)
  marquee(b,i)
  b.box(cream,0,.99,.48,1.98,.21,1,.1)
  b.disc(plum,-.56,1.13,.75,.15,.075)
  b.disc(wood,-.56,1.22,.75,.048,.22)
  b.blob(rose,-.56,1.35,.75,.15)
  for(let j=0;j<3;j++) b.disc([teal,gold,rose][j],.14+.257*j,1.14,.81-.04*j,.11,.095)
  for(const s of [-1,1]) b.star(lemon,s*.55,1.63,.68,.105)
  if(i===3){
    for(const s of [-1,1]){
      b.hoop(s===1?mint:rose,s*.21,1.59+s*.17,.73,.18,.05)
      b.star(lemon,s*.78,2.53,.26,.19)
      b.box(mint,s*.85,1.52,.56,.07,1,.1)
    }
  } else if(i===0) {
    b.hoop(gold,0,1.59,.7,.31,.075)
    b.star(cream,0,1.59,.72,.18)
  } else if(i===1) {
    b.box(rose,0,1.58,.72,.65,.47,.13,.065)
    for(const s of [-1,1]) {
      b.blob(cream,s*.14,1.59,.81,.064)
      b.blob(gold,s*.31,1.82,.72,.088)
    }
  } else {
    b.blob(lemon,-.13,1.44,.76,.21,.14,.06,.35)
    b.box(lemon,.04,1.67,.73,.09,.53,.08)
    b.blob(lemon,.16,1.86,.71,.2,.085,.055,-.42)
  }
}

function cup(b:Clay,x:number,y:number,z:number,i:number) {
  b.disc(plum,x,y+.07,z,.27,.14)
  b.disc(gold,x,y+.2,z,.09,.2,.18)
  for(const s of [-1,1]) b.hoop(gold,x+s*.24,y+.53,z,.14,.042)
  b.disc(gold,x,y+.5,z,.34,.48,.115)
  b.hoop(lemon,x,y+.75,z,.31,.048,true)
  b.star(colors[i%3],x,y+.53,z+.268,.137)
}

function sprout(b:Clay,x:number,y:number,z:number) {
  for(const s of [-1,1]) b.blob(s===1?mint:teal,x+s*.14,y+.11,z,.113,.244,.075,-s*.96)
}

export function toy(kind:string,index:number):T.Group {
  const b = new Clay()
  const c = colors[index%3]
  switch(kind) {
    case 'cabinet': cabinet(b,index); break
    case 'trophy': cup(b,0,0,0,index); break
    case 'bell':
      b.disc(plum,0,-.27,0,.51,.15,.56)
      b.hoop(gold,0,-.18,0,.48,.05,true)
      b.blob(gold,0,-.16,0,.48,.46,.48)
      b.disc(wood,0,.33,0,.067,.18)
      b.blob(rose,0,.44,0,.19,.09,.19)
      b.star(cream,0,.02,.445,.142)
      break
    case 'gift':
      b.box(rose,0,-.1,0,.84,.75,.84,.085)
      b.box(pink,0,.21,0,.92,.2,.92)
      b.box(lemon,0,-.066,0,.155,.83,.94)
      b.box(lemon,0,-.066,0,.94,.83,.155)
      for(const s of [-1,1]) b.hoop(gold,.145*s,.455,0,.14,.062)
      b.blob(lemon,0,.36,0,.12)
      break
    case 'cushion':
      b.blob(lilac,0,0,0,.65,.255,.65)
      b.hoop(cream,0,0,0,.635,.031,true)
      b.star(lemon,0,.25,0,.3,true)
      break
    case 'seed':
      b.blob(gold,0,0,0,.315,.46,.315,-.45)
      b.blob(lemon,-.13,.08,.23,.09,.23,.08,-.45)
      sprout(b,.14,.32,0)
      break
    case 'island':
      b.disc(wood,0,-.395,0,.963,.58,.53)
      b.disc(mint,0,-.125,0,1,.25,.95)
      b.hoop(cream,0,-.007,0,.82,.025,true)
      for(let i=0;i<9;i++) {
        const a=tau*i/9
        b.blob(cream,.78*Math.cos(a),-.42,.78*Math.sin(a),.289,.207,.289)
      }
      b.star(lemon,0,-.51,.998,.164)
      break
    case 'ring':
      b.hoop(gold,0,0,0,1,.115)
      for(let i=0;i<8;i++) {
        const a=tau*i/8
        b.blob(i%2?cream:rose,Math.sin(a),Math.cos(a),0,.133)
      }
      b.star(lemon,0,1,.108,.24)
      break
    case 'balloon':
      b.blob(c,0,.058,0,.43,.524,.43)
      b.disc(c,0,-.46,0,.04,.12,.114)
      b.blob(white,-.2,.287,.337,.063,.11,.04,-.43)
      b.star(cream,.054,.037,.42,.129)
      break
    case 'fruit':
    case 'note':
      b.blob(kind==='fruit'?gold:c,0,-.054,0,.492,.466,.456)
      sprout(b,0,.365,0)
      b.blob(cream,-.24,.197,.313,.084,.11,.043,-.55)
      if(kind==='fruit') {
        b.hoop(lemon,0,-.068,0,.473,.043,true)
        b.star(cream,0,-.05,.49,.22)
      } else {
        b.blob(plum,-.058,-.15,.45,.13,.09,.045,.38)
        b.box(plum,.035,.004,.45,.062,.34,.05)
        b.blob(plum,.112,.129,.45,.115,.057,.035,-.48)
      }
      break
    case 'basket':
      b.disc(wood,0,-.127,0,.51,.59,.36)
      for(let i=0;i<4;i++) b.hoop(i===3?rose:peach,0,-.307+i*.154,0,.395+i*.038,.056,true)
      b.hoop(wood,0,.1,0,.426,.054)
      b.star(lemon,0,-.116,.467,.16)
      break
    case 'enemy':
      b.box(c,0,.035,0,.86,.676,.692,.162)
      b.box(cream,0,.053,.324,.7,.403,.115,.055)
      b.disc(wood,0,.415,0,.048,.213)
      for(const s of [-1,1]) {
        b.blob(plum,s*.15,.069,.387,.056,.089,.042)
        b.hoop(gold,s*.1,.546,0,.098,.039)
        b.blob(plum,s*.234,-.339,0,.135,.155,.224)
        b.blob(gold,s*.43,0,0,.113,.181,.142)
      }
      b.blob(rose,0,-.004,.393,.057,.032,.036)
      break
    default: b.star(gold,0,0,0,.5)
  }
  const group=b.finish()
  group.children.forEach(m=>m.castShadow=true)
  return group
}

function cloud(b:Clay,x:number,y:number,z:number,s:number) {
  b.blob(white,x,y,z,s,s*.42,s*.54)
  b.blob(white,x-.23*s,y+.24*s,z,s*.5,s*.5,s*.49)
  b.blob(white,x+.37*s,y+.16*s,z,s*.34)
}

function attic(b:Clay,trophies:boolean[],decor:boolean) {
  b.box(wood,0,-.36,0,12.56,.56,10.76,.22)
  for(let i=0;i<14;i++) b.box([0xffd3ae,0xffcbab,0xffd6bc][i%3],0,-.095,(i-6.5)*.754,12.32,.19,.75,.055)
  b.box(pink,0,2.68,-5.49,12.58,5.54,.38,.15)
  for(let i=-9;i<=9;i++) b.box(0xffcccf,i*.65,2.78,-5.3,.29,5.17,.04,0)
  b.box(cream,0,.31,-5.21,12.48,.63,.19)
  b.box(peach,0,.64,-5.15,12.44,.14,.26)
  for(const s of [-1,1]) {
    b.box(wood,6.08*s,1.06,-.05,.32,2.24,10.56,.13)
    b.box(pink,6.04*s,1.02,0,.38,2.13,10.47,.12)
    b.box(cream,6.04*s,2.09,0,.5,.19,10.61,.09)
    b.box(wood,s*6,2.67,-5.21,.39,5.52,.43,.11)
    b.box(wood,s*4.81,4.99,-5.07,3.19,.34,.38,.07,0,0,s*-.455)
  }
  // Round skylight and strings of bunting framing the machines.
  b.disc(0x96defc,0,3.76,-5.24,1.32,.15,1.32,pi/2)
  b.hoop(wood,0,3.76,-5.16,1.42,.17)
  b.hoop(cream,0,3.76,-5.01,1.33,.104)
  b.blob(lemon,.45,4.27,-5.109,.31,.31,.047)
  cloud(b,-.39,3.37,-5.088,.61)
  b.box(cream,0,3.76,-4.91,.11,2.66,.13)
  b.box(cream,0,3.76,-4.91,2.66,.11,.13)
  for(const s of [-1,1]) {
    for(let i=0;i<8;i++) {
      const a=(i+.5)/8
      const x=s*(1.54+4.42*a), y=4.56-.76*Math.sin(pi*a)
      const angle=-s*.5*Math.cos(pi*a)
      b.box(wood,x,y,-5.057,.64,.055,.06,.014,0,0,angle)
      b.add(new T.ConeGeometry(.308,.524,3),[teal,cream,gold,rose,lilac][i%5],x,y-.22,-5.05,pi,0,angle*.5)
      b.blob(lemon,x,y,-4.965,.081)
    }
  }
  b.box(rose,0,.015,1.23,8.42,.056,5.44,.3)
  b.box(0xffaab8,0,.045,1.23,8.23,.046,5.26,.23)
  for(const s of [-1,1]) for(let i=-12;i<=12;i++) {
    b.box(cream,i*.313,.077,1.23+s*2.44,.183,.017,.052,0)
    b.box(cream,i*.314,.023,1.23+s*2.8,.12,.04,.23,.017)
  }
  for(const s of [-1,1]) {
    b.star(cream,s*3.48,.074,2.93,.32,true)
    b.star(lemon,s*3.02,.074,3.18,.149,true)
  }
  // Three stepped trophy plinths along the right-hand wall.
  for(let i=0;i<3;i++) {
    const z=-.91+i*1.16, h=1.21-i*.257
    b.box(wood,5.36,h/2,z,1.08,h,1.13,.095)
    b.box(cream,5.36,h,z,1.11,.148,1.15,.068)
    b.disc(colors[i],5.36,h+.079,z,.402,.034)
    if(trophies[i]) cup(b,5.36,h+.1,z,i)
    else b.star(cream,5.36,h+.102,z,.268,true)
  }
  b.disc(peach,-5.24,.396,-.65,.568,.79,.392)
  b.hoop(cream,-5.24,.77,-.65,.535,.09,true)
  for(let i=-2;i<=2;i++) b.blob(i%2?teal:mint,-5.24+i*.211,1.49-.182*Math.abs(i),-.65+i*.106,.241,.805,.243,-i*.52)
  if(decor) {
    for(const s of [-1,1]) for(let i=0;i<3;i++) {
      const x=s*(5.01+i*.28), y=1.47+i*.316, z=3.98-i*.51
      b.disc(cream,x,y/2,z,.017,y)
      b.blob(colors[i],x,y,z,.353,.455,.353)
      b.star(lemon,x,y,z+.347,.145)
    }
  }
}

function garden(b:Clay) {
  b.disc(wood,0,-.46,0,6.48,.76,6.14)
  b.disc(0xa3e393,0,-.119,0,6.47,.237)
  b.hoop(cream,0,.001,0,6,.044,true)
  b.hoop(teal,0,-.144,0,6.377,.164,true)
  for(let i=0;i<36;i++) {
    const a=tau*i/36, x=Math.cos(a), z=Math.sin(a)
    if(i%3===0) {
      b.blob(mint,x*6.68,.065,z*6.68,.556,.399,.57)
      b.blob(teal,x*7.03,.002,z*7.03,.465,.25,.48)
    }
    for(let j=0;j<5;j++) b.blob(i%2?white:pink,6.243*x+.112*Math.cos(tau*j/5),.045,6.243*z+.112*Math.sin(tau*j/5),.094,.055,.094)
    b.blob(gold,x*6.243,.102,z*6.243,.076)
  }
  for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++)
    b.box([rose,pink,cream][Math.abs(i%2)+Math.abs(j%2)],i*.58,.013,j*.58,.581,.026,.581,0)
  for(let i=-7;i<=7;i++) {
    const z=-Math.sqrt(49-i*i*.49)
    b.box(cream,i*.7,.46,z,.43,1.15,.149,.072)
    b.box(peach,i*.7,.498,z-.138,.97,.236,.11)
  }
}

function concert(b:Clay) {
  b.box(plum,0,-.351,-4,12,.66,19,.29)
  b.box(0x9c78cc,0,-.079,-4,11.89,.157,18.88,.076)
  b.box(plum,0,2.21,-13.68,12,4.6,.51,.22)
  for(let i=-10;i<=10;i++) {
    const h=1.18+Math.cos(i*1.6)*.81
    b.box(colors[Math.abs(i)%3],i*.533,1.23,-13.33,.33,h,.149)
  }
  for(const s of [-1,1]) {
    b.hoop(gold,s*3.32,3.144,-13.31,.71,.068)
    b.star(lemon,s*3.32,3.144,-13.269,.51)
    for(let i=0;i<16;i++) {
      b.box(colors[i%3],s*5.62,.023,4-i*1.12,.36,.106,.894)
    }
    for(const z of [-10,-5,2.52]) {
      const x=s*4.93
      b.box(plum,x,1.137,z,1.73,2.29,1.18,.181)
      for(const y of [.686,1.711]) {
        const r=y>1?.32:.549
        b.disc(0x423564,x,y,z+.57,r,.143,r,pi/2)
        b.hoop(y>1?mint:rose,x,y,z+.666,r,.063)
        b.blob(lilac,x,y,z+.646,r*.485,r*.485,.154)
      }
      b.blob(lemon,x,2.29,z,.288,.22,.288)
    }
  }
  b.star(lemon,0,3.31,-13.31,.881)
}

export function scenery(mode:number,trophies:boolean[],decor:boolean):T.Group {
  const b=new Clay()
  if(mode===0) attic(b,trophies,decor)
  else if(mode===1) {
    for(let i=0;i<33;i++) {
      const a=i*2.4, r=5+i%7
      cloud(b,Math.cos(a)*r,-3-i%4,Math.sin(a)*r-13*Math.floor(i/18),1+i%3*.49)
    }
  } else if(mode===2) garden(b)
  else concert(b)
  return b.finish()
}
