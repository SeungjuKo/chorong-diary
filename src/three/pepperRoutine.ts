import * as THREE from 'three';
import { makeHand } from './hand';
import { makePinch, makeSnack } from './snacks';
import type { makePepper } from './pepper';
import type { Cue, Play } from '../components/PepperPlay';

type Pup = ReturnType<typeof makePepper>;
const ease = THREE.MathUtils.smoothstep;
const servingSeconds = 3.15;

// All poses share a single clock, including when a frame is skipped.
export function makeRoutine(scene: THREE.Scene, reduced: boolean) {
  const palm = makeHand();
  const fingers = makePinch();
  const biscuit = makeSnack(1);
  scene.add(palm, fingers, biscuit);
  const contact = new THREE.Vector3();
  let cue: Cue | null = null;
  let start = 0;
  let time = 0;
  let target = -1;
  let phase = 0;
  let side = 1;
  let wave = 0;

  function update(next: Cue | null, play: Play, now: number) {
    palm.visible = fingers.visible = biscuit.visible = false;
    target = -1;
    if (next !== cue) { cue = next; start = now; }
    if (!cue) return false;
    time = (now-start)/1000;
    if (cue.kind === 'walk') return time >= (play.big && !reduced ? 4 : 2.15);
    if (cue.kind === 'lift') {
      target = play.small ? 1 : 0;
      return time >= 3.55;
    }
    const serving = Math.floor(time/servingSeconds);
    if (serving >= Number(play.big) + Number(play.small)) return true;
    target = play.big ? serving : 1;
    phase = time - serving * servingSeconds;
    return false;
  }

  function spin() {
    if (cue?.kind !== 'walk' || reduced) return 0;
    const t = THREE.MathUtils.clamp((time-1.15)/2.75, 0, 1);
    // Ramp up and brake over the outer tenths, with constant speed in between.
    const progress = t < .1 ? 5*t*t : t > .9 ? .9-5*(1-t)**2 : t-.05;
    return 6*Math.PI*progress/.9;
  }

  function pose(index: number, x: number, width: number) {
    if (cue?.kind === 'walk') {
      if (index === 0) return { tilt: ease(time,0,.3)*(1-ease(time,.76,1.14)) };
      const envelope = ease(time,0,.28)*(1-ease(time,1.72,2.15));
      const perk = reduced ? .75 : 1-.22*Math.sin(Math.max(0,time-.28)*4.3)**2;
      return { tilt: envelope*perk };
    }
    if (index !== target) return {};
    side = x < width/2 ? 1 : -1;
    if (cue?.kind === 'lift') {
      const beat = THREE.MathUtils.clamp((time-.35)/.72,0,4);
      const u = beat % 1;
      const jump = index === 1 && !reduced ? 4*u*(1-u) : 0;
      return { jump, chew: jump*.8 };
    }
    const bite = ease(phase,.46,1.36);
    const chew = Math.sin(bite*Math.PI*3)**2;
    const rub = ease(phase,1.43,1.83)*(1-ease(phase,2.76,3.15));
    wave = reduced ? 0 : Math.sin((phase-1.43)*10);
    return { side, chew, rub, wave };
  }

  function place(index: number, pup: Pup, width: number, height: number) {
    if (index !== target) return;
    if (cue?.kind === 'lift') {
      const rise = ease(time,0,.35)*(1-ease(time,3.25,3.55));
      const x = THREE.MathUtils.clamp(pup.root.position.x+side*50, 22, width-22);
      const y = Math.min(height-36,pup.root.position.y+105+65*rise);
      fingers.visible = biscuit.visible = true;
      fingers.position.set(x,y,200);
      fingers.scale.set(side*1.35,1.35,1.35).multiplyScalar(rise);
      biscuit.position.copy(fingers.position);
      biscuit.scale.setScalar(1.35*rise);
      return;
    }
    if (phase < 1.43) {
      pup.mouth.getWorldPosition(contact);
      const arriving = ease(phase,0,.48);
      const leaving = ease(phase,1.16,1.43);
      const distance = 1-arriving+leaving;
      fingers.visible = true;
      fingers.scale.set(.84*side, .84, .84).multiplyScalar(ease(phase,0,.2)*(1-leaving));
      fingers.position.set(contact.x+side*(4+distance*30),contact.y-2-distance*12,200);
      biscuit.position.copy(fingers.position);
      const remaining = 1-[.68,.98,1.27].reduce((sum,t)=>sum+ease(phase,t-.09,t+.04)/3,0);
      biscuit.visible = remaining > .01;
      biscuit.scale.setScalar(.72*remaining*ease(phase,0,.2));
    } else {
      pup.cheek.getWorldPosition(contact);
      const reach = ease(phase,1.43,1.78)*(1-ease(phase,2.8,3.15));
      palm.visible = true;
      palm.scale.set(side,1,1).multiplyScalar(reach*.87);
      palm.rotation.z = side*.16;
      palm.position.set(contact.x + side*(7+14*(1-reach)), contact.y+2+wave*3*reach, 180);
    }
  }
  return { update, pose, place, spin };
}
