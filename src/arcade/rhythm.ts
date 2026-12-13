import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {Judge,type Note} from './judge';

export const laneX=(i:number)=>(i-1.5)*1.92;
export const line=3.7;
export class Highway {
  judge:Judge;
  private heads:T.InstancedMesh;
  private tails:T.InstancedMesh;
  private dummy=new T.Object3D();
  private pads:T.MeshStandardMaterial[]=[];
  private colors=[0xff638b,0x6ef1ca,0xffd256,0xb499ff].map(c=>new T.Color(c));
  constructor(stage:T.Group,notes:readonly Note[],emit:(i:number,g:number,ms:number)=>void){
    this.judge=new Judge(notes,emit);
    const block=(x:number,z:number,w:number,l:number,color:number,y:number)=>{
      const m=new T.MeshStandardMaterial({color,roughness:.62});
      const b=new T.Mesh(new RoundedBoxGeometry(w,.09,l,2,.045),m);
      b.position.set(x,y,z);stage.add(b);return m;
    };
    for(let i=0;i<4;i++){
      const x=laneX(i);
      block(x,-4,1.89,18,i%2?0x634971:0x53385e,.22);
      const pad=block(x,line,1.81,.98,this.colors[i].getHex(),.32);
      pad.emissive.copy(this.colors[i]);this.pads.push(pad);
      block(x,line,1.77,.075,0xfff6dc,.38);
    }
    for(let j=0;j<=4;j++)block(laneX(j)-.96,-4,.04,18,0xffcbdf,.31);
    const pool=(geo:T.BufferGeometry)=>{
      const m=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:.35}),96);
      m.frustumCulled=false;m.count=0;stage.add(m);return m;
    };
    this.heads=pool(new RoundedBoxGeometry(1.7,.36,.6,3,.16));
    this.tails=pool(new RoundedBoxGeometry(.78,.13,1,2,.06));
  }
  render(now:number,speed:number,pressed:boolean[]){
    const draw=(m:T.InstancedMesh,i:number,z:number,h:number,len:number)=>{
      const d=this.dummy;
      d.position.set(laneX(i),h,z);d.scale.z=len;d.updateMatrix();
      m.setMatrixAt(m.count,d.matrix);m.setColorAt(m.count++,this.colors[i]);
    };
    this.heads.count=this.tails.count=0;
    const j=this.judge;
    for(let i=0;i<4;i++){
      j.expire(i,now);
      this.pads[i].emissiveIntensity=pressed[i]?1.7:.14;
      const notes=j.lanes[i];
      for(let k=j.indices[i];k<notes.length;k++){
        const n=notes[k];
        const distance=(n.time-now)*9*speed;
        if(distance>16)break;
        const z=j.holds[i]&&k===j.indices[i]?line:line-distance;
        if(n.end!==undefined){
          const end=Math.max(-12.3,line-(n.end-now)*9*speed);
          if(end<z)draw(this.tails,i,(z+end)/2,.49,z-end);
          draw(this.heads,i,end,.65,.55);
        }
        draw(this.heads,i,z,.65,1);
      }
    }
    for(const m of [this.heads,this.tails]){
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
  }
}
