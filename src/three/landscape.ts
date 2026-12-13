import * as T from 'three';

export type Place = 'mountain' | 'park' | 'fair';
export const stream = (x: number) => 2.9 + Math.sin(x*.64)*.85;
const tau = 2*Math.PI;

export function landscape(scene:T.Scene, place:Place) {
  const mountain = place==='mountain', fair = place==='fair';
  const sphere = new T.SphereGeometry(1,12,9);
  const collisions:{x:number,z:number,r:number}[]=[];
  const obstacle=(x:number,z:number,r:number)=>collisions.push({x,z,r});
  const bead=new T.SphereGeometry(1,7,5);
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
  const oval=(c:number,x:number,y:number,z:number,w:number,h:number,d=w,g:T.Object3D=fixed)=>shape(g,w<.35?bead:sphere,c,x,y,z,w,h,d);
  const block=(c:number,x:number,y:number,z:number,w:number,h:number,d:number,g:T.Object3D=fixed)=>shape(g,box,c,x,y,z,w,h,d);
  const shadow=(x:number,z:number,r:number)=> oval(fair?0xd19b94:0x85b766,x,.005,z,r,.022,r*.66);
  let seed=1789;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  block(fair?0xffdfbd:mountain?0xb9de7b:0xc3e682,0,-.22,0,84,.44,84);
  const cream=0xfff6d5, coral=0xff5775, gold=0xffc343, blue=0x50cde3;
  for(let i=0;i<32;i++){
    const a=i*tau/32, x=Math.sin(a), z=Math.cos(a);
    const h=5+rand()*7, radius=32+rand()*4;
    oval(fair?0xe3abd1:mountain?0x75bbb0:0x89cba0,x*30,-.45,z*30,5,2+rand()*3,5);
    if(mountain || i%2===0){
      shape(fixed,cone,mountain?0x559f94:fair?0xb9b2ea:0x74b7af,x*radius,h*.5,z*radius,6,h,6);
      shape(fixed,cone,0xfffcf0,x*radius,h*.88,z*radius,1.98,h*.26,1.98);
    }
    if(i%3===0){
      const y=8+rand()*5;
      for(let j=-1;j<=1;j++) oval(0xfff9f1,x*28+j*z*1.6,y+(j===0?.7:0),z*28-j*x*1.6,1.85,j===0?1.35:.87,1.85);
    }
  }
  function tree(x:number,z:number,r:number){
    obstacle(x,z,.46*r);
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
  for(const side of [-1,1]){
    for(const [x,z] of [[5,-8],[15,-9],[15,-2],[11,7],[4,12],[16,14],[14,-16],[3,-17]]){
      tree(side*x,z,.8+rand()*.51);
    }
    for(let i=0;i<12;i++) {
      const n=i*3.6-20;
      tree(n,side*(20+rand()*3),1.1+rand());
      if(!mountain || Math.abs(n-3)>3)tree(side*(20+rand()*3),n,1.2+rand());
    }
  }
  function flower(x:number,z:number,col:number){
    for(let j=0;j<5;j++) oval(col,x+.1*Math.cos(j*tau/5),.19+.09*Math.sin(j*tau/5),z,.087,.093);
    oval(0xffb226,x,.2,z+.07,.073,.074);
    oval(0x61a952,x,.08,z,.15,.1,.07);
  }

  for(let i=0;i<155;i++){
    const x=rand()*38-19,z=rand()*38-19;
    if ((mountain && Math.abs(z-stream(x))<1.85) || (Math.abs(x)<4.35 && z<8 && z>-6)) continue;
    flower(x,z,[coral,cream,gold,0xbe89f3][i%4]);
  }
  if(!fair){
    for(let i=0;i<230;i++){
      const x=rand()*38-19,z=rand()*38-19;
      if(mountain ? Math.abs(z-stream(x))<1.8 : Math.hypot(x,z-3)<4.5||Math.hypot(x,z+3.4)<3.5)continue;
      const c=i%3===0?0x94c462:0xa6d575;
      oval(c,x,.014,z,.18+rand()*.32,.025,.11);
      if(i%4===0){
        for(const s of [-1,1])oval(0x75b254,x+.045*s,.115,z,.045,.135,.042).rotation.z=-s*.38;
      }
    }
  }
  const flow=mountain?new T.InstancedMesh(bead,new T.MeshStandardMaterial(),90):null;
  const ripple=new T.Object3D();
  const lengths:number[]=[];
  const cabins:T.Group[]=[];
  const spinner=group(scene,0,3.96,-3.25);
  if(mountain) {
    // Cascades at both ends of the stream.
    for(const side of [-1,1]){
      const x=side*23,z=stream(x);
      for(let i=-2;i<=2;i++)oval(i%2?0x729c94:0x87b9a1,x+side,0,z+i*1.5,2,5+rand()*2,1.8);
      for(let i=-3;i<=3;i++){
        const y=4.7+rand()*.6;
        block(i%2?0x6cddea:0x94eeee,x-side*1.1,y/2,z+i*.44,.48,y,.46);
        oval(0xe4ffff,x-side*1.44,.28,z+i*.44,.61,.24+rand()*.28);
      }
    }
    // Log cabin and a campfire.
    const wood=0xa96143;
    obstacle(-8,14,2.1);
    for(let i=0;i<9;i++)block(i%2?wood:0xc6824e,-8,.16+i*.31,14,4,.3,3.2);
    for(const side of [-1,1]){
      block(0x417975,-8+side*1.15,3,14,2.95,.27,4).rotation.z=-side*.57;
      block(cream,-8+side*1.24,1.48,12.37,.94,.99,.08);
      block(gold,-8+side*1.24,1.48,12.31,.76,.81,.06);
      block(wood,-8+side*1.24,1.48,12.26,.08,.81,.06);
    }
    block(wood,-8,2.91,14,2.1,.72,3.2);
    block(wood,-8,3.36,14,.82,.32,3.2);
    block(0x774134,-8,1,12.35,1.12,2,.12);
    oval(gold,-7.65,1,12.23,.08,.08);
    block(wood,-6.8,3.4,14.7,.6,1.8,.6);
    for(let i=0;i<4;i++)oval(cream,-6.8+i*.22,4.57+i*.44,14.7,.22+i*.07,.24);
    for(let i=0;i<10;i++){
      const a=tau*i/10;
      oval(0x8e9089,8+Math.cos(a),.16,14+Math.sin(a),.32,.23);
      if(i<5)shape(fixed,cone,i%2?gold:0xff7732,8+.34*Math.cos(a*2),.65,14+.34*Math.sin(a*2),.43,1+rand(),.43);
    }
    for(const side of [-1,1])shape(fixed,cylinder,wood,8+side*2,.34,14,.35,2.8,.35).rotation.x=Math.PI/2;
    // One continuous ribbon, with its banks and highlights following the same curve.
    function ribbon(half:number,y:number,color:number) {
      const vertices:number[]=[], ids:number[]=[];
      for(let i=0;i<=200;i++){
        const x=i/4-25;
        for(const s of [-1,1]) vertices.push(x,y,stream(x)+half*s);
        const k=i*2;
        if(i) ids.push(k-2,k-1,k,k,k-1,k+1);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(ids);geo.computeVertexNormals();
      shape(fixed,geo,color,0,0,0);
    }
    ribbon(1.66,.035,0xffe4a3);ribbon(1.43,.045,0x9ce8dc);ribbon(1.22,.055,0x55c9dc);ribbon(.8,.065,0x3db4d3);
    if(flow){
      flow.frustumCulled=false;
      flow.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for(let i=0;i<flow.count;i++){
        flow.setColorAt(i,new T.Color(i%2?0xaef8f4:0xe0ffff));
        lengths.push(.09+rand()*.34);
      }
      scene.add(flow);
    }
    for(let i=0;i<84;i++){
      const x=rand()*48-24;
      oval(i%2?0x9db4a3:0x879899,x,.06,stream(x)+(i%2?1:-1)*(1.3+rand()*.32),.15+rand()*.25,.13,.19);
    }
    for(let i=-1;i<=1;i++)oval(0xabc1b5,i*.28,.06,stream(0)+i*.87,.54,.16,.36);
    for(const x of [-10,-3.55,3.55,10]){
      const z=stream(x);
      for(let j=-4;j<=4;j++) block(j%2?0xe79857:0xffbc75,x,.22,z+j*.41,1.44,.18,.38);
      for(const k of [-1,1]) for(const j of [-1,1]) shape(fixed,cylinder,0xad693e,x+k*.68,.38,z+j*1.62,.09,.78,.09);
    }
  } else if (!fair) {
    // Tiered fountain, flower beds and gingham picnic rug.
    obstacle(0,14,1.93);
    for(const [r,y] of [[2,.27],[1,1.45],[.53,2.38]]){
      shape(fixed,cylinder,cream,0,y,14,r,.37,r);
      shape(fixed,cylinder,blue,0,y+.19,14,r*.92,.04,r*.92);
      shape(fixed,cylinder,cream,0,y+.59,14,.21,1,.21);
      for(let j=0;j<10;j++){
        const a=j*tau/10;
        oval(0xb2fafa,r*.72*Math.sin(a),y+.43,14+r*.72*Math.cos(a),.07,.24,.07);
      }
    }
    oval(gold,0,3.42,14,.32,.32);
    for(const side of [-1,1]){
      oval(0x80bc57,side*7,.016,-12,2.15,.089,1.5);
      for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
        flower(side*7+i*.48,-12+j*.45,[coral,gold,cream][(j+3)%3]);
      }
    }
    for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++)block((i+j)%2?0xff838b:cream,-9+i*.56,.04,14+j*.56,.56,.07,.56);
    block(0xc98a4e,-10,.39,14,1.12,.65,.86);
    shape(fixed,new T.TorusGeometry(.47,.064,6,24),0x976544,-10,.76,14);
    for(let i=0;i<3;i++){
      oval(cream,-8.5,.11,13.3+i*.7,.34,.05);
      oval([gold,coral,0x9dd45d][i],-8.5,.3,13.3+i*.7,.19,.19);
    }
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
    // Coaster loop with supporting columns, rails and cross ties.
    const track=(a:number,r:number)=>new T.Vector3(11*r*Math.cos(a),4+2.3*Math.sin(3*a),-17+2.6*r*Math.sin(a));
    for(const r of [.89,1.11]){
      const curve=new T.CatmullRomCurve3(Array.from({length:64},(_,i)=>track(i*tau/64,r)),true);
      shape(fixed,new T.TubeGeometry(curve,128,.105,6,true),coral,0,0,0);
    }
    for(let i=0;i<64;i++){
      const a=i*tau/64, {x,y,z}=track(a,1);
      const delta=track(a,1.11).sub(track(a,.89));
      block(cream,x,y,z,delta.length()+.25,.1,.14).rotation.y=-Math.atan2(delta.z,delta.x);
      if(i%4===0){
        shape(fixed,cylinder,0x9079c7,x,y/2,z,.15,y,.15);
        obstacle(x,z,.25);
      }
    }
    for(const side of [-1,1]){
      const x=side*9,color=side===1?blue:coral;
      obstacle(x,14,1.65);
      block(color,x,1,14,3.5,2,2);
      block(0x674c81,x,1.48,12.96,3,.94,.1);
      block(cream,x,.99,12.77,3.7,.15,.72);
      for(let i=-4;i<=4;i++){
        const tint=i%2?cream:color;
        block(tint,x+i*.43,2.32,13.74,.43,.22,3).rotation.x=-.23;
        oval(tint,x+i*.43,1.97,12.3,.22,.24,.14);
        oval(i%2?gold:coral,x+i*.31,1.21,12.73,.14,.16);
      }
      shape(fixed,cone,gold,x,2.94,14,.52,1.28,.52).rotation.z=Math.PI;
      oval(cream,x,3.74,14,.63,.62);
      oval(coral,x,4.28,14,.21,.23);
    }
    for(const x of [-2,0,2])obstacle(x,-3.35,1.1);
    const stripe=new T.CylinderGeometry(.04,1.56,1.6,4,1,true,0,tau/12);
    for(const s of [-1,1]){
      const leg=block(0x755caf,s*1.05,2,-3.8,.3,4.7,.4);
      leg.rotation.z=s*.49;
      const x=s*10;
      obstacle(x,.9,1.24);
      shape(fixed,cylinder,cream,x,1,.9,1.2,2,1.2);
      for(let j=0;j<12;j++)shape(fixed,stripe,j%2?cream:coral,x,2.72,.9).rotation.y=j*tau/12;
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
    if(flow){
      for(let i=0;i<flow.count;i++){
        const x=((t*(1.3+(i%3)*.31)+i*5.39)%50)-25;
        ripple.position.set(x,.083,stream(x)+Math.cos(i*5)*1.17);
        ripple.scale.set(lengths[i],.012,.043);
        ripple.rotation.y=-Math.atan(.54*Math.cos(x*.64));
        ripple.updateMatrix();
        flow.setMatrixAt(i,ripple.matrix);
      }
      flow.instanceMatrix.needsUpdate=true;
    }
  }
  return {update,cabins,ball,sprays,collisions};
}
