import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { makePepper } from '../three/pepper';
import { makePinch, makeSnack } from '../three/snacks';
import { makeRoutine } from '../three/pepperRoutine';
import type { Play, Cue } from './PepperPlay';

const labels = ['큰 후추', '작은 후추', '뼈다귀 쿠키', '하트 쿠키', '닭다리', '간식 집어 든 손'];
const handIndex = 5;
const cookieOffset = 38;
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max));

export default function Playground({ play, onFail, cue, signal }: {
  play: Play; onFail: () => void; cue: Cue | null; signal: (value: Cue | null) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const current = useRef({ play, cue });
  current.current = { play, cue };
  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch { onFail(); return; }
    const canvas = renderer.domElement;
    el.prepend(canvas);
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(0,1,1,0,1,1200);
    camera.position.z = 600;
    const sun = new THREE.DirectionalLight(0xfff6e9, 2.05);
    sun.position.set(-3, 5, 6);
    scene.add(sun, new THREE.HemisphereLight(0xfffaff,0xffd9ce,1.9));
    const dogs = [makePepper(true), makePepper(false)];
    const pinch = makePinch();
    scene.add(pinch);
    // Keep the whole sleeve inside the draggable area. Both pups aim for the fingertips.
    const hand = new THREE.Group();
    const grip = makePinch();
    grip.scale.x = -1;
    grip.position.x = cookieOffset/1.35;
    const cookie = makeSnack(1);
    cookie.position.copy(grip.position);
    hand.add(grip,cookie);
    const items = [...dogs.map(d => d.root), ...[0,1,2].map(makeSnack), hand].map((root,i) => {
      root.visible = false;
      scene.add(root);
      const height = [139,103,44,44,44,72][i];
      const width = [86,68,44,44,44,128][i];
      const button = el.querySelectorAll('button')[i];
      button.style.width = width+'px';
      button.style.height = height+'px';
      return { root, button, i, height, width, x:0, y:0, age:0, active:false, following:false, speed:0 };
    });
    type Item = typeof items[number];
    let w = 0, h = 0, held: Item | null = null;
    let drag: { item:Item; id:number; x:number; y:number; startX:number; startY:number; drop:boolean } | null = null;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const routine = makeRoutine(scene, reduced);
    function move(p:Item,x:number,y:number) {
      p.x = clamp(x, p.width/2, w-p.width/2);
      p.y = clamp(y, p.height/2+3, h-p.height/2-5);
    }
    function resize() {
      const nw = el.clientWidth, nh = el.clientHeight;
      const sx = nw/(w||1), sy = nh/(h||1);
      w = nw; h = nh;
      renderer.setSize(w,h);
      camera.right = w; camera.top = h;
      camera.updateProjectionMatrix();
      items.forEach(p => move(p,p.x*sx,p.y*sy));
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    function select(p: Item | null) {
      held = p;
      for (const item of items) {
        item.following = false;
        if (item.i>=2 && item.i!==handIndex) item.button.setAttribute('aria-pressed', String(item === held));
      }
    }
    const events = new AbortController();
    const opts = {signal: events.signal};
    for (const p of items) {
      const b = p.button;
      b.addEventListener('pointerdown', e => {
        if (drag || e.button !== 0) return;
        if (current.current.cue && p.i!==handIndex) signal(null);
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        drag = {item:p,id:e.pointerId,x:e.clientX,y:e.clientY,startX:p.x,startY:p.y,drop:held===p};
        if (p.i>=2 && p.i!==handIndex && p!==held) select(p);
        if (p.i<2 && held) select(null);
      },opts);
      b.addEventListener('pointermove', e => {
        if (!drag || drag.id!==e.pointerId) return;
        const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
        if (Math.hypot(dx,dy)>4) drag.drop = false;
        move(p,drag.startX+dx,drag.startY+dy);
        if (p.i<2) p.following=false;
      },opts);
      b.addEventListener('pointerup', e => {
        if (drag?.id!==e.pointerId) return;
        if (drag.drop) select(null);
        drag=null;
      },opts);
      b.addEventListener('lostpointercapture', () => { if (drag?.item===p) drag=null; },opts);
      b.addEventListener('click', e => {
        if (e.detail===0 && p.i>=2 && p.i!==handIndex) select(held===p ? null : p);
      },opts);
      b.addEventListener('keydown', e => {
        if (current.current.cue && (p.i!==handIndex || e.key==='Escape')) signal(null);
        if (e.key==='Escape' || (p.i<2 && e.key.startsWith('Arrow'))) select(null);
        if (!e.key.startsWith('Arrow')) return;
        e.preventDefault();
        move(p,p.x+ (e.key==='ArrowLeft'?-16:e.key==='ArrowRight'?16:0),
          p.y+ (e.key==='ArrowUp'?-16:e.key==='ArrowDown'?16:0));
      },opts);
    }

    const whine = el.querySelector<HTMLElement>('.pepper-whine')!;
    const pups = items.slice(0,2);
    let last = performance.now();
    renderer.setAnimationLoop(now => {
      const dt = clamp((now-last)/1000,0,.06);
      last = now;
      const { play: state, cue: action } = current.current;
      const lifting = action?.kind === 'lift';
      const handle = items[handIndex];
      if (lifting && !handle.active) move(handle,w/2-cookieOffset,h-190);
      whine.hidden = !lifting || !state.small;
      if (routine.update(action, state, now)) signal(null);
      if ((!state.snacks || action) && held) select(null);
      for (const p of pups) {
        if (held && p.active && drag?.item!==p && Math.hypot(held.x-p.x,held.y-p.y+p.height*.21)<155) p.following=true;
      }
      const target = lifting ? { x: handle.x+cookieOffset, y: handle.y } : held;
      const both = state.big && state.small && (lifting || (items[0].following && items[1].following));
      for (const p of items) {
        const { i,root,button:b,height,width } = p;
        const active = i===0 ? state.big : i===1 ? state.small : i===handIndex ? lifting : state.snacks;
        if (active!==p.active) {
          p.active = active;
          p.age=0; p.following=false; p.speed=0;
          if (drag?.item===p) drag=null;
          if (i<2) move(p,w*(i === 0 ? .28 : .72), h-height/2-15);
          else if (i!==handIndex) move(p,w/2+(i-3)*Math.min(76,w*.26), Math.max(52,h-210));
        }
        // Pause loose treats during cues without resetting their drag positions.
        const visible = active && (i < 2 || i===handIndex || !action);
        if (visible !== root.visible) {
          root.visible = visible;
          b.hidden = !visible;
          if (!visible && drag?.item === p) drag = null;
        }
        if (!visible) continue;
        p.age += dt;
        const pop = reduced ? 1 : 1-Math.exp(-9*p.age)*Math.cos(13*p.age);
        if (i<2) {
          let speed=0;
          const following = lifting || p.following;
          if (following && target && drag?.item!==p) {
            // Approach from opposite sides. Shift both landing spots together at the edges.
            const center = clamp(target.x,96,w-96);
            const nearFloor = target.y > h-height*.71-24;
            const side = target.x < w/2 ? 1 : -1;
            const floorBlend = THREE.MathUtils.smoothstep(target.y,h-176,h-36);
            const tx = both ? center+(i===0?-48:48)
              : lifting ? target.x+floorBlend*clamp(w/2-target.x,-56,56)
              : target.x+(nearFloor ? side*62 : 0);
            const ty = lifting
              ? target.y + THREE.MathUtils.lerp(height/2+45,-height/2-40,floorBlend)
              : target.y+height*.21+47;
            const dx=clamp(tx,width/2,w-width/2)-p.x;
            const dy=clamp(ty,height/2+3,h-height/2-5)-p.y;
            const d=Math.hypot(dx,dy);
            if (d>1) {
              const step=Math.min(d,dt*Math.min(i===0?218:195,d*6));
              move(p,p.x+dx*step/d,p.y+dy*step/d);
              speed=Math.min(1,d/30);
            }
          }
          p.speed+=(speed-p.speed)*(1-Math.exp(-14*dt));
          const yaw=target && following ? clamp((target.x-p.x)/100,-.85,.85) : action ? 0 : i === 0 ? .24 : -.24;
          const spin = i === 0 ? routine.spin() : 0;
          const turning = spin > 0 && spin < 6*Math.PI;
          root.rotation.y = turning ? spin : THREE.MathUtils.lerp(
            THREE.MathUtils.euclideanModulo(root.rotation.y+Math.PI,2*Math.PI)-Math.PI,
            yaw,1-Math.exp(-8*dt));
          root.scale.setScalar(height/100*pop);
          const pose = routine.pose(i,p.x,w);
          dogs[i].animate(reduced ? 0 : now/1000, reduced ? 0 : turning ? .85 : p.speed, following || turning, pose);
          root.position.set(p.x,h-p.y-height/2,0);
          if (lifting && i===1) {
              root.position.y = Math.min(root.position.y,Math.max(0,h-188));
              const x = clamp(p.x+(p.x<w/2?-12:12),38,w-38);
              const y = Math.max(3,h-root.position.y-height-40-(pose.jump ?? 0)*42);
              whine.style.transform = 'translate('+x+'px,'+y+'px) translateX(-50%)';
          }
          routine.place(i,dogs[i]);
        } else if (i===handIndex) {
          root.scale.setScalar(1.35*pop);
          root.position.set(p.x,h-p.y,240);
          b.style.zIndex = '5';
        } else {
          root.scale.setScalar(pop*(held===p?1.15:1));
          root.position.set(p.x,h-p.y,held===p?240:120);
          b.style.zIndex = held===p?'4':'2';
        }
        b.style.transform='translate('+(p.x-width/2)+'px,'+(p.y-height/2)+'px)';
      }
      pinch.visible=!!held;
      if (held) {
        pinch.position.copy(held.root.position);
        pinch.scale.x=held.x>w-79?-1:1;
        held.button.style.setProperty('--grip-offset',pinch.scale.x>0?'22px':'-52px');
      }
      renderer.render(scene,camera);
    });
    return () => {
      events.abort(); ro.disconnect();
      renderer.setAnimationLoop(null);
      scene.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          for (const m of [obj.material].flat()) m.dispose();
        }
      });
      renderer.dispose(); canvas.remove();
    };
  },[]);
  return <div ref={host} className="pointer-events-none absolute inset-0">
    <span className="pepper-whine font-round" role="status" hidden>낑낑…</span>
    {labels.map((name,i)=><button key={name} type="button" data-play-item aria-label={name} hidden
      className="pointer-events-auto absolute left-0 top-0 touch-none cursor-grab rounded-full active:cursor-grabbing focus-visible:outline-pink"
      style={{clipPath:i<2?'ellipse(49% 50%)':undefined}} />)}
  </div>;
}
