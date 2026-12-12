import * as THREE from 'three';
import { makePinch } from './snacks';

const ease = THREE.MathUtils.smoothstep;

// A tapered hull split lengthwise into two striped, hollow valves.
function shellGeometry() {
  const points = [[0,-10],[3,-9],[5,-7],[5.7,-4],[5.5,-1],[4.7,3],[3,7],[.8,10],[0,11]];
  const segments = 32;
  const geometry = new THREE.LatheGeometry(points.map(([r,y]) => new THREE.Vector2(r,y)),segments,0,Math.PI);
  const colors: number[] = [];
  const ink = new THREE.Color(0x24212b);
  const ivory = new THREE.Color(0xe8d9b8);
  for (let i=0; i<=segments; i++) {
    const stripe = i===3 || i===4 || i===12 || i===13 || i===25;
    for (let j=0; j<points.length; j++) colors.push(...(stripe ? ivory : ink).toArray());
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return geometry;
}

export function makeSeedMeal() {
  const root = new THREE.Group();
  root.visible = false;
  const hand = makePinch();
  const kernel = new THREE.Mesh(new THREE.SphereGeometry(1,16,12),
    new THREE.MeshStandardMaterial({color:0xffce78,roughness:.8}));
  const shell = shellGeometry();
  const hull = new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.72});
  const halves = [-1,1].map(sign => {
    const mesh = new THREE.Mesh(shell,hull);
    mesh.scale.x = sign;
    root.add(mesh);
    return {sign,mesh};
  });
  root.add(hand,kernel);

  const dust = new THREE.IcosahedronGeometry(1);
  const shades = [0x9a5223,0xf2a342,0xffda80,0xb97935].map(color =>
    new THREE.MeshBasicMaterial({color,toneMapped:false}));
  const crumbs = Array.from({length:48},(_,i) => {
    const mesh = new THREE.Mesh(dust,shades[i%4]);
    root.add(mesh);
    return {mesh,start:1.55+Math.floor(i/12)*.5+(i%12)*.012,
      vx:Math.sin(i*2.4)*(20+i%6*10), vy:Math.cos(i*4.1)*39,
      size:1.1+(i%5)*.42, origin:new THREE.Vector3()};
  });
  // Lock each fragment to its launch point while the beak keeps moving.
  const split = new THREE.Vector3();
  let last = -1;
  function update(t:number,x:number,y:number,side:number) {
    root.visible = t>=0 && t<4.2;
    if (!root.visible) { last=-1; return; }
    if (t<last) last=-1;
    // Match the parrot camera's z=0 pixel plane while drawing in front of the head.
    const depth=140, scale=(900-depth)/900;
    root.position.z=depth;
    root.scale.set(scale*side,scale,scale);
    x*=side;
    const reach=1-ease(t,0,.95);
    const retreat=ease(t,1.06,1.58);
    const size=ease(t,0,.23);
    const sx=x+6+reach*80, sy=y-5-reach*145;
    hand.visible=t<1.58;
    hand.position.set(sx+retreat*80,sy-retreat*95,0);
    hand.scale.setScalar(1.25*size*(1-retreat));
    hand.rotation.z=-.28-.32*(reach+retreat);
    const angle=.65+.38*reach+.1*Math.sin(15*t)*ease(t,.95,1.4);
    if (last<1.55) split.set(sx,sy,0);
    const u=Math.max(0,t-1.55);
    for (const {mesh,sign} of halves) {
      mesh.visible=u<.85;
      const shrink=size*(1-ease(u,.53,.85));
      mesh.scale.set(sign*shrink,shrink,shrink);
      mesh.position.set(split.x+sign*54*u,split.y-270*u*u,0);
      mesh.rotation.set(u*4,sign*u*5,angle-sign*7*u);
    }
    const remaining=1-ease(t,1.64,3.13);
    kernel.visible=t>=1.55 && remaining>0;
    kernel.position.set(x+4*remaining,y-4*remaining,0);
    kernel.rotation.z=angle;
    kernel.scale.set(4*remaining,7*remaining,3*remaining);

    for (const c of crumbs) {
      const a=t-c.start;
      c.mesh.visible=a>=0 && a<.91;
      if (!c.mesh.visible) continue;
      if (last<c.start) c.origin.set(x+3,y-6,3);
      c.mesh.position.set(c.origin.x+c.vx*a,c.origin.y+c.vy*a-240*a*a,3);
      const r=c.size*(1-ease(a,.46,.91));
      c.mesh.scale.set(r,r*.74,r*.8);
      c.mesh.rotation.z=c.vx*a;
    }
    last=t;
  }
  return {root,update};
}
