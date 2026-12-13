import * as T from 'three';
import type { Place } from './landscape';

interface Ride {
  x: number;
  z: number;
  label: string;
  duration: number;
  update(time: number, progress: number | null): void;
  seat(index: number, progress: number, out: T.Vector3): number;
}

const tau = Math.PI * 2;
const smooth = (p:number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0,p)))) / 2;
const lane = (i:number) => (i-1)*1.45;
const colors = [0xff697b,0x39bfc4,0xa088ef];
const cream=0xfff6dc, gold=0xffbb39, wood=0xa46142, mint=0x269b9a;

export function makeRides(scene:T.Scene, place:Place): Ride[] {
  const box = new T.BoxGeometry();
  const tube = new T.CylinderGeometry(1,1,1,16);
  const ball = new T.SphereGeometry(1,12,8);
  const paint = new T.MeshStandardMaterial({roughness:.73});
  // Keep parts on the same moving frame in a single draw per geometry.
  const batches = new Map<T.Group,Map<T.BufferGeometry,{matrix:T.Matrix4,color:number}[]>>();
  function group(parent:T.Object3D,x=0,y=0,z=0) {
    const g=new T.Group();
    parent.add(g);
    g.position.set(x,y,z);
    return g;
  }
  function part(g:T.Group,geo:T.BufferGeometry,color:number,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0) {
    if (!batches.has(g)) batches.set(g,new Map());
    const items=batches.get(g)!;
    if (!items.has(geo)) items.set(geo,[]);
    const matrix = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz));
    matrix.scale(new T.Vector3(w,h,d)).setPosition(x,y,z);
    items.get(geo)!.push({matrix,color});
  }
  function build(x:number):Ride {
    const z=-6;
    const base=group(scene,x,0,z);
    const ride={x,z};
    const row=[0,1,2];
    const sides=[-1,1];
    const pole=(x:number,z:number,h:number,c:number,r=.1)=>{
      part(base,tube,c,x,h/2,z,r,h,r);
      part(base,tube,cream,x,.13,z,r*1.5,.26,r*1.5);
      part(base,ball,gold,x,h,z,r*1.35,r*1.35,r*1.35);
    };
    part(base,tube,place==='fair'?0xf9ac99:0x93c664,0,.012,0,2.85,.024,2.8);

    if(place==='mountain' && x<0) {
      part(base,tube,wood,0,2,-.95,.44,4,.44);
      for(const s of sides) {
        part(base,tube,wood,s*.83,1.6,-.65,.17,2.35,.17,.24,0,-s*.91);
        part(base,ball,0x52b76f,s*1.12,4.26,-.83,1.42,.93,1.23);
        part(base,ball,0x90ce61,s*1.64,4.28,-.16,.92,.68,.81);
        for(let j=0;j<3;j++) part(base,ball,0xff9254,s*(.86+.52*j),4.03+.27*(j%2),.55,.13,.15,.13);
      }
      part(base,ball,0x75c252,0,4.92,-.8,1.53,1.14,1.32);
      for(let j=0;j<8;j++) part(base,box,j%2?0xd29158:0xe3a767,0,1.91,-.97+j*.29,4.48,.17,.28);
      for(const s of sides) part(base,tube,wood,s*.38,.96,1.37,.062,2.18,.062,-.3);
      for(let j=0;j<6;j++) part(base,box,0xf4bb78,0,.23+j*.31,1.61-j*.095,.82,.087,.14);
      part(base,tube,wood,0,2.18,.4,.2,4.72,.2,0,0,Math.PI/2);
      for(const s of sides) part(base,ball,0xffce88,s*2.36,2.18,.4,.02,.155,.155);
      return {...ride,label:'나뭇가지에 앉기',duration:7,update(){},
        seat(i,p,out){
          out.set(x+lane(i),2.38,z+.4);
          return (1-i)*.23+Math.sin(p*tau*2+i)*.32;
        }};
    }

    if(place==='mountain') {
      const height=(d:number)=>3.34-.39*d;
      for(const s of sides) {
        const d=s*2.15,h=height(d);
        for(const side of sides) pole(side*1.82,d,h,wood,.14);
        part(base,box,0xe0a168,0,h,d,4.04,.23,.23);
        for(let j=-3;j<=3;j++) part(base,box,colors[(j+3)%3],j*.49,h+.15,d,.27,.26,.11,0,0,.78);
      }
      const travel=(i:number,p:number)=>-1.8+3.6*smooth((p-i*.045)/.91);
      const carts=row.map(i=>{
        part(base,tube,0x456778,lane(i),3.34,0,.035,4.62,.035,Math.PI/2+Math.atan(.39));
        const g=group(base,lane(i));
        part(g,ball,colors[i],0,0,0,.19,.18,.23);
        for(const s of sides) part(g,tube,gold,s*.28,-.88,0,.032,1.88,.032,0,0,s*.3);
        part(g,box,colors[i],0,-1.84,0,1.22,.14,.8);
        return g;
      });
      return {...ride,label:'짚라인 타기',duration:4,
        update(_,p){carts.forEach((g,i)=>{const d=travel(i,p??0);g.position.set(lane(i),height(d),d)})},
        seat(i,p,out){const d=travel(i,p);out.set(x+lane(i),height(d)-1.77,z+d);return 0}};
    }

    if(place==='park' && x<0) {
      const level=(d:number)=>.2+1.86*(1-smooth((d+1.18)/3.12));
      for(const s of sides) {
        pole(s*1.87,-1.58,2.76,mint);
        part(base,box,mint,s*.46,1,-1.87,.085,2.25,.085,.36);
      }
      for(let j=0;j<6;j++) part(base,box,gold,0,.24+.31*j,-2.19+.12*j,.98,.11,.24);
      part(base,box,cream,0,1.97,-1.48,4.32,.18,.64);
      for(let j=0;j<16;j++) {
        const d=-1.18+j*.2,y=level(d),dy=level(d+.2)-y;
        const angle=Math.atan2(-dy,.2),length=Math.hypot(.2,dy)+.036;
        for(const i of row) part(base,box,colors[i],lane(i),y+dy/2-.07,d+.1,1.45,.14,length,angle);
        for(let k=0;k<4;k++) part(base,box,cream,(k-1.5)*1.45,y+dy/2+.07,d+.1,.105,.28,length+.04,angle);
      }
      return {...ride,label:'미끄럼틀 타기',duration:3.6,update(){},
        seat(i,p,out){
          const d=-1.49+3.48*smooth((p-i*.09)/.82);
          out.set(x+lane(i),level(d)+.014,z+d);return 0;
        }};
    }

    if(place==='park') {
      const h=3.35,r=2.69;
      for(const s of sides) {
        for(const f of sides) part(base,tube,mint,s*2.26,h/2,f*.66,.11,3.6,.11,-f*.376);
        part(base,ball,gold,s*2.26,h,0,.22,.22,.22);
      }
      part(base,box,mint,0,h,0,4.66,.21,.24);
      const swings=row.map(i=>{
        const g=group(base,lane(i),h);
        for(const s of sides) {
          part(g,tube,gold,s*.57,-r/2,0,.034,r,.034);
          part(g,ball,cream,s*.57,0,0,.12,.14,.15);
        }
        part(g,box,colors[i],0,-r-.07,0,1.28,.14,.84);
        return g;
      });
      const angle=(i:number,p:number)=>.78*Math.sin(p*tau*3+i*.62)*Math.sin(p*Math.PI);
      return {...ride,label:'그네 타기',duration:9,
        update(t,p){swings.forEach((g,i)=>g.rotation.x=p===null ? .045*Math.sin(t*2+i):angle(i,p))},
        seat(i,p,out){
          const a=angle(i,p);
          out.set(x+lane(i),h-r*Math.cos(a),z-r*Math.sin(a));return 0;
        }};
    }

    if(x<0) {
      part(base,tube,colors[0],0,.15,0,2.6,.3,2.6);
      part(base,tube,cream,0,.32,0,2.53,.08,2.53);
      part(base,tube,gold,0,1.88,0,.33,3.2,.33);
      const rotor=group(base);
      const roof=new T.CylinderGeometry(.11,2.7,1.12,4,1,false,0,tau/12);
      for(let j=0;j<12;j++) {
        const a=j*tau/12,b=a+tau/24;
        part(rotor,roof,j%2?cream:colors[0],0,3.87,0,1,1,1,0,a);
        part(rotor,ball,gold,2.46*Math.sin(b),3.3,2.46*Math.cos(b),.68,.25,.23,0,b);
      }
      part(rotor,ball,gold,0,4.48,0,.22,.22,.22);
      const horses=row.map(i=>{
        const frame=group(rotor);
        frame.rotation.y=i*tau/3;
        part(frame,tube,gold,0,1.89,1.16,.055,3.08,.055);
        const g=group(frame,0,0,1.75);
        part(g,ball,cream,0,0,0,.71,.32,.35);
        part(g,ball,colors[i],0,.22,0,.44,.14,.37);
        part(g,ball,cream,.56,.33,0,.23,.52,.23,0,0,-.36);
        part(g,ball,cream,.8,.69,0,.34,.22,.21);
        part(g,ball,colors[i],.41,.49,0,.16,.42,.23,0,0,-.45);
        part(g,ball,colors[i],-.74,-.04,0,.16,.41,.16,0,0,-.55);
        for(const s of sides) {
          part(g,ball,0x55384a,.82,.74,s*.19,.046,.046,.046);
          part(g,ball,cream,.65,.91,s*.12,.062,.13,.061);
          for(const f of sides) part(g,tube,cream,f*.39,-.32,s*.17,.085,.49,.085,0,0,f*.32);
        }
        return g;
      });
      const turn=(p:number)=>tau*2*smooth(p);
      const bob=(i:number,p:number)=>1.15+.18*Math.sin(p*tau*4+i*tau/3);
      return {...ride,label:'회전목마 타기',duration:11,
        update(_,p){rotor.rotation.y=turn(p??0);horses.forEach((g,i)=>g.position.y=bob(i,p??0))},
        seat(i,p,out){
          const a=turn(p)+i*tau/3;
          out.set(x+1.75*Math.sin(a),bob(i,p)+.36,z+1.75*Math.cos(a));return a+Math.PI/2;
        }};
    }

    part(base,box,mint,0,3,-.75,1.25,6,.45);
    for(const s of sides) pole(s*.64,-.49,6.14,gold,.12);
    for(let j=0;j<11;j++) part(base,box,cream,0,.45+j*.5,-.5,.86,.12,.1,0,0,j%2?.46:-.46);
    part(base,box,colors[0],0,6.25,-.65,2.14,.47,.92);
    for(let j=-2;j<=2;j++) part(base,ball,cream,j*.41,6.25,-.16,.12,.12,.12);
    part(base,ball,gold,0,6.66,-.65,.34,.34,.34);
    const lift=group(base);
    part(lift,box,gold,0,-.15,.21,4.54,.22,1.24);
    for(const i of row) {
      part(lift,box,colors[i],lane(i),.51,-.29,1.34,1.32,.2);
      part(lift,box,colors[i],lane(i),-.05,.33,1.33,.1,.97);
      for(const s of sides) part(lift,box,cream,lane(i)+s*.61,.2,.29,.1,.43,.86);
    }
    const height=(p:number)=>.41+4.18*smooth(p/.52)-4.18*smooth((p-.65)/.15)
      +.61*Math.sin(Math.PI*smooth((p-.8)/.2));
    return {...ride,label:'자이로드롭 타기',duration:7,
      update(_,p){lift.position.y=height(p??0)},
      seat(i,p,out){out.set(x+lane(i),height(p),z+.39);return (1-i)*.12}};
  }

  const rides=[build(-10),build(10)];
  for(const [g,items] of batches) {
    for(const [geo,parts] of items) {
      const mesh=new T.InstancedMesh(geo,paint,parts.length);
      parts.forEach(({matrix,color},i)=>{
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,new T.Color(color));
      });
      g.add(mesh);
    }
  }
  batches.clear();
  for(const ride of rides) ride.update(0,null);
  return rides;
}
