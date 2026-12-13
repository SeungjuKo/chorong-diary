import { Wardrobe } from './outfit';
import { closet } from './closet';
import * as T from 'three';
import { ParrotRig } from '../three/parrotRig';

const { sin, cos, exp } = Math;
const { clamp, damp, smoothstep } = T.MathUtils;

export class ChorongActor {
  readonly wardrobe:Wardrobe;
  readonly root = new T.Group();
  private readonly rig: ParrotRig;
  private readonly body = new T.Group();
  private time = 0;
  private phase = 0;
  private wing = 0;
  private bank = 0;
  private pitch = 0;
  private blinkIn = 1.2;
  private peckTime = Infinity;
  private flapTime = Infinity;
  private impactTime = Infinity;
  private springTime = 1;
  private stretch = false;

  constructor(model: T.Group, clips: T.AnimationClip[]) {
    this.root.add(this.body);
    this.body.add(model);
    model.scale.setScalar(2.04);
    this.rig = new ParrotRig(model, clips);
    model.traverse(node => {
      if (!(node instanceof T.Mesh)) return;
      node.frustumCulled = false;
      for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
        if (!(mat instanceof T.MeshStandardMaterial) || !mat.name.startsWith('Feather')) continue;
        mat.emissiveMap = mat.map;
        mat.emissive.setRGB(.11, .10, .09);
        mat.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
            float edge = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
            outgoingLight += vec3(1.0, .69, .36) * pow(edge, 2.6) * .78;
            #include <opaque_fragment>
          `);
        };
      }
    });
    this.wardrobe=new Wardrobe(model);
    this.wardrobe.dress(closet().look);
    this.update(0, 0, 0, 0, 0, 0);
  }

  impulse(kind: 'flap' | 'hit' | 'land' | 'peck') {
    if (kind === 'peck') {
      this.peckTime = 0;
      return;
    }
    this.springTime = 0;
    this.stretch = kind === 'flap';
    if (this.stretch) {
      this.flapTime = 0;
      this.phase = Math.PI / 2;
      this.wing = 1;
    } else {
      this.flapTime = Infinity;
      if (kind === 'hit') this.impactTime = 0;
    }
  }

  update(dt: number, vx: number, vy: number, vz: number, yaw: number, dance: number) {
    this.time += dt;
    this.blinkIn -= dt;
    if (this.blinkIn < -.14) this.blinkIn = Math.random() < .17 ? .09 : 1.6 + Math.random() * 2.5;
    const blink = Math.max(1 - smoothstep(this.impactTime, .04, .14),
      Math.max(0, 1 - Math.abs(this.blinkIn + .065) / .065));
    const speed = clamp(Math.hypot(vx, vz) / 6, 0, 1);
    const beat = sin(this.time * 10);
    const sway = dance * sin(this.time * 5);
    const lift = exp(-this.flapTime * 8);
    const side = vx * cos(yaw) - vz * sin(yaw);
    this.bank = damp(this.bank, clamp(-side * .07, -.42, .42), 12, dt);
    this.pitch = damp(this.pitch, .13 * speed - clamp(vy * .048, -.32, .4), 14, dt);

    // 45 ms wind-up, 60 ms strike and 90 ms return.
    const t = this.peckTime;
    const peck = -.32 * smoothstep(t, 0, .045) + 1.32 * smoothstep(t, .045, .075)
      - smoothstep(t, .105, .195);
    const spring = exp(-12 * this.springTime) * cos(24 * this.springTime);
    const width = 1 + (this.stretch ? -.18 : .28) * spring;
    const height = 1 + (this.stretch ? .25 : -.28) * spring;
    this.root.rotation.y = yaw;
    this.body.scale.set(width, height, width);
    this.body.rotation.set(this.pitch + peck * .31, .24 * sway, this.bank + .19 * sway);
    this.body.position.y = .15 * dance * Math.abs(beat) + .07 * lift
      + .055 * speed * Math.abs(sin(this.time * 12));

    const rig = this.rig;
    rig.begin(dt);
    rig.rotate('neck', .64 * peck + .16 * beat * dance);
    rig.rotate('head', -.28 * peck - this.pitch * .6 + .07 * sin(this.time * 3),
      .18 * sin(this.time * 2) - .3 * sway, -.55 * this.bank + .07 * sin(this.time * 4));
    rig.rotate('tail', 1.03 + .07 * sin(this.time * 5), .19 * sway);
    rig.morph('eyeCloseL', blink);
    rig.morph('eyeCloseR', blink);
    rig.morph('beakOpen', smoothstep(t, 0, .05) - smoothstep(t, .075, .105)
      + .28 * dance * Math.max(0, beat) * smoothstep(t, .105, .195));
    rig.morph('fluff', .2 + .18 * sin(this.time * 4) + .55 * Math.max(0, 1 - height) / .28);
    rig.morph('crestUp', Math.max(lift, dance, Math.max(0, peck)));

    this.wing = damp(this.wing, Math.max(dance, .34 * speed,
      Math.abs(vy) > .1 || this.flapTime < .24 ? 1 : 0), 15, dt);
    for (const sign of [1, -1] as const) {
      const suffix = sign === 1 ? 'L' : 'R';
      const stroke = 1.32 + .79 * sin(this.phase) + .22 * sign * sway;
      rig.rotate(`wing${suffix}`, .46 - 1.05 * this.wing, 0, sign * stroke * this.wing, 'ZYX');
      rig.rotate(`wingMid${suffix}`, 0, 0, sign * .33 * this.wing * sin(this.phase - .7));
      rig.rotate(`wingTip${suffix}`, 0, 0, sign * .45 * this.wing * sin(this.phase - 1.3));
    }
    this.phase += dt * (20 + 13 * lift);
    this.springTime += dt;
    this.peckTime += dt;
    this.flapTime += dt;
    this.impactTime += dt;
  }

  dispose() {
    this.rig.mixer.stopAllAction();
    this.rig.mixer.uncacheRoot(this.rig.root);
  }
}
