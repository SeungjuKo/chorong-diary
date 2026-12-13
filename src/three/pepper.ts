import {Wardrobe} from '../arcade/outfit.ts';
import {closet} from '../arcade/closet.ts';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = THREE.Vector3;
type Point = [number, number, number];

type PepperPose = {
  jump?: number;
  tilt?: number;
  chew?: number;
  rub?: number;
  side?: number;
  wave?: number;
};

export function pepperSize(big:boolean){
  return big?{width:16,height:16,span:20,chest:15,chestHeight:21}
    :{width:13,height:13,span:17,chest:12,chestHeight:18};
}

export function makePepper(big: boolean) {
  const root = new THREE.Group();
  function joint(parent: THREE.Group, x = 0, y = 0, z = 0) {
    const g = new THREE.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  }
  const coat = big ? 0xc99a68 : 0xffe5b8;
  const ivory = big ? 0xf7e3c6 : 0xfff4df;
  const skin = 0xeab7b2;
  let seed = big ? 109 : 743;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const matte = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .93});
  const gloss = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .23});
  const parts: THREE.BufferGeometry[] = [];
  function tint(g: THREE.BufferGeometry, color: number) {
    g.deleteAttribute('uv');
    const rgb = new THREE.Color(color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
  }
  function finish(parent: THREE.Group, material = matte) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    parent.add(mesh);
    parts.length = 0;
  }
  function ball(color: number, x: number, y: number, z: number,
                w: number, h: number, d: number, roll = 0, pitch = 0) {
    const shape = new THREE.SphereGeometry(1, 18, 12);
    tint(shape.scale(w, h, d).rotateZ(roll).rotateX(pitch).translate(x, y, z), color);
  }
  function line(color: number, radius: number, points: Point[], loop = false) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new V(...p)), loop);
    tint(new THREE.TubeGeometry(path, loop ? 40 : 16, radius, 8, loop), color);
  }

  // Tapered locks combed along each ellipsoid. Blend their normals with
  // the underlying coat to keep the silhouette fluffy in strong side light.
  function fluff(color: number, center: Point, size: Point, count: number, length: number,
                 ear = 0) {
    const origin = new V(...center), radii = new V(...size);
    const pos: number[] = [], normals: number[] = [], rgb: number[] = [], indices: number[] = [];
    for (let i = 0; i < count; i++) {
      const y = rand() * 2 - 1, r = Math.sqrt(1 - y * y), a = rand() * Math.PI * 2;
      const dir = new V(r * Math.cos(a), y, r * Math.sin(a));
      if (!ear && dir.z > .64 && y > -.38 && y < .35) continue;
      const base = dir.clone().multiply(radii).add(origin);
      const n = dir.clone().divide(radii).normalize();
      const flow = new V(dir.x + ear * .55, ear ? 1.45 : -.92, dir.z * .52);
      const side = flow.clone().cross(n).normalize();
      flow.addScaledVector(side, rand() * .42 - .21).normalize();
      const len = length * (.45 + rand() * .65);
      const width = (ear ? .38 : !big&&length<2?.26:.92) * (.6 + rand());
      const shade = new THREE.Color(color).multiplyScalar(.77 + rand() * .43);
      const start = pos.length / 3;
      for (let j = 0; j <= 3; j++) {
        const t = j / 3;
        const middle = base.clone().addScaledVector(flow, t * len)
          .addScaledVector(n, -.42 + (t * 1.6 + Math.sin(Math.PI * t) * .62) * (!big&&length<2?.65:1));
        if (ear) {
          middle.y -= len * t * t * .42;
          middle.x += ear * len * .23 * t * t;
        }
        for (let k = -1; k <= 1; k++) {
          const p = middle.clone().addScaledVector(side, width * k * (1 - t))
            .addScaledVector(n, k ? 0 : .31 * (1 - t));
          const normal = n.clone().addScaledVector(side, k * .34).normalize();
          pos.push(p.x, p.y, p.z);
          normals.push(normal.x, normal.y, normal.z);
          rgb.push(shade.r, shade.g, shade.b);
          if (j < 3 && k < 1) {
            const s = start + j * 3 + k + 1;
            indices.push(s, s + 1, s + 3, s + 1, s + 4, s + 3);
          }
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    geo.setIndex(indices);
    parts.push(geo);
  }

  const body = joint(root);
  body.rotation.x = .11; // Slightly elevated view so the rear paws sit behind the front pair.
  body.scale.setScalar(big ? .987 : 1.025);
  const hip = big ? 39 : 34;
  const size=pepperSize(big);
  const {width,height,span,chest,chestHeight}=size;
  ball(big?coat:skin,0,hip,0,width,height,span+12);
  ball(big?ivory:0xf3cac1,0,hip+6,span,width,chestHeight,chest,0,.18);
  finish(body);
  // A light layer of down leaves the rose skin visible between strands.
  const down=joint(body);
  fluff(big?coat:ivory,[0,hip,0],[width,height,span+12],big?530:190,big?4:1.35);
  fluff(ivory,[0,hip+6,span],[width,chestHeight,chest],big?440:215,big?5:1.55);
  finish(down);

  const legs: {joint: THREE.Group, sign: number}[] = [];
  for (const s of [-1, 1]) for (const f of [-1, 1]) {
    const limb = joint(body, s * 9, hip, f * span);
    legs.push({joint: limb, sign: s * f});
    ball(big?(f>0?ivory:coat):0xf3cdc3,0,-8,0,big?7:5.2,14,big?8:6);
    ball(ivory, 0, -hip * .55, 0, 4.9, hip * .35, 5);
    fluff(ivory, [0, -hip * .55, 0], [4.9, hip * .35, 5], 85, 2.2);
    ball(ivory, 0, 4 - hip, 2, 5.6, 4, 7);
    for (const toe of [-1, 0, 1]) ball(ivory, toe * 3, 2.7 - hip, 6, 2.3, 2.6, 3.1);
    finish(limb);
  }
  const tail = joint(body, 0, hip + 6, -span - 4);
  if(!big)line(skin,1.95,[[0,0,0],[0,9,-10],[2,18,-6],[4,19,5],[5,12,11]]);
  for (let i = big?0:6; i < 8; i++) {
    const a = i * .49;
    const center: Point = [i * .82, Math.sin(a) * 10 + 10, -Math.cos(a) * 11];
    const w = big ? 4+4.4*Math.sin(i*.42) : 4.3;
    const shade = i < 4 ? coat : ivory;
    ball(shade,...center,w,w,w);
    fluff(shade,center,[w,w,w],80,big?4.5:2.4);
  }
  finish(tail);

  const head = joint(body, 0, big ? 66 : 64, span + 5);
  const face = big ? 0xc5986c : 0xffebc7;
  const depth = big ? 17 : 21;
  const radius = big ? 21 : 25;
  ball(face, 0, 0, 0, radius, radius - 1, depth);
  fluff(face, [0,0,0], [radius, radius - 1, depth], big?1350:1750, big ? 4.4 : 1.05);
  const eyes: THREE.Group[] = [];
  const muzzle = big ? 0xcbbbaf : 0xfff5e5;
  for (const s of [-1,1]) {
    const ear = big ? 0x77665b : 0xffe9c7;
    const x = s * (big ? 14 : 15);
    ball(ear,x,18,-1,9,big?14:11,6,-s*.34);
    ball(big ? 0x54433e : 0xf1aa91, x + s, 20, 2.3, 5.7, big?9.7:7.6, 3, -s * .34);
    if (big) {
      fluff(ear, [x,18,0], [9,12,5], 510, 9, s);
      fluff(0xb4a398, [x + s * 3,20,0], [7,11,5], 215, 13, s);
    } else {
      fluff(ear, [x,19,0], [8.8,10,5], 240, 1.3, s);
    }
    const eyeX = s * (big ? 8.8 : 11);
    ball(big ? 0xb98a5f : 0xf3cd95, eyeX, -.8, depth - 4, 6.6, 6, 4.4, -s * .21);
    if (big) fluff(0xd6b58a, [eyeX, 6.3, depth - 3.3], [4.5, 2, 1.5], 65, 2.6);
    fluff(big ? 0xe4c098 : 0xffe8bd, [s*14,-6,3], [7.4,8,9], 190, big ? 4.8 : 1.2);
    ball(ivory, s * 10, -7, depth - 5.6, big ? 7.3 : 9, 6, 5.5);
    ball(muzzle, s * 3.5, -6.6, depth + 1.2, 5.8, 5, 5.1);
  }
  for (const s of [-1,1]) {
    line(0x422b2a, .55, [[0,-5,depth+6], [0,-8,depth+5.7],
      [s*2,-9,depth+5.7], [s*4.5,-8.4,depth+6]]);
  }
  finish(head);
  ball(0x221c21, 0, -3.8, depth + 6, 4.2, 3, 2.5);
  ball(0x716467, -.8, -2.6, depth + 8.1, 1.55, .5, .3);
  finish(head, gloss);
  for (const s of [-1,1]) {
    const eye = joint(head, s * (big ? 8.8 : 11), .3, depth - .3);
    eyes.push(eye);
    ball(big ? 0x513830 : 0x9c7052, 0, .1, -1.2, 5, 5.1, 2.5);
    ball(0x281819, 0, 0, 0, 4.4, 4.65, 3.6);
    ball(0x110f17, 0, .35, 1, 3.85, 3.95, 2.9);
    ball(0xffffff, -1.25, 1.75, 3.58, 1.06, 1.06, .58);
    ball(0xffecd6, 1.6, -1.3, 3.46, .44, .44, .35);
    finish(eye, gloss);
  }

  const mouth = joint(head, 0, -9, depth + 6.5);
  const cheek = joint(head);
  const jaw = joint(head, 0, -8.8, depth - 7);
  ball(muzzle, 0, -1.4, 7, 6.4, 3.7, 4.4);
  finish(jaw);
  const opening = joint(head, 0, -8.7, depth + 5.7);
  ball(0x44212a, 0, -2.2, 0, 4.3, 2.8, 1.25);
  finish(opening);
  const tongue = joint(jaw, 0, 1, 14);
  ball(0xed8295, 0, 0, 0, 2.95, 1.65, 1.38);
  finish(tongue);

  function animate(time: number, walk: number, excited: boolean, pose: PepperPose = {}) {
    const {jump = 0, tilt = 0, chew = 0, rub = 0, side = 1, wave = 0} = pose;
    const {lerp} = THREE.MathUtils;
    const t = time + (big ? 0 : 1.2);
    const pace = t * (big ? 10 : 11);
    body.position.y = jump * 42 + walk * 1.8 * Math.sin(pace) ** 2;
    for (const leg of legs) {
      const front = leg.joint.position.z > 0;
      leg.joint.rotation.z = front ? leg.sign * jump * 1.68 : 0;
      leg.joint.rotation.x = (front ? -.45 : .42) * jump + leg.sign * .44 * walk * Math.sin(pace);
      leg.joint.position.y = hip + Math.max(0, -leg.sign * Math.cos(pace)) * 3.5 * walk;
    }
    tail.rotation.y = Math.sin(t * (excited ? 16 : 7)) * (excited ? .83 : .51);
    tail.rotation.z = .28 * Math.cos(t * 7);
    const idleRoll = .09 * Math.sin(t * 1.7) + (excited ? .24 : 0) * (big ? -1 : 1);
    const idlePitch = -.08 + .035 * Math.sin(t * 3) + walk * .05 * Math.cos(2 * pace);
    head.rotation.z = lerp(lerp(idleRoll, -.48, tilt), -side * (.24 + .08 * wave), rub);
    head.rotation.x = lerp(idlePitch, -.18 + .07 * wave, rub) + .095 * chew - .24 * jump;
    head.rotation.y = lerp(.12 * Math.sin(t * 1.23), side * .15, rub);
    head.position.x = side * (5 + 1.4 * wave) * rub;
    cheek.position.set(side * radius * .74, -6, depth * .68);

    jaw.rotation.x = .39 * chew;
    opening.visible = tongue.visible = chew > .01;
    opening.scale.y = chew;
    tongue.scale.set(chew, chew, chew);
    mouth.position.y = -9 - 2.25 * chew;

    const blink = Math.min(1, .06 + Math.abs((t % 3.73) - 2) * 12);
    for (const eye of eyes) eye.scale.y = lerp(blink, .06, rub);
  }
  // Map the shared designs to the dog's animated joints, in coat-space units.
  const wardrobe=new Wardrobe(root,(slot,nodes,value)=>{
    if(slot===4)down.visible=value<0;
    nodes.forEach((node,index)=>{
      // Foot meshes sit on each bone's origin, so their local x is zero.
      const sign=slot===7?(index===0?-1:1):Math.sign(node.position.x)||1;
      const front=legs[sign<0?1:3].joint;
      function place(parent:THREE.Group,x:number,y:number,z:number,size:number,yaw=0,pitch=0){
        parent.add(node);
        node.position.set(x,y,z);
        node.rotation.set(pitch,yaw,0);
        node.scale.setScalar(size);
      }
      switch(slot){
        case 0: place(head,0,radius-2,5,big?.135:.16,0,-.12);break;
        case 1: place(head,sign*(big?8.8:11),.4,depth+4.4,big?.165:.195,sign*.14);break;
        case 2: place(head,sign*(big?13:16),-7,depth+.45,.115,sign*.34);break;
        case 3: place(body,0,hip+2,span,big?.101:.086);break;
        case 4: place(body,0,hip,0,1);break;
        case 5: place(front,sign*4.4,-hip*.61,4.7,.091,sign*.66);break;
        case 6: place(body,0,hip+22,-6,.11,0,.34);break;
        case 7:{
          place(front,0,4-hip,2,.119);
          const rear=node.clone();
          legs[sign<0?0:2].joint.add(rear);
          nodes.push(rear);
          break;
        }
        case 8: place(tail,3,22,-13,.117,Math.PI,.2);break;
        case 9: place(body,0,51,0,.119);break;
      }
    });
  },size);
  wardrobe.dress(closet().looks[big?'big':'small']);
  animate(0, 0, false);
  return {root, animate, mouth, cheek, wardrobe};
}
