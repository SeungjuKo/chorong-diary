import * as T from 'three';

const { sin, cos, random, PI } = Math;
const colors = [0xffdd62, 0xff96b8, 0xfff5cf, 0x92ffee, 0xdab0ff, 0xffab76];
type Kind = 'star' | 'heart' | 'seed' | 'feather' | 'cloud' | 'ring';

function cutout(heart: boolean) {
  const shape = new T.Shape();
  if (heart) {
    shape.moveTo(0, -.95);
    shape.bezierCurveTo(-2, .52, -.56, 1.47, 0, .55);
    shape.bezierCurveTo(.56, 1.47, 2, .52, 0, -.95);
  } else {
    for (let i = 0; i < 10; ++i) {
      const a = i * PI / 5, r = i % 2 ? .49 : 1;
      if (!i) shape.moveTo(0, r);
      else shape.lineTo(r * sin(a), r * cos(a));
    }
    shape.closePath();
  }
  return new T.ExtrudeGeometry(shape, {
    depth: .18, bevelThickness: .09, bevelSize: .06, bevelSegments: 2, curveSegments: 6,
  }).translate(0, 0, -.09);
}

function pool(scene: T.Scene, geometry: T.BufferGeometry, capacity: number) {
  const material = new T.MeshBasicMaterial({ toneMapped: false });
  const mesh = new T.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.setColorAt(0, new T.Color());
  mesh.instanceColor!.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  const slots = Array.from({ length: capacity }, () => ({
    position: new T.Vector3(), velocity: new T.Vector3(), color: new T.Color(),
    age: 0, life: 0, size: 0, roll: 0, spin: 0,
  }));
  let next = 0;
  return {
    mesh, slots,
    spawn(x: number, y: number, z: number, size: number, life: number, color: number) {
      const p = slots[next];
      next = (next + 1) % capacity;
      p.position.set(x, y, z);
      p.velocity.set(0, 0, 0);
      p.color.setHex(color);
      p.age = 0;
      p.life = life;
      p.size = size;
      p.roll = random() - .5;
      p.spin = random() * 12 - 6;
      return p;
    },
  };
}

function popup(scene: T.Scene) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(new T.SpriteMaterial({
    map, depthTest: false, depthWrite: false, toneMapped: false,
  }));
  sprite.visible = false;
  sprite.renderOrder = 100;
  scene.add(sprite);
  let cached = '';
  return {
    sprite, age: 0, base: 0, power: 1, text: '',
    paint(text: string, force = false) {
      if (cached === text && !force) return;
      cached = text;
      ctx.clearRect(0, 0, 512, 128);
      ctx.font = '76px Cafe24Ssurround, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#753756';
      ctx.lineWidth = 17;
      ctx.strokeText(text, 256, 69, 478);
      ctx.strokeStyle = '#fffdf6';
      ctx.lineWidth = 9;
      ctx.strokeText(text, 256, 64, 478);
      const fill = ctx.createLinearGradient(0, 28, 0, 98);
      fill.addColorStop(0, '#ff9552');
      fill.addColorStop(1, '#e22475');
      ctx.fillStyle = fill;
      ctx.fillText(text, 256, 64, 478);
      map.needsUpdate = true;
    },
  };
}

export class VFXPool {
  private readonly pools: Record<Kind, ReturnType<typeof pool>>;
  private readonly labels: ReturnType<typeof popup>[];
  private readonly dummy = new T.Object3D();
  private next = 0;
  private readonly kinds: Kind[];

  constructor(scene: T.Scene) {
    this.pools = {
      star: pool(scene, cutout(false), 96),
      heart: pool(scene, cutout(true), 48),
      seed: pool(scene, new T.OctahedronGeometry().scale(.6, 1.45, .6), 96),
      feather: pool(scene, new T.SphereGeometry(1, 8, 5).scale(.43, 1.6, .16), 56),
      cloud: pool(scene, new T.IcosahedronGeometry(1, 1), 128),
      ring: pool(scene, new T.TorusGeometry(1, .032, 6, 48), 10),
    };
    this.kinds=Object.keys(this.pools) as Kind[];
    // Rings use the red instance channel for independent fades.
    const ring = this.pools.ring.mesh.material;
    ring.transparent = true;
    ring.depthWrite = false;
    ring.color.setHex(0xfff7bf);
    ring.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
        'diffuseColor.a *= vColor.r;');
    };
    this.labels = Array.from({ length: 10 }, () => popup(scene));
    document.fonts?.load('76px Cafe24Ssurround').then(() => {
      for (const label of this.labels) if (label.text) label.paint(label.text, true);
    }).catch(() => { /* Keep the system font offline. */ });
  }

  burst(x: number, y: number, z: number, power: number, text: string) {
    this.pools.ring.spawn(x, y + .045, z, 1.3 * power, .36, 0xfff7bf);
    const count = Math.round(25 * power);
    const kinds: Kind[] = ['star', 'cloud', 'seed', 'heart', 'feather', 'seed', 'cloud'];
    for (let i = 0; i < count; ++i) {
      const kind = kinds[i % kinds.length];
      const angle = (i + random()) * 2 * PI / count;
      const speed = (1.2 + random() * 2.9) * power;
      const soft = kind === 'cloud' || kind === 'feather';
      const color = soft ? 0xfffaf0 : kind === 'heart' ? 0xff749e :
        kind === 'star' ? 0xffda45 : colors[Math.floor(random() * colors.length)];
      const size = kind === 'cloud' ? .17 : kind === 'seed' ? .075 : .125;
      const p = this.pools[kind].spawn(x, y + .08, z, size * (.72 + random() * .6) * power,
        kind === 'cloud' ? .32 : .55 + random() * .45, color);
      p.velocity.set(sin(angle) * speed, soft ? 1 + random() : 2 + random() * 3.5, cos(angle) * speed);
    }
    if (!text) return;
    const label = this.labels[this.next];
    this.next = (this.next + 1) % this.labels.length;
    label.text = text;
    label.paint(text);
    label.sprite.visible = true;
    label.sprite.position.set(x, y, z);
    label.sprite.material.rotation = random() * .2 - .1;
    label.age = 0;
    label.base = y + .55;
    label.power = power;
  }

  trail(x: number, y: number, z: number, dust: boolean) {
    const angle = random() * 2 * PI;
    if (dust) {
      for (let i = 0; i < 9; ++i) {
        const direction = angle + i * 2 * PI / 9;
        const speed = 1.3 + random() * 1.4;
        const puff = this.pools.cloud.spawn(x, y + .05, z, .12 + random() * .1, .39, 0xfff6dc);
        puff.velocity.set(speed * sin(direction), random() * .65, speed * cos(direction));
      }
      return;
    }
    const p = this.pools.cloud.spawn(x, y + .05, z, .09 + random() * .09, .24, 0xb9fafa);
    p.velocity.set(.48 * sin(angle), random() * .65, .48 * cos(angle));
    if (random() < .35) {
      this.pools.star.spawn(x, y, z, .08, .34, 0xffef87).velocity.set(sin(angle), .7, cos(angle));
    }
  }

  update(dt: number) {
    const obj = this.dummy;
    for (const kind of this.kinds) {
      const { slots, mesh } = this.pools[kind];
      mesh.count = 0;
      for (const p of slots) {
        if (p.age >= p.life) continue;
        p.age += dt;
        const t = Math.min(1, p.age / p.life);
        const scale = p.size * (1 - t * t);
        if (kind === 'ring') {
          obj.rotation.set(-PI / 2, 0, 0);
          obj.scale.setScalar(p.size * (.14 + 1 - (1 - t) ** 3));
          p.color.setScalar(1 - t * t);
        } else {
          const feather = kind === 'feather';
          const cloud = kind === 'cloud';
          p.velocity.y -= dt * (cloud ? 0 : feather ? 5 : 14);
          p.position.addScaledVector(p.velocity, dt);
          if (p.position.y < .05 && p.velocity.y < 0) {
            p.position.y = .05;
            p.velocity.multiplyScalar(.52);
            p.velocity.y *= -.76;
          }
          const roll = p.roll + p.spin * p.age;
          obj.rotation.set(.34 * sin(roll), feather ? 3 * sin(roll) : .56 * sin(roll * 2), roll);
          obj.scale.setScalar(scale);
        }
        obj.position.copy(p.position);
        obj.updateMatrix();
        mesh.setMatrixAt(mesh.count, obj.matrix);
        mesh.setColorAt(mesh.count++, p.color);
      }
      if (mesh.count) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
      }
    }
    for (const label of this.labels) {
      const sprite = label.sprite;
      if (!sprite.visible) continue;
      label.age += dt;
      const t = label.age / .9;
      sprite.visible = t < 1;
      sprite.material.opacity = 1 - T.MathUtils.smoothstep(t, .62, 1);
      sprite.position.y = label.base + 1.3 * (1 - Math.exp(-t * 3));
      const s = (.54 + .16 * label.power) * (1 - Math.exp(-13 * t) * cos(25 * t));
      sprite.scale.set(s * 4, s, 1);
    }
  }
}
