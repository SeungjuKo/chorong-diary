import * as THREE from 'three';

// Cross-sections from wrist to fingertips, in the palm's local coordinates.
type Ring = [x: number, y: number, z: number, widthRadius: number, depthRadius: number];

export function sculpt(sections: Ring[], cup = 0, ribs = 0) {
  const center = new THREE.CatmullRomCurve3(sections.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const radius = new THREE.CatmullRomCurve3(sections.map(([, , , w, d]) => new THREE.Vector3(w, d, 0)));
  const rows = sections.length * 4;
  const sides = ribs ? ribs * 4 : 24;
  const vertices: number[] = [], triangles: number[] = [], colors: number[] = [];
  const skin = new THREE.Color(0xffbf9e), blush = new THREE.Color(0xf98879);
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const p = center.getPoint(t), r = radius.getPoint(t);
    const up = center.getTangent(t);
    const across = new THREE.Vector3(up.y, -up.x, 0).normalize();
    const out = across.clone().cross(up);
    for (let j = 0; j < sides; j++) {
      const angle = 2 * Math.PI * j / sides;
      const x = Math.cos(angle), z = Math.sin(angle);
      const rib = ribs ? 0.4 * Math.cos(ribs * angle) : 0;
      const v = p.clone().addScaledVector(across, x * (r.x + rib))
        .addScaledVector(out, z * (r.y + rib) + cup * x * x * r.x);
      vertices.push(v.x, v.y, v.z);
      const tint = skin.clone().lerp(blush, 0.35 * Math.max(0, t * 3 - 2) + 0.12 * x * x);
      colors.push(tint.r, tint.g, tint.b);
      if (i === rows) continue;
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      triangles.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  if (!ribs) shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shape.setIndex(triangles);
  shape.computeVertexNormals();
  return shape;
}

/** Inner palm edge at the origin. The controller mirrors the hand for the other cheek. */
export function makeHand() {
  const hand = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  const cuff = new THREE.MeshStandardMaterial({ color: 0xf58eb3, roughness: 0.94 });
  const add = (sections: Ring[], cup = 0) => hand.add(new THREE.Mesh(sculpt(sections, cup), skin));

  add([
    [14, -37, 0, 0, 0], [14, -33, 0, 11, 7], [14, -25, 0, 11, 7],
    [13, -16, 0, 16, 8], [13, -6, 0, 18.5, 7.5], [13, 4, 0, 18.5, 6],
    [12, 8, 0, 15, 5], [10, 10, 0, 0, 0],
  ], 0.19);

  // The knuckles form an arc. All four fingers curl gently toward the palm.
  const fingers = [
    [-0.5, 6, 33, -2, 4.5], [9, 7, 37, -1.6, 4.6],
    [18.5, 6, 34, 0, 4.4], [27, 3, 27, 4, 3.9],
  ];
  for (const [x, y, h, spread, w] of fingers) {
    const z = 0.017 * (x - 13) ** 2;
    add([
      [x, y - 7, z, 0, 0], [x, y - 3, z, w + 0.5, w + 0.7],
      [x + spread * 0.4, y + 9, z, w, w],
      [x + spread, h - 9, z + 3, w - 0.4, w - 0.4],
      [x + spread - 1, h - 4, z + 7, w - 0.6, w - 0.6],
      [x + spread - 2, h - 2, z + 9, w - 1.8, w - 1.8],
      [x + spread - 3, h, z + 11, 0, 0],
    ]);
  }

  // Open thumb with the fleshy pad flowing into the heel of the palm.
  add([
    [11, -22, 2, 0, 0], [7, -16, 5, 6, 4], [2, -10, 7, 7, 5],
    [-5, -4, 9, 5.4, 5], [-10, 3, 12, 4.7, 4.5],
    [-11, 7, 15, 4, 3.8], [-11, 9, 17, 0, 0],
  ]);
  hand.add(new THREE.Mesh(sculpt([
    [14, -42, 0, 0, 0], [14, -41, 0, 14, 9], [14, -39, 0, 15, 10],
    [14, -32, 0, 15, 10], [14, -30, 0, 14, 9], [14, -29, 0, 0, 0],
  ], 0, 22), cuff));
  hand.rotation.y = -0.42;
  hand.rotation.z = 0.16;
  return hand;
}
