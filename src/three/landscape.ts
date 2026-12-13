import * as T from 'three';

export type Place = 'mountain' | 'park' | 'fair';
export const stream = (x: number) => 2.9 + Math.sin(x*.64)*.85;
const tau = 2*Math.PI;

export function landscape(scene:T.Scene, place:Place) {
  const mountain = place==='mountain', fair = place==='fair';
  const sphere = new T.SphereGeometry(1,16,12);
  const cone = new T.CylinderGeometry(.08,1,1,14);
  const cylinder = new T.CylinderGeometry(1,1,1,16);
  const box = new T.BoxGeometry();
  const palette = new Map<number,T.MeshStandardMaterial>();
  const fixed = new T.Group();
  const group = (parent:T.Object3D, x=0,y=0,z=0) => {
    const g=new T.Group(); g.position.set(x,y,z); parent.add(g); return g;
  };
  function shape(g:T.Object3D,geo:T.BufferGeometry,c:number,x:number,y:number,z:number,w=1,h=1,d=1) {
    if (!palette.has(c)) palette.set(c,new T.MeshStandardMaterial({color:c, roughness:.82}));
    const m=new T.Mesh(geo,palette.get(c)!);
    m.position.set(x,y,z); m.scale.set(w,h,d); g.add(m); return m;
  }
  const oval=(c:number,x:number,y:number,z:number,w:number,h:number,d=w,g:T.Object3D=fixed)=>shape(g,sphere,c,x,y,z,w,h,d);
  const block=(c:number,x:number,y:number,z:number,w:number,h:number,d:number,g:T.Object3D=fixed)=>shape(g,box,c,x,y,z,w,h,d);
  const shadow=(x:number,z:number,r:number)=> oval(fair?0xd19b94:0x85b766,x,.005,z,r,.022,r*.66);
  let seed=1789;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  block(fair?0xffdfbd:mountain?0xb9de7b:0xc3e682,0,-.22,3,48,.44,25);
  for(let i=-4;i<=4;i++){
    const x=i*3.1;
    oval(fair?0xe3abd1:mountain?0x75bbb0:0x89cba0,x,-.45,-9.7,3.4,1.5+rand()*2,2.2);
    if(mountain){
      const tall=3+rand()*2;
      shape(fixed,cone,0x559f94,x,-.1,-9,3.5,tall*2,3.5);
      shape(fixed,cone,0xfffcdf,x,tall*.78,-9,1.27,tall*.52,1.27);
    }
  }
  for (const x of [-4,3.7]){
    for(let j=-1;j<=1;j++) oval(0xfff9f1,x+j*.87,3.9+(j===0?.44:0),-9.4,.96,j===0?.78:.48,.64);
  }
  function tree(x:number,z:number,r:number){
    const blossom=!mountain && rand()>.44;
    shadow(x,z,r);
    shape(fixed,cylinder,0x9a6549,x,r,z,.16*r,r*2,.16*r);
    if(mountain) {
      [0x257c69,0x36987a,0x64b881].forEach((c,j)=>shape(fixed,cone,c,x,r*(1.23+j*.68),z,r*(1-j*.15),1.76*r,r*(1-j*.15)));
    } else {
      oval(blossom?0xff94ac:0x65b471,x,r*2,z,1.05*r,1.06*r);
      oval(blossom?0xffb7c5:0x88ca68,x-r*.46,r*2.37,z+.15,r*.8,r*.81);
      oval(blossom?0xffcbd0:0xa1d467,x+r*.4,r*2.68,z,r*.82,r*.86);
    }
  }
  for (let i=0;i<15;i++) tree((i-7)*1.28,-6.5+rand(),.74+rand()*.66);
  for(const s of [-1,1]){
    tree(5.45*s,-1.1,1.55); tree(6.28*s,6.8,1.34);
    for(let j=0;j<12;j++){
      const z=j*1.38-4.8;
      const x=s*(5.75+rand()*.54);
      if(mountain && Math.abs(z-stream(x))<1.7) continue;
      oval(j%2?0x68bc7a:0x70ad5d,x,.32,z,.91,.6);
    }
  }
  for(let i=0;i<110;i++){
    const x=(rand()-.5)*14,z=rand()*14-3;
    if ((mountain && Math.abs(z-stream(x))<1.6) || (Math.abs(x)<4.35 && rand()<.88)) continue;
    const col=[0xff6b86,0xfffbec,0xffc646,0xbe89f3][i%4];
    for(let j=0;j<5;j++) oval(col,x+.1*Math.cos(j*tau/5),.19+.09*Math.sin(j*tau/5),z,.087,.093);
    oval(0xffb226,x,.2,z+.07,.073,.074);
    oval(0x61a952,x,.08,z,.15,.1,.07);
  }

  if(!fair){
    for(let i=0;i<85;i++){
      const x=rand()*13-6.5,z=rand()*15-4;
      if(mountain ? Math.abs(z-stream(x))<1.8 : Math.hypot(x,z-3)<4.5||z<-.9)continue;
      const c=i%3===0?0x94c462:0xa6d575;
      oval(c,x,.014,z,.18+rand()*.32,.025,.11);
      if(i%4===0){
        for(const s of [-1,1])oval(0x75b254,x+.045*s,.115,z,.045,.135,.042).rotation.z=-s*.38;
      }
    }
  }
  const flow:T.Mesh[]=[];
  const cabins:T.Group[]=[];
  const spinner=group(scene,0,3.96,-3.25);
  if(mountain) {
    // One continuous ribbon, with its banks and highlights following the same curve.
    function ribbon(half:number,y:number,color:number) {
      const vertices:number[]=[], ids:number[]=[];
      for(let i=0;i<=80;i++){
        const x=i/4-10;
        for(const s of [-1,1]) vertices.push(x,y,stream(x)+half*s);
        const k=i*2;
        if(i) ids.push(k-2,k-1,k,k,k-1,k+1);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(ids);geo.computeVertexNormals();
      shape(fixed,geo,color,0,0,0);
    }
    ribbon(1.66,.035,0xffe4a3);ribbon(1.43,.045,0x9ce8dc);ribbon(1.22,.055,0x55c9dc);ribbon(.8,.065,0x3db4d3);
    for(let i=0;i<56;i++){
      flow.push(oval(i%2?0xaef8f4:0xe0ffff,0,.079,0,.09+rand()*.34,.012,.028+rand()*.036,scene));
    }
    for(let i=0;i<34;i++){
      const x=rand()*15-7.5;
      oval(i%2?0x9db4a3:0x879899,x,.06,stream(x)+(i%2?1:-1)*(1.3+rand()*.32),.15+rand()*.25,.13,.19);
    }
    for(let i=-1;i<=1;i++)oval(0xabc1b5,i*.28,.06,stream(0)+i*.87,.54,.16,.36);
    for(const s of [-1,1]){
      const x=s*3.55,z=stream(x);
      for(let j=-4;j<=4;j++) block(j%2?0xe79857:0xffbc75,x,.22,z+j*.41,1.44,.18,.38);
      for(const k of [-1,1]) for(const j of [-1,1]) shape(fixed,cylinder,0xad693e,x+k*.68,.38,z+j*1.62,.09,.78,.09);
    }
  } else if (!fair) {
    // Flower park, pond, picket fence and benches.
    oval(0xf7dfa0,0,.016,3,4.4,.045,4.55);
    oval(0xb3db73,0,.043,3,3.83,.045,3.9);
    oval(0xffdf9c,0,.02,-3.4,3.4,.08,2);
    oval(0x66cdd5,0,.06,-3.4,3.2,.08,1.73);
    for(let i=0;i<11;i++)oval(0x66b473,rand()*4-2,.17,-4+rand(),.24,.028);
    for(const s of [-1,1]){
      const x=3.58*s;
      for(let j=0;j<3;j++){
        block(0xc5824f,x,.52,-1+j*.23,2,.14,.21);
        block(0xe59953,x,.8+j*.25,-1.1,2,.2,.12);
      }
      for(const k of [-1,1]) block(0x705148,x+.74*k,.45,-.8,.12,.9,.6);
      for(let j=0;j<8;j++)block(0xfff3df,s*(3+j*.5),.49,-3.5,.3,1.05,.18);
      block(0xfff3df,s*4.6,.62,-3.46,4,.14,.14);
    }
  } else {
    const cream=0xfff6d5, coral=0xff5775;
    for(const s of [-1,1]){
      const leg=block(0x755caf,s*1.05,2,-3.8,.3,4.7,.4);
      leg.rotation.z=s*.49;
      const x=s*5.25;
      shape(fixed,cylinder,cream,x,1,.9,1.2,2,1.2);
      for(let j=0;j<12;j++)shape(fixed,new T.CylinderGeometry(.04,1.56,1.6,4,1,true,j*tau/12,tau/12),j%2?cream:coral,x,2.72,.9);
      oval(0xffc43d,x,3.62,.9,.18,.18);
      block(0x996183,x,1,2,.81,1.65,.2);
      for(let j=0;j<3;j++){
        const bx=x-s*(.55+j*.35);
        block(cream,bx,1,6.2,.026,2,.025);
        oval([0x67cbed,0xffc345,coral][j],bx,2+j%2*.49,6.2,.36,.48);
      }
    }
    for(const r of [2.95,3.31])shape(spinner,new T.TorusGeometry(r,.088,8,64),coral,0,0,0);
    for(let j=0;j<8;j++){
      const a=j*tau/8;
      block(cream,Math.cos(a)*1.6,Math.sin(a)*1.6,0,3.23,.085,.09,spinner).rotation.z=a;
      const cab=group(scene);
      cabins.push(cab);
      const col=[coral,0x36b3da,0xffb425,0x926ed8][j%4];
      shape(cab,cylinder,col,0,-.29,0,.91,.53,.79);
      oval(cream,0,-.02,0,.94,.075,.81,cab);
      for (const s of [-1,1])block(cream,s*.8,.68,-.3,.065,1.59,.07,cab);
      oval(col,0,1.45,-.3,1,.18,.72,cab);
      oval(0xffe662,0,1.66,-.3,.13,.13,.13,cab);
    }
    oval(coral,0,3.96,-3.09,.77,.77,.28);
    oval(0xffdf60,0,3.96,-2.9,.52,.52,.2);
    for(let i=0;i<27;i++)oval(i%2?0xffb997:0xfff6e4,rand()*9-4.5,.016,rand()*9,.14,.023);
  }
  // Batch the static scenery by geometry, using per-instance colours.
  const batches = new Map<T.BufferGeometry,T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]>();
  for(const obj of fixed.children){
    const m=obj as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
    if(!batches.has(m.geometry))batches.set(m.geometry,[]);
    batches.get(m.geometry)!.push(m);
  }
  const paint=new T.MeshStandardMaterial({roughness:.85});
  for(const [geo,list] of batches){
    const batch=new T.InstancedMesh(geo,paint,list.length);
    list.forEach((m,i)=>{m.updateMatrix();batch.setMatrixAt(i,m.matrix);batch.setColorAt(i,m.material.color);});
    scene.add(batch);
  }
  const ball=group(scene);
  oval(0xff525e,0,0,0,.41,.41,.41,ball);
  shape(ball,new T.TorusGeometry(.39,.055,8,22),0xfffbe3,0,0,0);
  shape(ball,new T.TorusGeometry(.39,.055,8,22),0xffdb39,0,0,0).rotation.y=Math.PI/2;
  ball.visible=place==='park';
  const sprays=Array.from({length:27},()=>oval(0xd8ffff,0,0,0,.08,.12,.08,scene));
  function update(t:number,angle:number){
    spinner.rotation.z=angle;
    cabins.forEach((cab,i)=>{
      const a=angle+i*tau/8;
      cab.position.set(Math.cos(a)*3.28,3.56+Math.sin(a)*3.28,-2.34);
    });
    flow.forEach((m,i)=>{
      const x=((t*(1.3+(i%3)*.31)+i*5.39)%18)-9;
      m.position.set(x,.083,stream(x)+Math.cos(i*5)*1.17);
      m.rotation.y=-Math.atan(.54*Math.cos(x*.64));
    });
  }
  return {update,cabins,ball,sprays};
}
