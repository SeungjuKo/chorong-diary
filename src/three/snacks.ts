import * as THREE from 'three';
import { sculpt } from './hand';

function oval(group: THREE.Group, color: number, x: number, y: number, z: number,
  width: number, height: number, depth: number, tilt = 0) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  mesh.rotation.z = tilt;
  group.add(mesh);
  return mesh;
}

export function makePinch(): THREE.Group {
  const hand = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  const add = (rings: Parameters<typeof sculpt>[0]) => hand.add(new THREE.Mesh(sculpt(rings), skin));
  add([
    [70,-9,0,0,0], [64,-8,0,12,8], [54,-6,0,13,9], [43,-3,0,18,10],
    [36,-1,0,18,9], [31,1,0,14,7], [28,2,0,0,0],
  ]);
  // Fingertips reach around opposite faces of the biscuit.
  add([
    [45,7,0,0,0], [37,11,-1,6,5], [27,15,-3,5,5], [17,14,-5,4.7,4.7],
    [10,9,-6,4.4,4.2], [7,5,-6,4,4], [6,3,-6,3,3], [5,1,-6,0,0],
  ]);
  for (let i = 0; i < 3; i++) {
    const x = 29 + i * 4, y = 6 - i * 9, r = 4.8 - i * 0.35;
    add([
      [x+12,y,0,0,0], [x+6,y,0,r+1,r], [x-2,y-1,0,r,r],
      [x-6,y-5,2,r,r], [x-5,y-10,4,r-0.4,r], [x-1,y-12,5,r-1,r-1], [x+3,y-12,5,0,0],
    ]);
  }
  add([
    [55,-6,3,0,0], [45,-7,6,10,6], [35,-9,7,9,6], [24,-10,8,6.5,5.6],
    [14,-7,8,5.4,5], [9,-5,8,5,4.7], [6,-4,8,4,3.8], [4,-3,8,0,0],
  ]);
  oval(hand, 0xffd3c3, 10,-5.5,12.3, 3.9,3.2,0.7,-0.39);
  hand.add(new THREE.Mesh(sculpt([
    [74,-10,0,0,0], [73,-10,0,14,10], [71,-10,0,16,11],
    [59,-7,0,16,11], [57,-7,0,15,10], [56,-7,0,0,0],
  ], 0, 22), new THREE.MeshStandardMaterial({ color: 0xf58eb3, roughness: 0.94 })));
  return hand;
}

export function makeSnack(index: number): THREE.Group {
  const snack = new THREE.Group();
  const biscuit = (outline: THREE.Shape, color: number) => {
    const geometry = new THREE.ExtrudeGeometry(outline, {
      depth: 4, bevelThickness: 1.6, bevelSize: 1.5, bevelSegments: 5, curveSegments: 8,
    });
    geometry.translate(0, 0, -2);
    snack.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.85 })));
  };
  const outline = new THREE.Shape();
  if (index === 0) {
    outline.moveTo(-8, 4);
    outline.lineTo(8, 4);
    outline.bezierCurveTo(10, 13, 20, 6, 13, 0);
    outline.bezierCurveTo(20, -6, 10, -13, 8, -4);
    outline.lineTo(-8, -4);
    outline.bezierCurveTo(-10, -13, -20, -6, -13, 0);
    outline.bezierCurveTo(-20, 6, -10, 13, -8, 4);
    biscuit(outline, 0xeea54b);
    oval(snack, 0xac5424, -1,-1.5,3.6, 3,2,0.45);
    for (const x of [-3,0,3]) {
      oval(snack, 0xac5424, x-1,x ? 1.5 : 2.4,3.6, 1.05,1.35,0.45,-x/8);
    }
  } else if (index === 1) {
    outline.moveTo(0, 5);
    outline.bezierCurveTo(-9, 16, -22, 3, -1,-10);
    outline.quadraticCurveTo(0,-10.6, 1,-10);
    outline.bezierCurveTo(22, 3, 9, 16, 0, 5);
    biscuit(outline, 0xf06b62);
    for (const [x,y,a] of [[-8,4,-0.4],[-5,6,0.3],[-3,1,-0.6],[1,-4,0.5],[5,4,0.6],[9,2,-0.4]]) {
      oval(snack, 0xffe2a3, x,y,3.6, 0.75,1.5,0.6,a);
    }
  } else {
    oval(snack, 0xffeacd, 9,0,0, 7,2.6,2.5);
    for (const y of [-2.2,2.2]) oval(snack, 0xffeacd, 14,y,0, 3,3,2.8);
    outline.moveTo(7, 0);
    outline.bezierCurveTo(7, 5, -15, 17, -15, 0);
    outline.bezierCurveTo(-15, -17, 7, -5, 7, 0);
    biscuit(outline, 0xdb7132);
    for (const x of [-10,-5,0]) {
      oval(snack, 0x99451d, x,1,3.6, 1,3.5+x/-12,0.5,0.48);
    }
    snack.rotation.z = 0.22;
  }
  return snack;
}
