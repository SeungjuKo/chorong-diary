import * as THREE from 'three';

/** Rounded fingertip at the group origin, with the other fingers folded into the palm. */
export function makeHand() {
  const hand = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xffc29e, roughness: 0.7 });
  const nail = new THREE.MeshStandardMaterial({ color: 0xffe2d8, roughness: 0.4 });
  const cuff = new THREE.MeshStandardMaterial({ color: 0xf28bb2, roughness: 0.85 });
  function pad(x: number, y: number, z: number, width: number, height: number, depth: number,
               tilt = 0, material = skin) {
    const part = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), material);
    part.position.set(x, y, z);
    part.scale.set(width, height, depth);
    part.rotation.z = tilt;
    hand.add(part);
  }
  pad(10, -36, 0, 17, 18, 10);
  pad(10, -51, 0, 12, 11, 8);
  pad(10, -55, 0, 16, 6, 11, 0, cuff);
  const finger = new THREE.Mesh(new THREE.CapsuleGeometry(5.4, 24, 10, 20), skin);
  finger.position.set(1, -17, 0);
  finger.rotation.z = 0.07;
  hand.add(finger);
  pad(0, -7, 5, 3.6, 4.4, 1, 0.06, nail);
  for (let i = 0; i < 3; i++) {
    pad(10 + 7.7 * i, -28 - i * 2.5, 3, 5, 10 - i, 6, -0.09 * i);
  }
  pad(-3, -37, 6, 6.6, 13, 6, 0.73);
  pad(-9, -30, 10, 3.5, 4, 1.6, 0.73, nail);
  hand.rotation.y = -0.33;
  hand.rotation.z = 0.16;
  return hand;
}
