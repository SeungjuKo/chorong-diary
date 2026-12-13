import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {closet,colors,type Outfit} from './closet.ts';

const gold='#ffba30',white='#fff6e5',dark='#473353',red='#fa395a';
const {PI,sin,cos}=Math;
type DogSize={width:number;height:number;span:number;chest:number;chestHeight:number};
// Model-space millimetres relative to each animated bone. Bake each attachment into a single draw.
function ornament(base:T.Object3D,name:string,x:number,y:number,z:number,paint:string){
  const node=new T.Group();
  (base.getObjectByName(name)??base).add(node);
  node.position.set(x/1000,y/1000,z/1000);node.scale.setScalar(.001);
  const parts:T.BufferGeometry[]=[];
  const trim=paint===white?gold:white;
  function add(g:T.BufferGeometry,c:string,x:number,y:number,z:number,a=0){
    if(g.index){const src=g;g=g.toNonIndexed();src.dispose();}
    g.deleteAttribute('uv');g.rotateZ(a);g.translate(x,y,z);
    const rgb=new T.Color(c),buf=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<buf.length;i+=3)rgb.toArray(buf,i);
    g.setAttribute('color',new T.BufferAttribute(buf,3));parts.push(g);
  }
  function ball(x:number,y:number,z:number,w:number,h=w,d=w,c=paint,a=0){
    add(new T.SphereGeometry(1,16,12).scale(w,h,d),c,x,y,z,a);
  }
  function tube(x:number,y:number,z:number,r:number,h:number,c=paint,b=r){
    add(new T.CylinderGeometry(r,b,h,24),c,x,y,z);
  }
  function loop(x:number,y:number,z:number,r:number,t:number,c=paint,flat=false){
    add(new T.TorusGeometry(r,t,7,32).rotateX(flat?PI/2:0),c,x,y,z);
  }
  function jewel(k:number,x:number,y:number,z:number,r:number,c=paint){
    if(k===2){
      for(let j=0;j<6;j++)ball(x+cos(j*PI/3)*r*.63,y+sin(j*PI/3)*r*.63,z,r*.42,r*.42,r*.27,c);
      ball(x,y,z+r*.21,r*.4,r*.4,r*.32,gold);return;
    }
    const s=new T.Shape();
    if(k===1){
      s.moveTo(0,-r*.86);s.bezierCurveTo(-r*2,r*.5,-r*.52,r*1.4,0,r*.49);
      s.bezierCurveTo(r*.52,r*1.4,r*2,r*.5,0,-r*.86);
    }else for(let j=0;j<10;j++){
      const a=j*PI/5,d=j%2?r*.49:r;
      if(j)s.lineTo(sin(a)*d,cos(a)*d);else s.moveTo(0,d);
    }
    s.closePath();add(new T.ExtrudeGeometry(s,{depth:r*.18,bevelThickness:r*.06,bevelSize:r*.06,bevelSegments:2}),c,x,y,z);
  }
  function bow(x:number,y:number,z:number,r:number){
    for(const s of [-1,1]){
      ball(x+s*r*.59,y,z,r*.6,r*.49,r*.31,paint,s*.22);
      ball(x+s*r*.34,y-r*.46,z-3,r*.25,r*.55,r*.12,paint,s*.4);
    }
    ball(x,y,z+r*.23,r*.31,r*.31,r*.3,gold);
  }
  function seam(points:T.Vector3[],radius:number,c=trim,closed=false){
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points,closed),closed?48:20,radius,7,closed),c,0,0,0);
  }
  function dogTop({width,height,span,chest,chestHeight}:DogSize,n:number){
    // A knit panel follows the horizontal ribcage and ends before the hind legs.
    const w=width+.72,h=height+.72,d=span+12.72;
    const hem=-span*(n===7?1:.62);
    function section(z:number,thickness:number,color:string,flare=0){
      const scale=Math.sqrt(1-(z/d)**2)+flare;
      seam(Array.from({length:32},(_,i)=>{
        const a=i*PI/16;
        return new T.Vector3(w*scale*sin(a),h*scale*cos(a),z);
      }),thickness,color,true);
    }
    const angle=Math.acos(hem/d);
    add(new T.SphereGeometry(1,48,28,0,2*PI,0,angle).rotateX(PI/2).scale(w,h,d),paint,0,0,0);
    add(new T.SphereGeometry(1,40,28).scale(w,chestHeight+.66,chest+.72).rotateX(.18),paint,0,6,span);
    section(hem,.8,trim);
    section(hem+2,.38,trim);
    const front=span+chest+.72;
    function bib(x:number,y:number){
      return new T.Vector3(x,y,span+.18*(y-6)+(chest+.72)*Math.sqrt(Math.max(0,1-(x/w)**2-((y-6)/chestHeight)**2))+.35);
    }
    const accent=new T.Color(paint).multiplyScalar(.55).getStyle();
    if(n===0||n===4){
      for(const side of [-1,1]){
        seam([bib(side*9,10),bib(side*7,5),bib(side*6,1)],1.35);
        ball(...bib(side*6,1).toArray(),1.1,1.1,1.1,gold);
      }
      if(!n)ball(0,-2,front-.6,4,3,1.2,trim);
      else jewel(2,0,1,front,3.9,trim);
    }
    if(n===1||n===3){
      seam([bib(-9,8),bib(-5,4),bib(0,1),bib(5,4),bib(9,8)],n===1?1.6:.8);
      seam([bib(0,1),bib(0,-3),bib(0,-7)],.48,accent);
      for(const y of [-1,-4,-7])ball(...bib(0,y).toArray(),.96,.96,.88,gold);
    }
    if(n===2)jewel(1,0,.8,front,4.6,trim);
    if(n===5)for(const z of [-4,0,4])section(z,1.02,trim);
    if(n===6)for(const side of [-1,1])jewel(0,side*4,side*2+1,front-.4,2.8,trim);
    if(n===7){
      section(hem+5,1.45,trim);
      bow(0,2,front+.3,4);
      for(let j=-4;j<=4;j++){
        const a=j*.32;
        ball(sin(a)*w*.88,cos(a)*h*.88,hem,3.2,3.2,3.5,j%2?paint:trim);
      }
    }
    // Back emblems follow the spine and remain visible from above during walks.
    if(n===0||n===3)for(const s of [-1,1]){
      seam([new T.Vector3(s*w*.55,h*.83,0),new T.Vector3(s*w*.55,h*.80,7),new T.Vector3(s*w*.55,h*.74,span*.74)],1.1);
    }
    if(n===2||n===4||n===6){
      const first=parts.length;
      jewel(n===2?1:n===4?2:0,0,0,0,5,trim);
      for(const g of parts.slice(first))g.rotateX(-PI/2).translate(0,h+.18,0);
    }
  }
  function vest(n:number){
    // Cross sections follow the tapered chest and forward-shifted neck of parrot.glb.
    const rows=[[212,161,212,-13],[240,173,223,-8],[280,188,231,0],[320,197,227,9],
      [360,200,226,10],[400,196,221,14],[440,188,207,18],[480,175,192,24],[516,160,182,44]];
    function surface(row:number,a:number){
      const vCut=n===1||n===3?Math.max(0,1-Math.abs(Math.atan2(sin(a),cos(a)))/.87):0;
      const f=row-vCut*2.35*Math.max(0,(row-5)/3);
      const lo=Math.floor(f),hi=Math.ceil(f);
      const [y,w,d,z]=rows[lo].map((v,i)=>T.MathUtils.lerp(v,rows[hi][i],f-lo));
      return new T.Vector3(w*sin(a),y-380,z+d*cos(a));
    }
    const pts:number[]=[];
    for(let j=0;j<rows.length;j++)for(let i=0;i<=40;i++)
      pts.push(...surface(j,2*PI*i/40).toArray());
    const geo=new T.BufferGeometry(),indices:number[]=[];
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<40;i++){
      const k=j*41+i;indices.push(k,k+1,k+41,k+1,k+42,k+41);
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    geo.setIndex(indices);geo.computeVertexNormals();add(geo,paint,0,0,0);
    for(const index of n===5?[0,2,3,4,8]:[0,8]){
      seam(Array.from({length:40},(_,i)=>surface(index,i*PI/20)),index===8&&n===1?13:7,trim,true);
    }
  }
  function finish(){
    const geo=mergeGeometries(parts)!;
    parts.forEach(p=>p.dispose());
    const piece=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.58}));
    piece.userData.accessory=true;
    node.add(piece);
    return node;
  }
  return {node,dogTop,vest,ball,tube,loop,jewel,bow,finish,trim};
}
export class Wardrobe {
  private nodes:T.Group[][]=[];
  private current:Outfit=[];
  private model:T.Group;
  private fit?:(slot:number,nodes:T.Group[],value:number)=>void;
  private dog?:DogSize;
  constructor(model:T.Group,fit?:Wardrobe['fit'],dog?:DogSize){this.model=model;this.fit=fit;this.dog=dog;}
  dress(look:Outfit){
    look.forEach((value,slot)=>{
      if(this.current[slot]===value)return;
      for(const obj of this.nodes[slot]??[]){
        const mesh=obj.children[0] as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
        mesh.geometry.dispose();mesh.material.dispose();obj.removeFromParent();
      }
      this.current[slot]=value;
      const nodes=this.nodes[slot]=new Array<T.Group>();
      if(value<0){this.fit?.(slot,nodes,value);return;}
      const n=Math.floor(value/10),c=colors[value%10];
      const mount=(bone:string,x:number,y:number,z:number)=>ornament(this.model,bone,x,y,z,c);
      const sides=[-1,1];
      if(slot===0){
        const {ball,tube,loop,jewel,finish,trim}=mount('head',0,138,-22);
        if(n===0){
          tube(0,10,0,96,47,c,82);loop(0,0,0,88,8,gold,true);
          for(let j=0;j<7;j++){
            const a=j*2*PI/7,x=sin(a)*85,z=cos(a)*85;
            tube(x,49,z,3,53,c,28);ball(x,76,z,10,10,10,gold);
          }
          jewel(0,0,23,98,22,gold);
        }else if(n===1){
          ball(-9,16,0,144,52,132,c,.15);ball(-17,74,0,16,10,16,trim);jewel(2,66,14,114,24,trim);
        }else if(n===2||n===5){
          ball(0,0,0,131,74,136);loop(0,-4,0,128,10,trim,true);
          for(const s of sides){
            const h=n===2?85:42;ball(s*73,72,0,38,h,27,c,-s*.3);ball(s*73,72,19,22,h*.72,12,trim,-s*.3);
          }
        }else if(n===3||n===6){
          ball(0,4,0,122,77,124);ball(0,0,n===6?114:0,n===6?111:183,11,n===6?87:178);
          loop(0,18,0,118,9,trim,true);
          if(n===3)jewel(2,84,31,99,28,trim);
          else for(const s of sides)ball(s*18,84,0,22,22,22,red);
        }else{
          if(n===4)ball(0,-5,0,166,12,166);
          tube(0,82,0,3,170,c,105);loop(0,8,0,101,10,trim,true);
          for(let j=0;j<3;j++)jewel(0,(j-1)*18,34+j*41,89-j*25,16,gold);
          ball(0,171,0,22,22,22,trim);
        }
        nodes.push(finish());
      }else if(slot===1||slot===2){
        for(const s of sides){
          if(slot===1&&n===5&&s===-1)continue;
          const {node,ball,loop,jewel,finish,trim}=mount('head',s*107,slot===1?42:-9,slot===1?80:51);
          node.rotation.y=s*.92;
          if(slot===1){
            loop(0,0,0,40,n===3?11:5);
            if(this.fit&&n!==5)ball(-s*48,4,0,13,4,4);
            if([1,2,4].includes(n)){
              if(n===4)ball(0,0,1,39,39,6,dark);else jewel(n===1?1:0,0,0,1,41,dark);
              ball(-11,13,13,10,4,3,white,.55);
            }
            if(n===3)loop(0,0,9,37,3,trim);
            if(n===5)for(let j=0;j<6;j++)ball(18,-44-j*8,0,4,4,4,gold);
            if(n===6)for(const k of sides)ball(s*43,k*20,0,16,27,5,c,-s*k*.59);
            if(n===7)ball(s*33,30,0,11,26,6,c,-s*.62);
          }else{
            if(n===0)ball(0,0,0,28,14,6);
            if(n>=1&&n<=3)jewel(n-1,0,0,0,21);
            if(n===4||n===7)for(let j=-1;j<=1;j++)ball(s*23,j*11,6,n===4?31:17,n===4?2:5,4,c,s*j*.22);
            if(n===5)for(let j=-1;j<=1;j++)jewel(0,j*17,j*j*9,0,j===0?12:7);
            if(n===6)for(let j=-2;j<=2;j++)ball(j*10,j%2*8,1,4);
          }
          nodes.push(finish());
        }
      }else if(slot===3){
        const {loop,ball,bow,jewel,finish,trim}=mount('chest',0,67,23);
        if(n===1||n===5){
          for(let j=0;j<16;j++){
            const a=j*PI/8;
            if(n===1)ball(155*sin(a),-15*cos(a),162*cos(a),15);
            else jewel(2,153*sin(a),-15*cos(a),170*cos(a),29);
          }
        }else{
          loop(0,0,0,163,n===3?28:13,c,true);
          if(n===0||n===7)bow(0,-14,196,51);
          if(n===7)jewel(1,0,-14,211,18,trim);
          if(n===2){ball(0,-36,197,33,32,30,gold);loop(0,-27,197,30,4,trim,true);}
          if(n===3){loop(0,-21,0,163,13,trim,true);ball(62,-73,171,34,88,18,c,.23);}
          if(n===4)jewel(0,0,-48,201,38);
          if(n===6){ball(0,-71,201,26,67,13);ball(0,-15,200,26,23,22,trim);}
        }
        nodes.push(finish());
      }else if(slot===4&&this.dog){
        const {dogTop,finish}=mount('spine',0,0,0);
        dogTop(this.dog,n);
        nodes.push(finish());
      }else if(slot===4){
        const {vest,ball,tube,loop,jewel,finish,trim}=mount('spine',0,0,0);
        vest(n);
        if(n===0||n===4)for(const s of sides){
          ball(s*76,81,203,15,61,18,trim,-s*.18);ball(s*64,51,225,13,13,10,gold);
        }
        if(n===0)ball(0,-32,236,61,43,12,trim);
        if(n===2||n===4)jewel(n===2?1:2,0,1,237,55,trim);
        if(n===3||n===1)for(let i=-1;i<=1;i++)ball(0,i*41-27,236-i*i*3,10,10,9,gold);
        if(n===6)for(let i=-1;i<=1;i++)jewel(0,i*73,i===0?41:-28,236-Math.abs(i)*16,32,trim);
        if(n===7){tube(0,-131,0,204,85,c,224);loop(0,-171,0,223,9,trim,true);}
        nodes.push(finish());
      }else if(slot===5||slot===7){
        for(const s of sides){
          const {ball,loop,jewel,bow,finish,trim,node}=mount((slot===5?'wing_':'foot_')+(s>0?'L':'R'),s*(slot===5?75:0),slot===5?-85:5,slot===5?-38:21);
          if(slot===5){
            node.rotation.y=s*1.23;
            if(n<3)jewel(n===0?0:n===1?2:1,0,0,12,48);
            if(n===3)for(let j=-1;j<=1;j++)ball(0,j*24,9,55,8,9,c,.3);
            if(n===4)for(let j=-2;j<=2;j++)ball(j*18,7*j*j,10,11);
            if(n===5)for(let j=-1;j<=1;j++)ball(j*26,-14,12,18,73,10,c,j*.25);
            if(n===6)bow(0,0,15,42);
            if(n===7){loop(0,0,10,43,8,gold);ball(0,0,14,39,39,21);}
          }else{
            ball(0,0,0,62,37,91);ball(0,-18,0,62,14,94,trim);
            if(n===1||n===6){ball(0,31,-17,59,52,57);loop(0,61,-17,51,9,trim,true);}
            if(n===0)for(let j=0;j<3;j++)ball(0,36,j*16,32,4,6,trim);
            if(n===2)bow(0,38,31,23);
            if(n===3)for(let j=-1;j<=1;j++)ball(j*23,25,55,12,10,14,trim);
            if(n===4||n===6)jewel(n===4?2:0,0,14,89,24,trim);
            if(n===5)for(const j of [-1,1])ball(0,-24,j*42,53,17,18,dark);
            if(n===7)for(const j of [-1,1])ball(j*17,47,13,13,34,11,trim,j*-.25);
          }
          nodes.push(finish());
        }
      }else if(slot===6){
        const {ball,tube,jewel,finish,trim}=mount('spine',0,28,-218);
        if(n===0||n===4){
          ball(0,0,0,145,151,85);ball(0,-42,-72,98,69,34,trim);
          jewel(n===0?0:2,0,33,-96,44,c);
        }else if(n===3){
          tube(0,-71,25,85,351,c,204);ball(0,-232,0,211,25,210,trim);
        }else for(const s of sides){
          if(n===1||n===2||n===7){
            for(let j=0;j<3;j++)ball(s*(193+j*34),123-j*73,-14,n===2?109:51,156-j*21,24,c,-s*(.78+j*.16));
            if(n===7)for(let j=0;j<3;j++)ball(s*(228+j*34),68-j*62,-36,12,56,12,trim,-s*.94);
            if(n===2)ball(s*246,162,-39,54,65,11,trim);
          }else if(n===5){
            ball(s*141,172,0,4,250,4,gold,-s*.62);ball(s*280,390,0,96,117,90,s===1?c:trim);
          }else{
            ball(s*103,0,0,77,161,69);tube(s*103,-132,0,50,62,trim,76);ball(s*103,-207,0,35,62,36,gold);
          }
        }
        nodes.push(finish());
      }else if(slot===8){
        const {ball,loop,jewel,bow,finish,node,trim}=mount('tailTip',0,-181,-144);
        node.rotation.x=-1;
        if(n===0)bow(0,0,0,75);
        if(n>=1&&n<=3)jewel(n===1?0:n===2?1:2,0,0,0,68);
        if(n===4||n===7)for(let i=-2;i<=2;i++){
          ball(i*46,-45+9*i*i,0,32,112,20,c,i*.32);
          if(n===7)ball(i*65,-96+i*i*10,21,16,25,9,trim,i*.32);
        }
        if(n===5)loop(0,0,0,55,12);
        if(n===6){ball(0,0,0,56);loop(0,0,0,54,7,trim,true);}
        nodes.push(finish());
      }else{
        const {loop,ball,jewel,finish}=mount('hips',0,239,0);
        if(n===4)loop(0,508,0,169,14,c,true);
        else for(let i=0;i<9;i++){
          const a=i*PI*2/9,x=389*sin(a),y=410*cos(a)+41;
          if(n<3)jewel(n,x,y,0,24+i%3*7);
          if(n===3)loop(x,y,0,24+i%3*11,5);
          if(n===5)ball(x,y,0,17,35,18,c,-a);
          if(n===6)for(let j=-1;j<=1;j++)ball(x+j*21,y-7*j*j,0,24);
          if(n===7)ball(x,y,0,12,48,14,c,-a);
        }
        nodes.push(finish());
      }
      this.fit?.(slot,nodes,value);
    });
  }
}


export function wearSaved(model:T.Group){
  new Wardrobe(model).dress(closet().look);
}
