import {wearSaved} from '../arcade/outfit';
import { makeSeedMeal } from './seed';
import { makeHand } from './hand';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ParrotRig } from './parrotRig';
import { inspectGlb } from './inspectGlb';

export type ParrotState = 'IDLE' | 'FLYING' | 'PERCHED' | 'HAPPY_PETTING' | 'ANGRY_BITING' | 'HEAD_BOBBING';
export type LineKind = 'tap' | 'pet' | 'angry' | 'random';

export interface ParrotHooks {
  /** 횃대 요소 찾기 (perchRegistry) */
  perch(id: string): HTMLElement | undefined;
  finishBird(): void;
  say(text: string): void;
  line(kind: LineKind): string;
  hearts(x: number, y: number, n: number): void;
  /** 매 프레임 머리 위 화면 좌표 (말풍선 위치) */
  anchor(x: number, y: number): void;
  fail(err: unknown): void;
  state?(s: ParrotState): void;
}

const MODEL_URL = '/parrot.glb';
const S = 120; // 모델 1 단위 = 120px
const BODY_Y = 0.34; // 발 → 몸 중심 (모델 단위)
const CAM_DIST = 900;
const TAU = Math.PI * 2;
const NON_INTERACTIVE = 'button, a, input, textarea, select, label, summary, [role="button"], [role="switch"], [contenteditable], [data-no-fly]';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const damp = (cur: number, target: number, k: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-k * dt));
const dampAngle = (cur: number, target: number, k: number, dt: number) => {
  let d = target - cur;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return cur + d * (1 - Math.exp(-k * dt));
};
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const bump = (t: number, start: number, len: number) => (t < start || t > start + len ? 0 : Math.sin(((t - start) / len) * Math.PI));
const rand = (a: number, b: number) => a + Math.random() * (b - a);

interface Flight {
  curve: THREE.CatmullRomCurve3;
  dur: number;
  t: number;
  prevU: number;
  homeAtStart: THREE.Vector2;
  after: ParrotState;
}
type Region = 'pet' | 'dislike' | 'hand';
interface Gesture { id: number; x0: number; y0: number; t0: number; lx: number; ly: number; lt: number; moved: number; region: Region; speeds: number[] }

/**
 * 앱 화면 위 투명 캔버스에 3D 초롱이를 그리고, 상태 머신으로 반응을 만든다.
 * 좌표: "px 공간" = 컨테이너 기준 CSS 픽셀(x 오른쪽, y 아래, z 화면 밖으로)
 */
export class ParrotController {
  state: ParrotState = 'IDLE';
  private stateT = 0;
  private time = 0;
  private renderer!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 10, 4000);
  private bird = new THREE.Group();
  private model: THREE.Object3D | null = null;
  private rig: ParrotRig | null = null;
  private raycaster = new THREE.Raycaster();
  private w = 1;
  private h = 1;
  private raf = 0;
  private last = 0;
  private disposed = false;
  private ro: ResizeObserver | null = null;
  private reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  // 위치·자세
  private pos = new THREE.Vector3(-999, -999, 0); // 발 위치 (px 공간)
  private placed = false;
  private perchId = '';
  private playBottom = 0;
  private useBottom = false;
  private visibleFor = 0;
  private hiddenFor = 0;
  private flight: Flight | null = null;
  private flapPhase = 0;
  private bankAxis = new THREE.Vector3(0, 0, 1);
  private squashT = 9;

  // 부드럽게 따라가는 값(P)과 목표(T)
  private P = { eye: 0, beak: 0, fluff: 0, crest: 0, hy: 0, hp: 0, hr: 0, neck: 0, lunge: 0, scale: 1, flap: 0, tail: 0, yaw: 0.4, pitch: 0, bank: 0, bob: 0 };
  private T = { ...this.P };

  // 타이머
  private nextBlink = 2;
  private blinkT = 9;
  private nextLook = 0;
  private nextAct = rand(10, 18);
  private idleFor = 0;
  private autoFlyAfter = rand(35, 65);
  private bobCount = 4;
  private heartT = 0;

  // 입력
  private hand = makeHand();
  private meal = makeSeedMeal();
  private birdAction: 'seed' | 'palm' | null = null;
  private mealTime = 0;
  private palmReady = false;
  private beakTip = new THREE.Vector3();
  private tip = new THREE.Vector2(46, 0);
  private manual = false;
  private dragging = false;
  private origin = new THREE.Vector2();
  private cuddle = 0;
  private contactSide = 1;
  private gesture: Gesture | null = null;
  private swallowClick = false;
  private taps: number[] = [];
  private lastEmptyTap = { t: 0, x: 0, y: 0 };
  private pointer = { x: 0, y: 0, t: -9 };
  private lastPetMove = 0;
  private petDir = 0;
  private hoverCheck = 0;

  constructor(private container: HTMLElement, private hooks: ParrotHooks) {
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch (e) {
      hooks.fail(e);
      return;
    }
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.setClearColor(0x000000, 0);
    Object.assign(r.domElement.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    container.prepend(r.domElement);

    // 부드러운 환경광 + 키 라이트 + 뒤쪽 림 라이트(깃털 윤곽)
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.85;
    pmrem.dispose();
    this.scene.add(new THREE.HemisphereLight(0xfff4f7, 0xe8d6dd, 0.35));
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(300, 600, 700);
    const rim = new THREE.DirectionalLight(0xffd3e4, 2.4);
    rim.position.set(-400, 350, -700);
    this.scene.add(key, rim, this.bird, this.hand, this.meal.root);
    this.hand.visible = false;
    this.camera.position.set(0, 0, CAM_DIST);

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.listen();
    this.load();
    this.raf = requestAnimationFrame(this.loop);
  }

  /* ---------------- 준비 ---------------- */
  private async load() {
    try {
      const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
      if (this.disposed) return;
      if (import.meta.env.DEV || location.search.includes('debug3d')) inspectGlb(gltf.scene, gltf.animations);
      gltf.scene.traverse(o => { o.frustumCulled = false; });
      gltf.scene.position.y = -BODY_Y; // 몸 중심을 회전 중심으로
      this.model = gltf.scene;
      this.bird.add(gltf.scene);
      this.bird.scale.setScalar(S);
      this.rig = new ParrotRig(gltf.scene, gltf.animations);
      wearSaved(gltf.scene);
      if (this.rig.missing.length && import.meta.env.DEV) console.info('[3D] 없는 항목은 절차적 동작으로 대신:', this.rig.missing);
      // 화면 오른쪽 위 밖에서 날아 들어온다
      this.pos.set(this.w + 80, 40, 0);
      this.placed = true;
      this.startFlight([], 'PERCHED');
    } catch (e) {
      this.hooks.fail(e);
    }
  }

  private measurePlayArea() {
    const bar = this.container.parentElement?.querySelector('.bird-actions');
    this.playBottom = bar ? bar.getBoundingClientRect().top - this.container.getBoundingClientRect().top : this.h-95;
  }

  private resize() {
    const r = this.container.getBoundingClientRect();
    this.w = Math.max(1, r.width);
    this.h = Math.max(1, r.height);
    this.measurePlayArea();
    this.tip.set(clamp(this.tip.x, 37, this.w - 37), clamp(this.tip.y || this.h - 166, 78, this.playBottom - 52));
    if (this.manual) this.moveBird(this.pos.x, this.pos.y);
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.camera.fov = (2 * Math.atan(this.h / 2 / CAM_DIST) * 180) / Math.PI; // z=0 평면에서 1단위 = 1px
    this.camera.updateProjectionMatrix();
  }

  playBird(action: 'seed' | 'palm' | null) {
    this.birdAction = action;
    this.mealTime = 0;
    this.meal.root.visible = this.hand.visible = this.palmReady = false;
    this.cuddle = 0;
    if (action === 'seed') this.manual = false;
  }

  private updateMeal(dt: number) {
    const t = this.mealTime += dt;
    const reach = bump(t,.68,.6);
    const bite = t<1.28 || t>3.28 ? 0 : Math.sin((t-1.05)*Math.PI*2)**2;
    const T = this.T;
    T.yaw = -1.06;
    T.hy = -.1;
    T.hp = .13*reach + .22*bite - .2*bump(t,3.28,.55);
    T.hr = .08*bite;
    T.neck = T.lunge = T.bob = T.flap = T.crest = T.fluff = 0;
    T.pitch = .06;
    T.tail = -.9;
    T.scale = 1 + .48*smooth(0,.58,t)*(1-smooth(3.54,4.2,t));
    T.eye = .85*bump(t,3.32,.52);
    T.beak = 1.3*reach + 1.35*bite;
    this.pos.x = damp(this.pos.x, this.w*.65, 8,dt);
    this.pos.y = damp(this.pos.y, clamp(this.h*.38,198,345), 8,dt);
    this.pos.z = damp(this.pos.z,0,8,dt);
  }

  private placeMeal() {
    const head = this.model?.getObjectByName('head');
    if (head) {
      // Tip between the hooked upper beak and the lower jaw, in head bone space.
      head.localToWorld(this.beakTip.set(0,-.04,.206));
    } else if (!this.rig?.bonePosition('jaw',this.beakTip)) {
      this.beakTip.copy(this.bird.position);
    }
    this.beakTip.project(this.camera);
    this.meal.update(this.mealTime,this.beakTip.x*this.w/2,this.beakTip.y*this.h/2,-1);
    if (this.mealTime>=4.2) {
      this.playBird(null);
      this.setState('PERCHED');
      this.hooks.finishBird();
    }
  }

  setPerch(id: string) {
    if (id === this.perchId) return;
    this.perchId = id;
    this.measurePlayArea();
    this.hand.scale.x = this.tip.x < this.w / 2 ? -1 : 1;
    if (id === 'settings') this.playBird(null);
    if (id === 'settings') {
      this.flight = null;
      this.setState('PERCHED');
    }
    this.manual = false;
    this.cuddle = 0;
    this.useBottom = false;
    if (id !== 'settings' && this.placed && this.state !== 'FLYING') this.startFlight([], 'PERCHED');
  }

  /* ---------------- 횃대 ---------------- */
  private bottomPerch() {
    return new THREE.Vector2(this.w - 58, this.playBottom - 50);
  }
  private perchPoint(): { p: THREE.Vector2; visible: boolean } {
    // 달력 전체가 보일 때는 마지막 주 날짜 위에 앉지 않는다.
    const calendar = this.perchId === 'daily' ? this.hooks.perch('calendar') : undefined;
    const onCalendar = calendar && calendar.getBoundingClientRect().top - this.container.getBoundingClientRect().top >= 112;
    const el = onCalendar ? calendar : this.hooks.perch(this.perchId);
    const cr = this.container.getBoundingClientRect();
    if (!el) return { p: this.bottomPerch(), visible: false };
    const r = el.getBoundingClientRect();
    const p = new THREE.Vector2(clamp(r.right - cr.left - (onCalendar || this.perchId === 'calendar' ? 69 : 43), 46, this.w - 46), r.top - cr.top + 2);
    return { p, visible: r.width > 0 && p.y > 112 && p.y < this.playBottom - 25 };
  }
  private home() {
    return this.useBottom ? this.bottomPerch() : this.perchPoint().p;
  }

  /* ---------------- 비행 ---------------- */
  /** 현재 위치 → (경유점) → 횃대. 3D 캐트멀-롬(베지어 계열) 곡선 */
  startFlight(via: THREE.Vector3[], after: ParrotState = 'PERCHED') {
    if ((this.birdAction === 'seed' && this.mealTime > 0) || !this.model || this.dragging || this.perchId === 'settings') return;
    this.manual = false;
    this.cuddle = 0;
    const dest2 = this.home();
    const start = this.pos.clone();
    const dest = new THREE.Vector3(dest2.x, dest2.y, 0);
    const dir = Math.sign((via[0]?.x ?? dest.x) - start.x) || 1;
    const pts = [start, start.clone().add(new THREE.Vector3(dir * 26, -58, 40)), ...via];
    const lastDir = Math.sign(dest.x - (via[via.length - 1]?.x ?? start.x)) || dir;
    pts.push(dest.clone().add(new THREE.Vector3(-lastDir * 46, -64, 30)), dest);
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const len = curve.getLength();
    this.flight = { curve, dur: clamp(len / 380, 1.1, 5), t: 0, prevU: 0, homeAtStart: dest2.clone(), after };
    this.setState('FLYING');
  }

  /** 화면 안을 한 바퀴 돌고 횃대로 */
  loopFlight(after: ParrotState = 'PERCHED') {
    if (!this.model || this.state === 'FLYING') return;
    const n = 2 + Math.floor(Math.random() * 2);
    const via: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) via.push(new THREE.Vector3(rand(50, this.w - 50), rand(100, this.h - 190), rand(-160, 160)));
    this.startFlight(via, after);
  }

  /** 지정한 곳을 지나서 횃대로 */
  flyThrough(x: number, y: number) {
    if (!this.model || this.state === 'FLYING') return;
    this.startFlight([new THREE.Vector3(clamp(x, 40, this.w - 40), clamp(y, 80, this.h - 150), 90)], 'PERCHED');
  }

  private updateFlight(dt: number) {
    const f = this.flight!;
    f.t += dt;
    const lin = Math.min(1, f.t / f.dur);
    const u = 0.5 - 0.5 * Math.cos(lin * Math.PI); // 출발·도착은 천천히
    const p = f.curve.getPointAt(u);
    // 비행 중 화면이 스크롤되면 도착 지점도 따라간다
    const h = this.home();
    const k = smooth(0.5, 1, lin);
    this.pos.set(p.x + (h.x - f.homeAtStart.x) * k, p.y + (h.y - f.homeAtStart.y) * k, p.z);

    const T = f.curve.getTangentAt(u);
    const Tw = new THREE.Vector3(T.x, -T.y, T.z).normalize();
    const horiz = Math.hypot(Tw.x, Tw.z);
    if (horiz > 0.25) this.P.yaw = dampAngle(this.P.yaw, Math.atan2(Tw.x, Tw.z), 7, dt);
    const climb = Math.asin(clamp(Tw.y, -1, 1));
    let pitch = clamp(1.05 - climb * 0.75, 0.15, 1.55);
    pitch *= smooth(0, 0.1, lin); // 이륙: 서 있다가 몸을 눕힌다
    pitch = pitch * (1 - smooth(0.84, 1, lin)) + 0.12 * smooth(0.84, 1, lin); // 착지: 몸을 세운다
    this.P.pitch = damp(this.P.pitch, pitch, 8, dt);

    // 뱅킹: 곡률(옆 가속도)과 중력을 합친 방향으로 등을 기울인다
    const u2 = Math.min(1, u + 0.01);
    const T2 = f.curve.getTangentAt(u2);
    const len = f.curve.getLength();
    const speed = (len * (u - f.prevU)) / Math.max(dt, 1e-3);
    f.prevU = u;
    const kv = new THREE.Vector3(T2.x - T.x, -(T2.y - T.y), T2.z - T.z).divideScalar(Math.max(1e-3, (u2 - u) * len));
    const kLat = kv.sub(Tw.clone().multiplyScalar(kv.dot(Tw)));
    const desired = new THREE.Vector3(0, 900, 0).add(kLat.multiplyScalar(speed * speed)).projectOnPlane(Tw);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.P.pitch, this.P.yaw, 0, 'YXZ'));
    const back = new THREE.Vector3(0, 0, -1).applyQuaternion(q).projectOnPlane(Tw);
    let bank = 0;
    if (desired.lengthSq() > 1e-6 && back.lengthSq() > 1e-6) {
      desired.normalize(); back.normalize();
      bank = Math.atan2(Tw.dot(back.clone().cross(desired)), back.dot(desired));
    }
    this.bankAxis.copy(Tw);
    this.P.bank = damp(this.P.bank, clamp(bank, -0.85, 0.85) * (1 - smooth(0.85, 1, lin)), 6, dt);

    // 날갯짓 속도: 오를 때 빠르게, 내려갈 때는 활공, 이착륙은 세게
    let rate = 1.25 + 1.1 * Math.max(0, Math.sin(climb));
    if (Math.sin(climb) < -0.35) rate = 0.4;
    if (lin < 0.1 || lin > 0.84) rate = 2.1;
    this.T.flap = 1;
    this.flapRate = rate;

    if (lin >= 1) {
      this.flight = null;
      const end = this.home();
      this.pos.set(end.x, end.y, 0);
      this.squashT = 0;
      this.setState(f.after);
    }
  }
  private flapRate = 1;

  /* ---------------- 상태 머신 ---------------- */
  setState(s: ParrotState) {
    if (s === this.state && s !== 'FLYING') return;
    const prev = this.state;
    this.state = s;
    this.stateT = 0;
    if (s === 'IDLE') { this.idleFor = 0; this.nextAct = rand(9, 20); }
    if (s === 'HEAD_BOBBING') {
      this.bobCount = 3 + Math.floor(Math.random() * 3);
      const clip = this.rig?.clip('HeadBob');
      if (clip) { clip.reset(); clip.setLoop(THREE.LoopRepeat, Infinity); clip.timeScale = 1.2 / (4 * 0.27); clip.play(); }
    } else if (prev === 'HEAD_BOBBING') this.rig?.clip('HeadBob')?.fadeOut(0.15);
    if (s === 'ANGRY_BITING') {
      this.hooks.say(this.hooks.line('angry'));
      navigator.vibrate?.(40);
    }
    if (s === 'HAPPY_PETTING') { this.hooks.say(this.hooks.line('pet')); this.heartT = 0.2; }
    this.hooks.state?.(s);
  }

  private updateState(dt: number) {
    const T = this.T, t = this.stateT;
    // 기본값
    T.eye = 0; T.beak = 0; T.fluff = 0; T.crest = 0; T.lunge = 0; T.scale = 1; T.neck = 0; T.bob = 0;
    if (this.state !== 'FLYING') { T.flap = 0; T.pitch = 0.06; T.bank = 0; T.tail = -0.9; // 앉을 때 꼬리를 뒤로 들어 요일과 버튼을 가리지 않게 한다
    }

    // 바라볼 방향: 기본은 화면 가운데 쪽으로 3/4
    const faceCenter = 0.77 * Math.sign(this.w / 2 - this.pos.x || 1);

    switch (this.state) {
      case 'FLYING':
        T.tail = 0.25;
        T.hy = 0; T.hp = -0.15; T.hr = 0;
        break;

      case 'PERCHED': {
        T.yaw = faceCenter;
        // 착지 후 깃털 털기
        const shake = bump(t, 0.35, 0.5);
        T.fluff = shake;
        T.hy = 0.3 * Math.sin(t * 42) * shake;
        T.hp = 0; T.hr = 0;
        if (t > 1.1) this.setState('IDLE');
        break;
      }

      case 'IDLE': {
        this.idleFor += dt;
        T.yaw = faceCenter;
        // 고개를 휙휙 돌려 두리번(새 특유의 빠른 고개 움직임)
        if (this.time > this.nextLook) {
          T.hy = rand(-0.75, 0.75);
          T.hp = rand(-0.25, 0.2);
          T.hr = Math.random() < 0.3 ? rand(-0.4, 0.4) : 0;
          this.nextLook = this.time + rand(1.1, 3.4);
        }
        // 손가락(마우스)이 가까이 오면 쳐다본다
        const head = this.headScreen();
        if (this.time - this.pointer.t < 1.4 && Math.hypot(this.pointer.x - head.x, this.pointer.y - head.y) < 240) {
          T.hy = clamp((this.pointer.x - head.x) / 160, -0.8, 0.8) - this.P.yaw * 0.6;
          T.hp = clamp((this.pointer.y - head.y) / 220, -0.35, 0.4);
        }
        if (this.idleFor > 6 && this.idleFor % 9 < dt) T.tail = 0.3; // 가끔 꼬리 까딱
        if (this.time > this.nextAct) {
          const r = Math.random();
          if (r < 0.35) return this.setState('HEAD_BOBBING');
          if (r < 0.6) this.hooks.say(this.hooks.line('random'));
          this.nextAct = this.time + rand(10, 22);
        }
        if (!this.reduced && !this.gesture && this.perchId !== 'settings' && !document.hidden && this.idleFor > this.autoFlyAfter) {
          this.autoFlyAfter = rand(40, 80);
          this.loopFlight();
        }
        break;
      }

      case 'HAPPY_PETTING': {
        // 눈을 스르르 감고, 손길 쪽으로 고개를 기울이며 몸을 부풀린다
        T.eye = 0.88; T.fluff = 1; T.crest = 0.25; T.scale = 1.04;
        T.hr = 0.38 * this.petDir; T.hy = 0.12 * this.petDir; T.hp = 0.28;
        this.heartT -= dt;
        if (this.heartT <= 0) {
          const h = this.headScreen();
          this.hooks.hearts(h.x, h.y, 1);
          this.heartT = 0.5;
        }
        if (!this.gesture && this.time - this.lastPetMove > 0.7) this.setState(Math.random() < 0.4 ? 'HEAD_BOBBING' : 'IDLE');
        break;
      }

      case 'ANGRY_BITING': {
        // 카메라 쪽으로 몸을 돌려 부리를 크게 벌리고 두 번 쪼는 시늉, 목깃 바르르
        T.yaw = 0; T.crest = 1; T.beak = 1; T.fluff = 0.55; T.eye = 0.25;
        T.lunge = Math.max(bump(t, 0.12, 0.28), 0.85 * bump(t, 0.52, 0.28));
        T.hy = 0; T.hp = -0.05; T.hr = 0.05 * Math.sin(t * 75);
        if (t > 1.35) this.setState('IDLE');
        break;
      }

      case 'HEAD_BOBBING': {
        const bobDur = 0.27, total = this.bobCount * bobDur;
        T.yaw = faceCenter; T.fluff = 0.35; T.crest = 0.3; T.eye = 0.15;
        T.hy = 0; T.hr = 0; T.hp = 0;
        if (!this.rig?.clip('HeadBob')) T.bob = Math.max(0, Math.sin((Math.PI * t) / bobDur)) * (t < total ? 1 : 0); // 클립이 없을 때 폴백
        if (t > total + 0.1) this.setState('IDLE');
        break;
      }
    }
  }

  /* ---------------- 프레임 ---------------- */
  private loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0.016);
    this.last = now;
    if (!this.model || !this.rig) return;
    this.time += dt;
    this.stateT += dt;

    const feeding = this.birdAction === 'seed' && this.state !== 'FLYING';
    if (feeding && !this.mealTime) this.setState('PERCHED');
    if (this.birdAction === 'palm' && !this.palmReady && this.state !== 'FLYING') {
      const head = this.headScreen();
      this.hand.visible = this.palmReady = true;
      this.tip.set(clamp(head.x+(head.x>this.w/2?-20:20),37,this.w-37),clamp(head.y+17,78,this.playBottom-52));
      this.approachHand();
    }
    this.hand.position.set(this.tip.x - this.w / 2, this.h / 2 - this.tip.y, 0);
    if (this.dragging && this.gesture?.region === 'hand' && !this.cuddle && this.state !== 'HAPPY_PETTING') {
      this.approachHand();
    }
    if (this.state === 'FLYING' && this.flight) this.updateFlight(dt);
    else if (!feeding && !this.manual) this.followPerch(dt);
    if (this.cuddle > 0) this.nuzzle(dt);
    else {
      if (Math.abs(this.tip.x - this.pos.x) > 32) this.hand.scale.x = Math.sign(this.tip.x - this.pos.x);
      this.hand.rotation.z = this.hand.scale.x * 0.16;
    }
    if (feeding) this.updateMeal(dt);
    else this.updateState(dt);

    // 값 부드럽게 따라가기 (상태마다 반응 속도 다르게)
    const P = this.P, T = this.T;
    const fast = this.state === 'ANGRY_BITING' ? 22 : 9;
    P.eye = damp(P.eye, T.eye, this.state === 'HAPPY_PETTING' ? 2.2 : 10, dt);
    P.beak = damp(P.beak, T.beak, feeding ? 28 : fast, dt);
    P.fluff = damp(P.fluff, T.fluff, 3.5, dt);
    P.crest = damp(P.crest, T.crest, fast, dt);
    P.hy = damp(P.hy, T.hy, this.state === 'IDLE' ? 14 : 7, dt);
    P.hp = damp(P.hp, T.hp, 10, dt);
    P.hr = damp(P.hr, T.hr, 6, dt);
    P.lunge = damp(P.lunge, T.lunge, 26, dt);
    P.scale = damp(P.scale, T.scale, 4, dt);
    P.flap = damp(P.flap, T.flap, this.state === 'FLYING' ? 10 : 5, dt);
    P.tail = damp(P.tail, T.tail, 6, dt);
    P.bob = damp(P.bob, T.bob, 30, dt);
    if (this.state !== 'FLYING') {
      P.yaw = dampAngle(P.yaw, T.yaw, this.state === 'ANGRY_BITING' ? 14 : 4, dt);
      P.pitch = damp(P.pitch, T.pitch, 6, dt);
      P.bank = damp(P.bank, 0, 8, dt);
    }

    this.pose(dt);
    this.place();
    const h = this.headScreen();
    if (feeding) this.placeMeal();
    this.hooks.anchor(h.x, h.y);
    const hide = this.perchId === 'settings' && (!this.hooks.perch('settings') || h.y < 65);
    this.container.style.visibility = hide ? 'hidden' : '';
    this.renderer.render(this.scene, this.camera);
  };

  private followPerch(dt: number) {
    const { p, visible } = this.perchPoint();
    if (this.perchId === 'settings') {
      this.pos.set(p.x, p.y, 0);
      return;
    }
    // 횃대가 화면 밖으로 나가면 화면 아래쪽 횃대로, 다시 보이면 돌아간다
    if (visible) { this.visibleFor += dt; this.hiddenFor = 0; } else { this.hiddenFor += dt; this.visibleFor = 0; }
    const calm = this.state === 'IDLE' || this.state === 'PERCHED';
    if (!this.useBottom && this.hiddenFor > 0.8 && calm) { this.useBottom = true; this.startFlight([], 'PERCHED'); return; }
    if (this.useBottom && this.visibleFor > 1.2 && calm) { this.useBottom = false; this.startFlight([], 'PERCHED'); return; }
    const target = this.useBottom ? this.bottomPerch() : p;
    this.pos.x = damp(this.pos.x, target.x, 14, dt);
    this.pos.y = damp(this.pos.y, target.y, 14, dt);
    this.pos.z = damp(this.pos.z, 0, 8, dt);
  }

  private pose(dt: number) {
    const rig = this.rig!, P = this.P;
    rig.begin(dt);
    // 날갯짓: 클립 우선, 없으면 뼈 회전 폴백
    const flapClip = rig.clip('Flap');
    if (flapClip) {
      if (P.flap > 0.01) {
        if (!flapClip.isRunning()) flapClip.play();
        flapClip.setEffectiveWeight(P.flap);
        flapClip.timeScale = this.flapRate;
      } else if (flapClip.isRunning()) flapClip.stop();
    } else if (P.flap > 0.01) {
      this.flapPhase += dt * TAU * this.flapRate / 0.6;
      const s = Math.sin(this.flapPhase);
      for (const [side, k] of [['L', 1], ['R', -1]] as const) {
        rig.rotate(`wing${side}`, -0.7 * P.flap, 0, k * (1.35 + 0.85 * s) * P.flap, 'ZYX');
        rig.rotate(`wingMid${side}`, 0, 0, k * 0.35 * Math.sin(this.flapPhase - 0.7) * P.flap);
        rig.rotate(`wingTip${side}`, 0, 0, k * 0.45 * Math.sin(this.flapPhase - 1.3) * P.flap);
      }
    }
    // 숨쉬기
    const breathe = Math.sin(this.time * 2.4);
    rig.rotate('chest', 0.02 * breathe);
    // 목·머리 (위협 시 앞으로 쭉, 고개 까딱)
    rig.rotate('neck', 0.55 * P.lunge + 0.32 * P.bob);
    rig.rotate('head', P.hp - 0.2 * P.bob - 0.25 * P.lunge, P.hy, P.hr);
    rig.rotate('tail', -P.tail * 0.6 + 0.03 * Math.sin(this.time * 1.7));
    // 부리: 아래턱 뼈가 있으면 뼈, 없으면 블렌드셰이프
    if (!rig.rotate('jaw', 0.5 * P.beak)) rig.morph('beakOpen', P.beak);
    // 눈 깜빡임
    if (this.time > this.nextBlink) { this.blinkT = 0; this.nextBlink = this.time + rand(2.2, 6); }
    this.blinkT += dt;
    const eye = clamp(P.eye + bump(this.blinkT, 0, 0.16), 0, 1);
    rig.morph('eyeCloseL', eye);
    rig.morph('eyeCloseR', eye);
    // 부풀기·머리깃 (블렌드셰이프 없으면 크기·떨림으로 대신)
    this.fluffFallback = rig.morph('fluff', P.fluff) ? 1 : 1 + 0.045 * P.fluff;
    const jitter = this.state === 'ANGRY_BITING' ? 0.15 * Math.sin(this.time * 90) : 0;
    rig.morph('crestUp', clamp(P.crest + jitter, 0, 1));
  }
  private fluffFallback = 1;

  private place() {
    const P = this.P;
    // 착지 스쿼시
    this.squashT += 1 / 60;
    const sq = this.squashT < 0.45 ? Math.sin((this.squashT / 0.45) * Math.PI * 2) * 0.12 * (1 - this.squashT / 0.45) : 0;
    const sy = 1 - sq, sx = 1 + sq * 0.6;
    const bob = this.state === 'HEAD_BOBBING' ? -2 * P.bob : 0;
    const z = this.pos.z + P.lunge * 70;
    const sc = S * P.scale * this.fluffFallback * (1 + P.lunge * 0.06);
    this.bird.position.set(this.pos.x - this.w / 2, this.h / 2 - this.pos.y + BODY_Y * sc * sy + bob, z);
    this.bird.scale.set(sc * sx, sc * sy, sc * sx);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(P.pitch, P.yaw, 0, 'YXZ'));
    this.bird.quaternion.setFromAxisAngle(this.bankAxis, P.bank).multiply(q);
  }

  private tmpV = new THREE.Vector3();
  /** 머리 꼭대기의 화면 좌표(px 공간) */
  private headScreen() {
    if (!this.rig || !this.rig.bonePosition('head', this.tmpV)) return { x: this.pos.x, y: this.pos.y - 60 };
    this.bird.updateMatrixWorld();
    this.rig.bonePosition('head', this.tmpV);
    this.tmpV.y += 0.12 * S;
    this.tmpV.project(this.camera);
    return { x: (this.tmpV.x * 0.5 + 0.5) * this.w, y: (-this.tmpV.y * 0.5 + 0.5) * this.h };
  }

  /* ---------------- 입력 ---------------- */
  private hit(cx: number, cy: number): Region | null {
    if (!this.model || this.state === 'FLYING') return null;
    const r = this.container.getBoundingClientRect();
    const x = cx - r.left, y = cy - r.top;
    // 먼저 대략적인 거리로 걸러 레이캐스트를 아낀다
    if (Math.hypot(x - this.pos.x, y - (this.pos.y - 30)) > 110) return null;
    this.raycaster.setFromCamera(new THREE.Vector2((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1), this.camera);
    const hits = this.raycaster.intersectObject(this.model, true).filter(h=>!h.object.userData.accessory);
    if (!hits.length) return null;
    const h = hits[0], name = h.object.name.toLowerCase();
    if (/feet|claw|beak/.test(name)) return 'dislike';
    if (name.includes('body')) {
      const local = this.model.worldToLocal(h.point.clone());
      if (local.z > 0.02 && local.y < 0.36) return 'dislike'; // 배
    }
    return 'pet';
  }

  private moveBird(x: number, y: number) {
    this.pos.set(clamp(x, 37, this.w - 37), clamp(y, 146, this.playBottom-8), 0);
  }

  private approachHand() {
    const head = this.headScreen();
    const dx = this.tip.x - head.x;
    const dy = this.tip.y - head.y;
    if (!this.hand.visible || Math.hypot(dx, dy - 6) > 100) return;
    this.contactSide = this.tip.x < 57 ? -1 : this.tip.x > this.w - 57 ? 1 : Math.sign(dx) || 1;
    this.manual = true;
    this.flight = null;
    this.cuddle = 3;
    this.setState('HAPPY_PETTING');
  }

  private nuzzle(dt: number) {
    this.cuddle = Math.max(0, this.cuddle - dt);
    this.lastPetMove = this.time;
    this.petDir = -this.contactSide;
    const head = this.headScreen();
    if (Math.hypot(this.tip.x - head.x, this.tip.y - head.y) > 118) {
      this.cuddle = 0;
      this.setState('PERCHED');
      return;
    }
    const wave = this.reduced ? 0 : Math.sin((3 - this.cuddle) * 8);
    const dx = this.tip.x - this.contactSide * (16 + wave * 3) - head.x;
    const dy = this.tip.y - 17 + 6 * wave - head.y;
    const step = 1 - Math.exp(-10 * dt);
    this.moveBird(this.pos.x + dx * step, this.pos.y + dy * step);
    this.T.yaw = this.contactSide * 0.24;
    this.hand.scale.x = this.contactSide;
    this.hand.rotation.z = this.contactSide * (0.16 + wave * 0.09);
  }

  private pressedDay: HTMLButtonElement | null = null;
  private onDown = (e: PointerEvent) => {
    if (this.birdAction === 'seed' || !this.model || this.gesture || !e.isPrimary || e.button !== 0) return;
    if (this.container.style.visibility === 'hidden' || document.querySelector('[role="dialog"]')) return;
    this.swallowClick = false;
    if ((e.target as Element)?.closest('.ac-entry,[role="dialog"],dialog, [data-pepper], input,textarea,select,[aria-modal="true"]')) return;
    const rect = this.container.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2((e.clientX - rect.left) / this.w * 2 - 1,
      1 - (e.clientY - rect.top) / this.h * 2), this.camera);
    const isHand = this.hand.visible && this.raycaster.intersectObject(this.hand, true).length > 0;
    const region = isHand ? 'hand' : this.hit(e.clientX, e.clientY);
    if (!region) return;
    // 날짜 위에 손이나 초롱이가 놓여도 짧은 탭으로 날짜를 선택할 수 있게 한다.
    const dateButton = (e.target as Element).closest<HTMLButtonElement>('[data-calendar-day]');
    this.pressedDay = dateButton;
    this.dragging = false;
    this.origin.set(isHand ? this.tip.x : this.pos.x, isHand ? this.tip.y : this.pos.y);
    if (e.isTrusted) this.container.setPointerCapture(e.pointerId);
    // 초롱이를 만진 손길은 아래 화면으로 넘기지 않는다
    e.stopPropagation();
    e.preventDefault();
    const now = performance.now();
    this.gesture = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: now, lx: e.clientX, ly: e.clientY, lt: now, moved: 0, region, speeds: [] };
    this.swallowClick = true;
  };

  private onMove = (e: PointerEvent) => {
    const r = this.container.getBoundingClientRect();
    this.pointer = { x: e.clientX - r.left, y: e.clientY - r.top, t: this.time };
    const g = this.gesture;
    if (!g || g.id !== e.pointerId) {
      if (e.pointerType === 'mouse' && this.time - this.hoverCheck > 0.06) {
        this.hoverCheck = this.time;
        const over = this.hit(e.clientX, e.clientY);
        this.container.style.cursor = '';
        document.body.style.cursor = over ? 'grab' : '';
      }
      return;
    }
    e.stopPropagation();
    const now = performance.now();
    const d = Math.hypot(e.clientX - g.lx, e.clientY - g.ly);
    g.moved += d;
    g.speeds.push(d / Math.max(1, now - g.lt));
    if (g.speeds.length > 6) g.speeds.shift();
    g.lx = e.clientX; g.ly = e.clientY; g.lt = now;
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    // Short strokes across the cheek still count as petting.
    const dragThreshold = g.region === 'hand' ? 4 : g.region === 'pet' ? 26 : 12;
    if (this.dragging || Math.hypot(dx, dy) > dragThreshold) {
      if (!this.dragging) {
        this.cuddle = 0;
        this.dragging = true;
        this.flight = null;
        if (g.region !== 'hand') this.manual = true;
        this.setState('PERCHED');
      }
      if (g.region === 'hand') {
        this.tip.set(clamp(this.origin.x + dx, 37, this.w - 37), clamp(this.origin.y + dy, 78, this.playBottom - 48));
        this.T.hy = clamp((this.tip.x - this.pos.x) / 120, -0.65, 0.65);
      } else this.moveBird(this.origin.x + dx, this.origin.y + dy);
      return;
    }
    if (g.region === 'hand' || g.moved < 14) return;
    // Only a change of direction counts as a stroke during a potential drag.
    if (g.moved - Math.hypot(dx, dy) < 4) return;
    if (g.region === 'dislike') { if (this.state !== 'ANGRY_BITING') this.setState('ANGRY_BITING'); return; }
    const avg = g.speeds.reduce((a, b) => a + b, 0) / g.speeds.length;
    if (avg > 3.2) { if (this.state !== 'ANGRY_BITING') this.setState('ANGRY_BITING'); return; } // 너무 거칠게 문지르면 화남
    if (this.state === 'ANGRY_BITING') return;
    const head = this.headScreen();
    this.petDir = clamp((e.clientX - r.left - head.x) / 60, -1, 1);
    this.lastPetMove = this.time;
    if (this.state !== 'HAPPY_PETTING') this.setState('HAPPY_PETTING');
  };

  private onUp = (e: PointerEvent) => {
    const g = this.gesture;
    if (!g || g.id !== e.pointerId) {
      this.emptyTap(e);
      return;
    }
    e.stopPropagation();
    this.gesture = null;
    window.setTimeout(() => { this.swallowClick = false; }, 350);
    const day = this.pressedDay;
    this.pressedDay = null;
    if (day && !this.dragging && g.moved < 8) {
      this.swallowClick = false;
      day.click();
      this.swallowClick = true;
      return;
    }
    if (this.dragging || g.region === 'hand') {
      this.dragging = false;
      if (!this.cuddle) this.approachHand();
      return;
    }
    if (g.moved >= 14) return; // 문지르기였다
    // 콕 누르기
    if (g.region === 'dislike') return this.setState('ANGRY_BITING');
    const now = this.time;
    this.taps = [...this.taps.filter(t => now - t < 1.6), now];
    if (this.taps.length >= 4) { this.taps = []; return this.setState('ANGRY_BITING'); } // 너무 빠른 연속 탭
    if (this.state === 'ANGRY_BITING' || this.state === 'HAPPY_PETTING') return;
    const h = this.headScreen();
    this.hooks.hearts(h.x, h.y, 3);
    this.hooks.say(this.hooks.line('tap'));
    this.P.hr = Math.random() < 0.5 ? 0.35 : -0.35; // 갸우뚱
    if (this.taps.length === 1 && Math.random() < 0.4) this.setState('HEAD_BOBBING');
  };

  private emptyTap(e: PointerEvent) {
    if (this.state === 'FLYING' || !this.model || this.perchId === 'settings') return;
    const target = e.target as Element | null;
    if (target?.closest?.(NON_INTERACTIVE)) return;
    const r = this.container.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) return;
    const now = this.time, last = this.lastEmptyTap;
    if (now - last.t < 0.32 && Math.hypot(x - last.x, y - last.y) < 40) {
      this.lastEmptyTap = { t: 0, x: 0, y: 0 };
      this.flyThrough(x, y); // 빈 곳 더블 탭 → 날아오기
    } else this.lastEmptyTap = { t: now, x, y };
  }

  private onClick = (e: MouseEvent) => {
    if (this.swallowClick) { e.stopPropagation(); e.preventDefault(); this.swallowClick = false; }
  };
  private onTouchMove = (e: TouchEvent) => {
    if (this.gesture) e.preventDefault(); // 쓰다듬는 동안 화면 스크롤 막기
  };
  private onCancel = (e: PointerEvent) => {
    if (this.gesture?.id !== e.pointerId) return;
    this.gesture = null;
    this.pressedDay = null;
    this.dragging = false;
    this.swallowClick = false;
  };

  private listen() {
    window.addEventListener('pointerdown', this.onDown, true);
    window.addEventListener('pointermove', this.onMove, true);
    window.addEventListener('pointerup', this.onUp, true);
    window.addEventListener('pointercancel', this.onCancel, true);
    window.addEventListener('click', this.onClick, true);
    window.addEventListener('touchmove', this.onTouchMove, { capture: true, passive: false });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    window.removeEventListener('pointerdown', this.onDown, true);
    window.removeEventListener('pointermove', this.onMove, true);
    window.removeEventListener('pointerup', this.onUp, true);
    window.removeEventListener('pointercancel', this.onCancel, true);
    window.removeEventListener('click', this.onClick, true);
    window.removeEventListener('touchmove', this.onTouchMove, true);
    document.body.style.cursor = '';
    this.scene.traverse(o => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      for (const mat of mats) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
        mat.dispose();
      }
    });
    this.scene.environment?.dispose();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}
