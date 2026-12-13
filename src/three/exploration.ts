import * as T from 'three';
import type { Place } from './landscape';
import { gates, stars, starId, nextPlace, destinations, type Trip } from './trip';

const tau=2*Math.PI;
export function exploration(scene:T.Scene,p:Place,trip:()=>Trip) {
  const star=new T.Shape();
  for(let i=0;i<10;i++){
    const a=i*tau/10, r=i%2?.22:.44;
    const x=Math.sin(a)*r,y=Math.cos(a)*r;
    if(i)star.lineTo(x,y);else star.moveTo(x,y);
  }
  star.closePath();
  const geom=new T.ExtrudeGeometry(star,{depth:.1,bevelThickness:.05,bevelSize:.04,bevelSegments:2});
  geom.center();
  const gold=new T.MeshStandardMaterial({color:0xffcf27,emissive:0xff7f0c,emissiveIntensity:.52,metalness:.23});
  const coins=stars.map(([x,z],i)=>{
    const mesh=new T.Mesh(geom,gold);
    mesh.position.set(x,1,z);
    mesh.visible=!trip().found.includes(starId(p,i));
    scene.add(mesh);
    return mesh;
  });
  const labels:T.Sprite[]=[];
  const doors=gates.map(([x,z],i)=>{
    const c=i?0x885bf8:0x169fa7;
    const ring=new T.Mesh(new T.TorusGeometry(1.8,.17,10,48),new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.4}));
    ring.position.set(x,1.55,z);ring.rotation.y=i?-.96:.96;
    const inside=new T.Mesh(new T.CircleGeometry(1.7,42),new T.MeshBasicMaterial({color:c,opacity:.4,transparent:true,side:T.DoubleSide,depthWrite:false}));
    ring.add(inside);
    const dots=new T.Group();
    const orb=new T.SphereGeometry(.11,8,6),mat=new T.MeshBasicMaterial({color:0xfff8a9});
    for(let j=0;j<16;j++){
      const m=new T.Mesh(orb,mat);m.position.set(Math.cos(j*tau/16)*1.8,Math.sin(j*tau/16)*1.8,.13);dots.add(m);
    }
    ring.add(dots);scene.add(ring);
    const sign=document.createElement('canvas');sign.width=320;sign.height=90;
    const ctx=sign.getContext('2d')!;
    ctx.fillStyle=i?'#6640b6':'#126970';ctx.beginPath();ctx.roundRect(3,4,314,82,40);ctx.fill();
    ctx.font='bold 39px sans-serif';ctx.fillStyle='white';ctx.textAlign='center';
    ctx.fillText(destinations[nextPlace(p,i)].name+' →',160,58);
    const map=new T.CanvasTexture(sign);map.colorSpace=T.SRGBColorSpace;
    const label=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}));
    label.position.set(x,4.15,z);label.scale.set(3.85,1.08,1);scene.add(label);labels.push(label);
    return dots;
  });
  const particles=(n:number,size:number,color:number)=>{
    const g=new T.BufferGeometry();
    const pos=new T.BufferAttribute(new Float32Array(n*3),3);
    g.setAttribute('position',pos);
    const mat=new T.PointsMaterial({color,size,transparent:true,depthWrite:false});
    const obj=new T.Points(g,mat);obj.frustumCulled=false;scene.add(obj);
    return {pos,obj,mat};
  };
  const weather=particles(670,.085,0xffffff);
  const sparks=particles(150,.14,0xffffff);
  const trace=particles(30,.12,0xffffff);
  const colors=(n:number)=>new T.BufferAttribute(new Float32Array(n*3),3);
  const rainbow=colors(150),trail=colors(30);
  const rgb=new T.Color();
  for(let i=0;i<150;i++){rgb.setHSL((i*.19)%1,1,.68);rainbow.setXYZ(i,rgb.r,rgb.g,rgb.b);}
  sparks.obj.geometry.setAttribute('color',rainbow);sparks.mat.vertexColors=true;
  trace.obj.geometry.setAttribute('color',trail);trace.mat.vertexColors=true;
  const origin=new T.Vector3();
  let start=-99, fire=false, cursor=0, lastTrail=-1;
  const burst=(x:number,z:number,t:number,high=false)=>{
    origin.set(x,high?4.6:1.3,z);start=t;fire=high;
  };
  function tick(t:number,dt:number,leader:T.Vector3,moving:boolean){
    const {sky,trail:choice}=trip();
    coins.forEach((m,i)=>{m.position.y=1.06+Math.sin(t*3+i)*.16;m.rotation.y=t*1.9+i;});
    doors.forEach(d=>d.rotation.z=t*.42);
    const wet=sky==='rain',dark=sky==='night';
    weather.obj.visible=wet||dark||sky==='snow';
    if(weather.obj.visible){
      weather.mat.size=wet?.048:dark?.062:.11;
      weather.mat.opacity=wet?.65:.9;
      for(let i=0;i<670;i++){
        const x=Math.sin(i*43.1)*23,z=Math.sin(i*7.85)*23;
        const y=dark?9+(i%14):18-((i*.571+t*(wet?11:1.55))%18);
        weather.pos.setXYZ(i,x+(dark?0:Math.sin(t+i)*.75),y,z);
      }
      weather.pos.needsUpdate=true;
    }
    const age=t-start;
    sparks.obj.visible=age<(fire?3.5:1);
    if(sparks.obj.visible){
      for(let i=0;i<150;i++){
        const u=fire?(age+(i%3)*.43)%1.3:age;
        const r=u*(fire?3.3:1.7)*(1+i%8/8);
        sparks.pos.setXYZ(i,origin.x+Math.cos(i*8)*r,
          origin.y+u*(fire?5:3)+Math.sin(i*29)*r-5*u*u,origin.z+Math.sin(i*13)*r);
      }
      sparks.mat.opacity=Math.min(1,(fire?3.5:1)-age)*1.0;sparks.pos.needsUpdate=true;
    }
    trace.obj.visible=choice>0;
    if(choice>0){
      if(lastTrail!==choice){
        for(let i=0;i<30;i++){
          if(choice===2)rgb.setHSL(i/30,1,.64);else rgb.setHex(choice===1?0xff82bf:0xffd441);
          trail.setXYZ(i,rgb.r,rgb.g,rgb.b);trace.pos.setXYZ(i,0,-20,0);
        }
        trail.needsUpdate=true;lastTrail=choice;
      }
      for(let i=0;i<30;i++)trace.pos.setY(i,trace.pos.getY(i)-dt*.92);
      if(moving){
        trace.pos.setXYZ(cursor,leader.x+Math.sin(cursor*7)*.39,leader.y+.51,leader.z);
        cursor=(cursor+1)%30;
      }
      trace.pos.needsUpdate=true;
    }
  }
  return {coins,tick,burst,dispose:()=>{
    labels.forEach(l=>{l.material.map?.dispose();l.material.dispose();});
    for(const {obj,mat} of [weather,sparks,trace]){obj.geometry.dispose();mat.dispose();}
  }};
}
