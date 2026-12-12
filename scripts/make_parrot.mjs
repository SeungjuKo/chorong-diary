// 초롱이(그린칙 코뉴어) 3D 모델을 코드로 만들어 public/parrot.glb 로 저장한다.
// 실행: node scripts/make_parrot.mjs
// 구성: 부위별 분리 메쉬(몸·머리·날개·꼬리·부리 위/아래·눈·눈테·눈꺼풀·발) + 뼈대 + 표정 블렌드셰이프 + 기본 애니메이션
import fs from 'node:fs';
import zlib from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRMaterialsClearcoat, KHRMaterialsSheen } from '@gltf-transform/extensions';

const OUT = 'public/parrot.glb';
const TEX_SCALE = Number(process.env.TEX_SCALE ?? 0.75); // 앱용 기본값. 2.67 로 주면 몸통 4K

/* ---------------- 공통 도구 ---------------- */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const scale = (c, k) => c.map(v => v * k);
const frac = x => x - Math.floor(x);
function hash(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash(xi, yi, s), hash(xi + 1, yi, s), u), lerp(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v);
}
const fbm = (x, y, s = 0) => (vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 1) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 2) * 0.15);
const endEnv = (t, k = 10) => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), k)));

/* ---------------- 뼈대 (바인드 포즈는 회전 없음, 위치만) ---------------- */
// 키 약 1 (발바닥 y=0, 머리 꼭대기 y≈0.92), 앞쪽 +Z
const JOINTS = [
  ['root', null, [0, 0, 0]],
  ['hips', 'root', [0, 0.32, -0.03]],
  ['spine', 'hips', [0, 0.45, 0.0]],
  ['chest', 'spine', [0, 0.57, 0.03]],
  ['neck', 'chest', [0, 0.67, 0.05]],
  ['head', 'neck', [0, 0.77, 0.06]],
  ['jaw', 'head', [0, 0.745, 0.165]],
  ['tail', 'hips', [0, 0.16, -0.15]],
  ['tailTip', 'tail', [0, -0.12, -0.33]],
];
for (const [side, s] of [['L', 1], ['R', -1]]) {
  JOINTS.push(
    [`wing_${side}`, 'chest', [s * 0.14, 0.6, 0.0]],
    [`wingMid_${side}`, `wing_${side}`, [s * 0.185, 0.42, -0.07]],
    [`wingTip_${side}`, `wingMid_${side}`, [s * 0.13, 0.2, -0.21]],
    [`leg_${side}`, 'hips', [s * 0.065, 0.19, 0.05]],
    [`foot_${side}`, `leg_${side}`, [s * 0.075, 0.03, 0.07]],
  );
}
// 몸·머리를 아래로 내려 다리 대부분이 배 깃털에 묻히게 한다 (다리·발은 그대로)
const DY = -0.07;
for (const j of JOINTS) if (!/^(root|leg_|foot_)/.test(j[0])) j[2] = [j[2][0], j[2][1] + DY, j[2][2]];
const JI = Object.fromEntries(JOINTS.map((j, i) => [j[0], i]));
const JPOS = Object.fromEntries(JOINTS.map(j => [j[0], j[2]]));

// 0~1 구간 t 를 따라 뼈 사이를 선형으로 나눠 가중치를 준다
function along(t, list) {
  if (t <= list[0][1]) return [[list[0][0], 1]];
  for (let i = 0; i < list.length - 1; i++) {
    const [ja, ta] = list[i], [jb, tb] = list[i + 1];
    if (t <= tb) { const k = (t - ta) / (tb - ta); return [[ja, 1 - k], [jb, k]]; }
  }
  return [[list[list.length - 1][0], 1]];
}

/* ---------------- 형상 생성 ---------------- */
// 위도·경도 격자 구 (UV: u=경도, v=위도/π, 위쪽 극이 v=0)
function sphere(W, H, map) {
  const pos = [], uv = [], idx = [], dir = [];
  for (let iy = 0; iy <= H; iy++) {
    const th = (iy / H) * Math.PI;
    for (let ix = 0; ix <= W; ix++) {
      const u = ix / W, ph = u * Math.PI * 2;
      const d = V(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
      const p = map(d.clone());
      pos.push(p.x, p.y, p.z); uv.push(u, iy / H); dir.push(d);
    }
  }
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const a = iy * (W + 1) + ix, b = a + W + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return { pos, uv, idx, dir };
}
// 2차 베지어 중심선을 따라 타원 단면을 쓸어 만드는 튜브(부리·깃털·발가락). 양 끝은 반지름 0으로 닫힌다
function sweep({ P0, P1, P2, hint, rw, rh, seg = 32, ring = 16, u0 = 0, u1 = 1, v0 = 0, v1 = 1 }) {
  const pos = [], uv = [], idx = [], ts = [];
  const bz = t => P0.clone().multiplyScalar((1 - t) ** 2).add(P1.clone().multiplyScalar(2 * (1 - t) * t)).add(P2.clone().multiplyScalar(t * t));
  const dz = t => P1.clone().sub(P0).multiplyScalar(2 * (1 - t)).add(P2.clone().sub(P1).multiplyScalar(2 * t)).normalize();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = bz(t), T = dz(t);
    const h = hint(t, p).clone();
    const A = h.sub(T.clone().multiplyScalar(h.dot(T))).normalize();
    const B = T.clone().cross(A);
    for (let k = 0; k <= ring; k++) {
      const a = (k / ring) * Math.PI * 2;
      const q = p.clone().addScaledVector(A, Math.cos(a) * rw(t)).addScaledVector(B, Math.sin(a) * rh(t));
      pos.push(q.x, q.y, q.z); uv.push(lerp(u0, u1, k / ring), lerp(v0, v1, t)); ts.push(t);
    }
  }
  for (let i = 0; i < seg; i++) for (let k = 0; k < ring; k++) {
    const a = i * (ring + 1) + k, b = a + ring + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return { pos, uv, idx, ts };
}
// 닫힌 메쉬는 부피 부호로, 열린 껍질은 중심 기준으로 면 방향을 바깥으로 맞춘다
function orient(piece, center = V(0, 0, 0)) {
  const { pos, idx } = piece; let vol = 0;
  const g = i => V(pos[i * 3] - center.x, pos[i * 3 + 1] - center.y, pos[i * 3 + 2] - center.z);
  for (let i = 0; i < idx.length; i += 3) vol += g(idx[i]).dot(g(idx[i + 1]).cross(g(idx[i + 2])));
  if (vol < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  return piece;
}

class MeshBuilder {
  constructor(name, dy = DY) { Object.assign(this, { name, dy, pos: [], uv: [], idx: [], ji: [], jw: [], tags: [] }); }
  add(piece, weightFn, tag = '') {
    const base = this.pos.length / 3, n = piece.pos.length / 3;
    piece.pos = piece.pos.map((v, i) => (i % 3 === 1 ? v + this.dy : v));
    this.pos.push(...piece.pos); this.uv.push(...piece.uv);
    for (const i of piece.idx) this.idx.push(i + base);
    for (let i = 0; i < n; i++) {
      const p = V(piece.pos[i * 3], piece.pos[i * 3 + 1], piece.pos[i * 3 + 2]);
      p.y -= this.dy;
      let w = weightFn(p, piece.ts ? piece.ts[i] : 0).filter(x => x[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = w.reduce((s, x) => s + x[1], 0);
      while (w.length < 4) w.push(['root', 0]);
      this.ji.push(...w.map(x => JI[x[0]])); this.jw.push(...w.map(x => x[1] / sum));
      this.tags.push(tag);
    }
    return this;
  }
  normals() {
    const { pos, idx } = this, n = new Float32Array(pos.length);
    const g = i => V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
      const f = g(b).sub(g(a)).cross(g(c).sub(g(a)));
      for (const v of [a, b, c]) { n[v * 3] += f.x; n[v * 3 + 1] += f.y; n[v * 3 + 2] += f.z; }
    }
    // 이음매·극점처럼 같은 위치에 겹친 점은 법선을 합쳐 매끈하게
    const groups = new Map();
    for (let i = 0; i < pos.length / 3; i++) {
      const key = `${Math.round(pos[i * 3] * 1e5)},${Math.round(pos[i * 3 + 1] * 1e5)},${Math.round(pos[i * 3 + 2] * 1e5)}`;
      const s = groups.get(key) ?? [0, 0, 0, []];
      s[0] += n[i * 3]; s[1] += n[i * 3 + 1]; s[2] += n[i * 3 + 2]; s[3].push(i); groups.set(key, s);
    }
    for (const [x, y, z, list] of groups.values()) {
      const l = Math.hypot(x, y, z) || 1;
      for (const i of list) { n[i * 3] = x / l; n[i * 3 + 1] = y / l; n[i * 3 + 2] = z / l; }
    }
    this.nrm = n; return this;
  }
}

/* ---------------- 부위 ---------------- */
const BODY_C = V(0, 0.41, -0.01), BODY_TILT = 0.38;
const HEAD_C = V(0, 0.79, 0.05);
const rotX = (v, a) => V(v.x, v.y * Math.cos(a) - v.z * Math.sin(a), v.y * Math.sin(a) + v.z * Math.cos(a));

// 몸통: 앞가슴이 둥글고 아래로 갈수록 꼬리 쪽으로 가늘어지는 달걀형
const body = new MeshBuilder('Body').add(orient(sphere(72, 54, d => {
  const p = d.clone();
  p.multiply(V(0.19, 0.3, 0.214));
  if (d.z > 0) p.z *= 1 + 0.12 * d.z * (1 - Math.abs(d.y));      // 앞가슴
  if (d.y < 0) p.x *= 1 + 0.28 * d.y;                              // 아래쪽 좁게
  if (d.z < 0) p.z *= 0.9;                                         // 등 평평
  if (d.y > 0) { const k = d.y * d.y; p.y *= 1 + 0.4 * k; p.x *= 1 - 0.19 * k; p.z *= 1 - 0.22 * k; } // 위쪽은 목으로 이어지게 길고 가늘게
  return rotX(p, BODY_TILT).add(BODY_C);
})), p => {
  const w = along(p.y, [['hips', 0.3], ['spine', 0.45], ['chest', 0.57], ['neck', 0.68], ['head', 0.78]]);
  if (p.y < 0.24 && p.z < -0.04) return [...w.map(([j, x]) => [j, x * 0.5]), ['tail', 0.5]];
  return w;
}, 'body').normals();

// 정수리는 낮고 완만하게, 이마는 콧등 쪽으로 경사지게 다듬는다.
const head = new MeshBuilder('Head').add(orient(sphere(60, 44, d => {
  const top = Math.max(0, d.y), front = Math.max(0, d.z);
  const crown = top * (1 - top * top);
  const forehead = front * front * smooth(0, 0.65, top);
  // 뒤통수는 길게 뽑아 목덜미로 연결하고, 눈 아래의 볼깃은 살짝 도톰하게 남긴다.
  const cheek = Math.exp(-(((d.y + 0.26) / 0.32) ** 2 + ((d.z - 0.2) / 0.58) ** 2));
  return V(
    d.x * (0.13 + 0.01 * cheek - 0.016 * front * front - 0.009 * top),
    0.13 * d.y + 0.045 * crown - 0.026 * forehead,
    d.z * (0.17 - 0.012 * d.z) + 0.022 * Math.min(0, d.y) - 0.012 * top * top,
  ).add(HEAD_C);
})), p => along(Math.max(p.y, 0.68), [['neck', 0.61], ['head', 0.75]]), 'head').normals();

// 사진의 뒤로 삐친 정수리 잔깃. 머리와 같은 뼈와 표정 변형을 따른다.
for (let row = 0; row < 3; row++) {
  for (let i = -5; i <= 5; i++) {
    const j = hash(i, row, 9);
    const x = i * 0.016 + (j - 0.5) * 0.009;
    const y = 0.92 - 2.8 * x * x - row * row * 0.004;
    const z = 0.125 - row * 0.047;
    head.add(orient(sweep({
      P0: V(x, y - 0.037, z), P1: V(x, y + 0.009, z - 0.024),
      P2: V(x * 1.12, y + 0.004 + j * 0.017, z - 0.05 - j * 0.029),
      hint: () => V(1, 0, 0), seg: 6, ring: 6, u0: 0.2, u1: 0.24, v0: 0.16, v1: 0.24,
      rw: t => 0.014 * Math.sin(Math.PI * t), rh: t => 0.006 * Math.sin(Math.PI * t),
    })), () => [['head', 1]], 'head');
  }
}
head.normals();

// 부리: 위는 갈고리처럼 휘고, 아래는 짧게. 위아래 분리
const X = () => V(1, 0, 0);
const beakUpper = new MeshBuilder('Beak_Upper').add(orient(sweep({
  P0: V(0, 0.807, 0.163), P1: V(0, 0.836, 0.301), P2: V(0, 0.697, 0.257), hint: X,
  rw: t => 0.058 * (1 - 0.91 * t) * endEnv(t, 8), rh: t => 0.046 * (1 - 0.88 * t) * endEnv(t, 8), seg: 40, ring: 24,
})), () => [['head', 1]], 'beakU').normals();
const beakLower = new MeshBuilder('Beak_Lower').add(orient(sweep({
  P0: V(0, 0.745, 0.165), P1: V(0, 0.758, 0.235), P2: V(0, 0.761, 0.258), hint: X,
  rw: t => 0.045 * (1 - 0.54 * t) * endEnv(t, 6), rh: t => 0.034 * (1 - 0.5 * t) * endEnv(t, 6), seg: 28, ring: 20,
})), () => [['jaw', 1]], 'beakL').normals();

// 납막(콧등)과 콧구멍
const cere = new MeshBuilder('Cere').add(orient(sphere(24, 12, d => d.multiply(V(0.038, 0.014, 0.024)).add(V(0, 0.848, 0.198)))), () => [['head', 1]]).normals();
const nostrils = new MeshBuilder('Nostrils');
for (const s of [1, -1]) nostrils.add(orient(sphere(10, 6, d => d.multiplyScalar(0.0048).add(V(s * 0.017, 0.857, 0.212)))), () => [['head', 1]]);
nostrils.normals();

// 눈·흰 눈테·눈꺼풀
const eyes = new MeshBuilder('Eyes'), rings = new MeshBuilder('EyeRings'), lids = new MeshBuilder('Eyelids');
const lidClosed = [];
for (const [side, s] of [['L', 1], ['R', -1]]) {
  const E = V(s * 0.101, 0.812, 0.117), d = V(s * 0.89, 0.16, 0.43).normalize();
  const up = V(0, 1, 0).sub(d.clone().multiplyScalar(d.y)).normalize(), xx = up.clone().cross(d);
  const toWorld = (l, r) => xx.clone().multiplyScalar(l.x * r).addScaledVector(up, l.y * r).addScaledVector(d, l.z * r).add(E);
  eyes.add(orient(sphere(32, 20, q => toWorld(V(q.x, q.z, q.y), 0.032)), E), () => [['head', 1]]);
  // 눈테: 눈 둘레를 감싸는 납작한 도넛
  const ring = { pos: [], uv: [], idx: [] }, RS = 40, TS = 12;
  for (let i = 0; i <= RS; i++) for (let k = 0; k <= TS; k++) {
    const a = (i / RS) * Math.PI * 2, b = (k / TS) * Math.PI * 2;
    const R = 0.035 + 0.012 * Math.cos(b);
    // 눈테 바깥쪽을 볼의 곡률에 맞춰 안으로 감싼다.
    const depth = 0.017 + 0.005 * Math.sin(b) - 0.016 * smooth(0.029, 0.047, R);
    const p = toWorld(V(Math.cos(a) * R, Math.sin(a) * R * 0.92, depth), 1);
    ring.pos.push(p.x, p.y, p.z); ring.uv.push(i / RS, k / TS);
  }
  for (let i = 0; i < RS; i++) for (let k = 0; k < TS; k++) { const a = i * (TS + 1) + k, b = a + TS + 1; ring.idx.push(a, b, a + 1, b, b + 1, a + 1); }
  rings.add(orient(ring), () => [['head', 1]]);
  // 눈꺼풀: 위·아래 껍질. 뜬 상태와 감은 상태를 같은 격자로 만들어 차이를 블렌드셰이프로
  const lid = (thetaLen, lower) => {
    const W = 32, H = 10, pos = [], uv = [], idx = [];
    for (let iy = 0; iy <= H; iy++) for (let ix = 0; ix <= W; ix++) {
      const th = (iy / H) * thetaLen, ph = (ix / W) * Math.PI * 2;
      let l = V(Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
      if (lower) l.y = -l.y;
      const p = toWorld(V(l.x, l.y, l.z), 0.0352);
      pos.push(p.x, p.y, p.z); uv.push(ix / W, iy / H);
    }
    for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) { const a = iy * (W + 1) + ix, b = a + W + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    return orient({ pos, uv, idx }, E);
  };
  for (const lower of [false, true]) {
    const open = lid(lower ? 0.2 * Math.PI : 0.26 * Math.PI, lower);
    const shut = lid(lower ? 0.47 * Math.PI : 0.56 * Math.PI, lower);
    shut.idx = open.idx;
    lids.add(open, () => [['head', 1]], side);
    lidClosed.push({ side, pos: shut.pos.map((v, i) => (i % 3 === 1 ? v + DY : v)) });
  }
}
eyes.normals(); rings.normals(); lids.normals();

// 날개: 덮깃 판 + 끝으로 부채꼴 칼깃 5장. 몸통과 분리
const wings = [];
for (const [side, s] of [['L', 1], ['R', -1]]) {
  const wb = new MeshBuilder(`Wing_${side}`);
  const lateral = V(s, 0, 0);
  const P0 = V(s * 0.14, 0.6, 0.0), P1 = V(s * 0.19, 0.42, -0.05), P2 = V(s * 0.13, 0.2, -0.21);
  const wideHint = (t, p, T) => lateral.clone().cross(V(0, -1, -0.6).normalize());
  const chain = [[`wing_${side}`, 0], [`wingMid_${side}`, 0.5], [`wingTip_${side}`, 1]];
  wb.add(orient(sweep({
    P0, P1, P2, hint: wideHint, seg: 40, ring: 20,
    rw: t => 0.1 * (1 - 0.72 * t) * endEnv(t, 8), rh: t => 0.019 * (1 - 0.6 * t) * endEnv(t, 8),
  })), (p, t) => along(t, chain), 'covert');
  const bz = t => P0.clone().multiplyScalar((1 - t) ** 2).add(P1.clone().multiplyScalar(2 * (1 - t) * t)).add(P2.clone().multiplyScalar(t * t));
  for (let i = 0; i < 5; i++) {
    const start = bz(0.55 + i * 0.07);
    const end = V(s * (0.115 - i * 0.008), 0.06 - i * 0.028, -0.27 - i * 0.022);
    const mid = start.clone().lerp(end, 0.5).add(V(s * 0.018, 0, 0));
    wb.add(orient(sweep({
      P0: start, P1: mid, P2: end, hint: wideHint, seg: 24, ring: 12, u1: 0.25, v0: 0.55, v1: 1,
      rw: t => 0.03 * (0.75 + 0.25 * Math.sin(Math.PI * t)) * endEnv(t, 10), rh: t => 0.006 * endEnv(t, 10),
    })), (p, t) => along(t, [[`wingMid_${side}`, 0], [`wingTip_${side}`, 0.6]]), 'primary');
  }
  wings.push(wb.normals());
}

// 꼬리: 가운데 긴 깃 2장 + 양옆 짧은 깃 4장
const tail = new MeshBuilder('Tail');
for (const [x, endY, endZ] of [[0.008, -0.52, -0.47], [-0.008, -0.52, -0.47], [0.02, -0.42, -0.43], [-0.02, -0.42, -0.43], [0.032, -0.31, -0.38], [-0.032, -0.31, -0.38]]) {
  const P0 = V(x * 0.5, 0.18, -0.15), P2 = V(x * 1.3, endY, endZ), P1 = P0.clone().lerp(P2, 0.5).add(V(0, 0, -0.04));
  tail.add(orient(sweep({
    P0, P1, P2, hint: X, seg: 30, ring: 12,
    rw: t => 0.023 * Math.sqrt(smooth(0, 0.06, t)) * Math.pow(1 - t, 0.45), rh: t => 0.0055 * Math.sqrt(smooth(0, 0.06, t)) * Math.pow(1 - t, 0.3),
  })), (p, t) => along(t, [['tail', 0.1], ['tailTip', 0.9]]), 'tail');
}
tail.normals();

// 다리·발: 앞 두 발가락, 뒤 두 발가락(대지족). 발톱은 따로
const feet = new MeshBuilder('Feet', 0), claws = new MeshBuilder('Claws', 0);
for (const [side, s] of [['L', 1], ['R', -1]]) {
  const F = V(s * 0.075, 0.03, 0.07);
  feet.add(orient(sweep({
    P0: V(s * 0.065, 0.2, 0.05), P1: V(s * 0.07, 0.11, 0.06), P2: F.clone(), hint: X, seg: 12, ring: 14, u1: 2, v1: 4,
    rw: t => 0.017 * (1 - 0.3 * t) * endEnv(t, 12), rh: t => 0.017 * (1 - 0.3 * t) * endEnv(t, 12),
  })), () => [[`leg_${side}`, 1]]);
  const toes = [[V(s * 0.22, 0, 1), 0.082], [V(-s * 0.2, 0, 1), 0.072], [V(s * 0.5, 0, -1), 0.06], [V(s * 0.05, 0, -1), 0.05]];
  for (const [dir, L] of toes) {
    dir.normalize();
    const end = F.clone().addScaledVector(dir, L); end.y = 0.011;
    const mid = F.clone().addScaledVector(dir, L * 0.5); mid.y = 0.016;
    feet.add(orient(sweep({
      P0: F.clone().add(V(0, 0.004, 0)), P1: mid, P2: end, hint: () => V(0, 1, 0), seg: 16, ring: 12, u1: 1, v1: 3,
      rw: t => 0.0095 * (1 - 0.35 * t) * endEnv(t, 12), rh: t => 0.0085 * (1 - 0.35 * t) * endEnv(t, 12),
    })), () => [[`foot_${side}`, 1]]);
    const cs = end.clone().addScaledVector(dir, -0.006);
    claws.add(orient(sweep({
      P0: cs, P1: cs.clone().addScaledVector(dir, 0.022).add(V(0, 0.006, 0)), P2: cs.clone().addScaledVector(dir, 0.03).add(V(0, -0.009, 0)),
      hint: () => V(0, 1, 0), seg: 14, ring: 10,
      rw: t => 0.0058 * (1 - t) * Math.sqrt(smooth(0, 0.08, t)), rh: t => 0.0062 * (1 - t) * Math.sqrt(smooth(0, 0.08, t)),
    })), () => [[`foot_${side}`, 1]]);
  }
}
feet.normals(); claws.normals();

/* ---------------- 텍스처 (sRGB 색 + 노멀맵) ---------------- */
// 비늘처럼 겹친 깃털 무늬. 깃털 끝은 +y 쪽(꼬리 방향)을 향하고, 위 줄 깃털이 아래 줄 뿌리를 덮는다
function feather(x, y, cols, seed) {
  const j0 = Math.floor(y);
  for (let j = j0 - 1; j <= j0 + 1; j++) {
    const off = (j & 1) ? 0.5 : 0, i0 = Math.floor(x - off);
    let hit = null;
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      const jit = hash(((i % cols) + cols) % cols, j, seed);
      const cx = i + 0.5 + off + (jit - 0.5) * 0.12, cy = j + 0.25;
      const dx = (x - cx) / 0.64, dy = (y - cy) / 0.95, d = Math.hypot(dx, dy);
      if (d < 1 && (!hit || d < hit.d)) hit = { d, dx, jit };
    }
    if (hit) return hit;
  }
  return { d: 1, dx: 0, jit: 0.5 };
}
function makeTexture(name, w, h, fn, normalStrength = 2.2) {
  w = Math.round(w * TEX_SCALE); h = Math.round(h * TEX_SCALE);
  const col = Buffer.alloc(w * h * 3), ht = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = fn((x + 0.5) / w, (y + 0.5) / h);
    const o = (y * w + x) * 3;
    col[o] = Math.max(0, Math.min(255, r.c[0])); col[o + 1] = Math.max(0, Math.min(255, r.c[1])); col[o + 2] = Math.max(0, Math.min(255, r.c[2]));
    ht[y * w + x] = r.h ?? 0.5;
  }
  const nrm = Buffer.alloc(w * h * 3), H = (x, y) => ht[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * normalStrength, dy = (H(x, y + 1) - H(x, y - 1)) * normalStrength;
    const l = Math.hypot(dx, dy, 1), o = (y * w + x) * 3;
    nrm[o] = (-dx / l * 0.5 + 0.5) * 255; nrm[o + 1] = (dy / l * 0.5 + 0.5) * 255; nrm[o + 2] = (1 / l * 0.5 + 0.5) * 255;
  }
  return { color: toJpeg(`${name}_color`, w, h, col, 82), normal: toJpeg(`${name}_normal`, w, h, nrm, 78) };
}
// PNG 로 쓰고 macOS sips 로 JPEG 변환 (용량 절약)
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'parrot-'));
function toJpeg(name, w, h, rgb, q) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = b => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  const pp = path.join(TMP, `${name}.png`), jp = path.join(TMP, `${name}.jpg`);
  fs.writeFileSync(pp, png);
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(q), pp, '--out', jp], { stdio: 'ignore' });
  return fs.readFileSync(jp);
}

const C = {
  chest: hex('#6b625c'), chestEdge: hex('#d3cbc2'), neck: hex('#524944'),
  back: hex('#24592f'), backEdge: hex('#346c3c'), belly: hex('#395b4c'),
  crown: hex('#3d3430'), cheek: hex('#3d6326'), cheekLight: hex('#456333'), throat: hex('#625953'),
  wingHi: hex('#2f733a'), wing: hex('#256834'), flight: hex('#215c42'), tip: hex('#1d4e5e'),
  tail: hex('#5a4b43'), tailDark: hex('#3b312c'),
  beak: hex('#2b292b'), beakHi: hex('#4c4749'), feet: hex('#544c4e'), feetHi: hex('#6e6567'),
};
// 깃털 한 장 안의 음영: 가운데 깃대, 가장자리 밝은 테(가슴 비늘 무늬), 잔 깃가지 결
function featherShade(f, x, y, edgeAmt, edgeColor, base) {
  const dome = Math.sqrt(Math.max(0, 1 - f.d * f.d));
  // 잔깃이 깃대를 따라 사선으로 갈라지고 가장자리에서 가늘어진다.
  const strand = y + 0.54 * Math.abs(f.dx) + 0.05 * Math.sin(x * 5);
  const barbs = 0.56 * fbm(x * 3, strand * 11, 7) + 0.22 * (1 + Math.cos(strand * 46 + f.jit * 7));
  let c = scale(base, 0.78 + 0.22 * dome + (f.jit - 0.5) * 0.29 + (barbs - 0.5) * 0.44);
  c = mix(c, scale(base, 0.55), smooth(0.55, 0.2, f.d) * 0.25 * edgeAmt);         // 깃털 가운데 진한 부분
  c = mix(c, edgeColor, smooth(0.68, 0.95, f.d) * edgeAmt);                         // 밝은 테두리
  c = mix(c, scale(base, 1.15), Math.exp(-((f.dx * 0.64) ** 2) / 0.0012) * 0.25 * dome); // 깃대
  return { c, h: dome * 0.76 + barbs * 0.24 };
}

console.time('텍스처');
const bodyTex = makeTexture('body', 2048, 1024, (u, v) => {
  const th = v * Math.PI, ph = u * Math.PI * 2;
  const r = rotX(V(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)), BODY_TILT);
  const front = smooth(-0.35, 0.3, r.z), low = smooth(-0.05, -0.6, r.y), top = smooth(0.6, 0.9, r.y);
  const chestAmt = front * (1 - low);
  let base = mix(C.back, C.chest, chestAmt);
  base = mix(base, C.belly, front * low);
  base = mix(base, C.neck, top * front);
  base = mix(base, C.crown, smooth(0.45, 0.85, r.y) * (1 - front)); // 뒷목은 머리색과 이어지게
  const x = u * 84, y = v * 58, f = feather(x, y, 84, 1);
  const edgeCol = mix(C.backEdge, C.chestEdge, chestAmt);
  // 사진의 회갈색 가슴깃은 잔결 위에 크림색 반달 띠가 층층이 겹친다.
  const layer = feather(u * 34, v * 36 + 0.28 * Math.sin(ph * 4), 34, 8);
  const bib = chestAmt * smooth(0.95, 0.62, r.y);
  const shade = featherShade(f, x, y, 0.18 + 0.35 * bib, edgeCol, base);
  const rim = smooth(0.67, 0.95, layer.d);
  shade.c = mix(scale(shade.c, 1 - bib * 0.27), edgeCol, bib * rim * 0.72);
  shade.h += bib * (1 - layer.d) * 0.56;
  return shade;
});
const headTex = makeTexture('head', 1024, 512, (u, v) => {
  const th = v * Math.PI, ph = u * Math.PI * 2;
  const r = V(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
  const crown = Math.max(smooth(0.05, 0.5, r.y), smooth(-0.15, -0.55, r.z));
  const cheek = smooth(0.35, 0.75, Math.abs(r.x)) * (1 - smooth(0.2, 0.55, r.y)) * smooth(-0.55, -0.1, r.z);
  const throat = smooth(0.05, 0.5, r.z) * smooth(-0.1, -0.5, r.y);
  let base = C.crown;
  base = mix(base, mix(C.cheek, C.cheekLight, smooth(0.2, -0.3, r.y)), cheek);
  base = mix(base, C.throat, throat * (1 - cheek));
  const x = u * 76, y = v * 40, f = feather(x, y, 76, 2);
  return featherShade(f, x, y, 0.21 + 0.48 * throat, mix(C.crown, C.chestEdge, 0.37 + 0.63 * throat), base);
}, 1.6);
const wingTex = makeTexture('wing', 1024, 1024, (u, v) => {
  let base = v < 0.3 ? mix(C.wingHi, C.wing, v / 0.3) : v < 0.7 ? mix(C.wing, C.flight, (v - 0.3) / 0.4) : mix(C.flight, C.tip, smooth(0.7, 0.95, v));
  if (v < 0.55) {
    const x = u * 15, y = v * 29, f = feather(x, y, 15, 3);
    return featherShade(f, x, y, 0.66, scale(base, 1.58), base);
  }
  // 칼깃: 길쭉한 깃 여러 장, 가장자리 어둡고 깃대는 밝게, 사선 깃가지 결
  const lane = u * 12, fl = frac(lane), dist = Math.abs(fl - 0.5);
  const barbs = 0.5 + 0.5 * Math.sin(v * 220 + dist * 60 + hash(Math.floor(lane), 0, 4) * 6);
  let c = scale(base, 0.85 + 0.15 * barbs);
  c = mix(c, scale(base, 0.45), smooth(0.38, 0.5, dist));
  c = mix(c, scale(base, 1.3), Math.exp(-(dist ** 2) / 0.0008) * 0.6);
  c = mix(c, scale(C.tip, 0.6), smooth(0.92, 1, v) * 0.6);
  return { c, h: (1 - dist * 2) * 0.6 + barbs * 0.15 };
});
const tailTex = makeTexture('tail', 512, 1024, (u, v) => {
  const lane = u * 2, fl = frac(lane), dist = Math.abs(fl - 0.5);
  const barbs = 0.5 + 0.5 * Math.sin(v * 260 + dist * 70);
  let c = mix(C.tail, C.tailDark, smooth(0.6, 1, v) * 0.7);
  c = scale(c, 0.86 + 0.14 * barbs + (fbm(u * 6, v * 20, 5) - 0.5) * 0.15);
  c = mix(c, scale(C.tail, 0.55), smooth(0.4, 0.5, dist));
  c = mix(c, scale(C.tail, 1.35), Math.exp(-(dist ** 2) / 0.0006) * 0.5);
  return { c, h: (1 - dist * 2) * 0.5 + barbs * 0.15 };
});
const feetTex = makeTexture('feet', 512, 512, (u, v) => {
  // 파충류 같은 비늘: 반복되는 셀룰러 무늬
  const N = 14, x = u * N, y = v * N; let d1 = 9, d2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = Math.floor(x) + i, cy = Math.floor(y) + j, wx = ((cx % N) + N) % N, wy = ((cy % N) + N) % N;
    const px = cx + 0.2 + 0.6 * hash(wx, wy, 9), py = cy + 0.2 + 0.6 * hash(wx, wy, 10);
    const d = Math.hypot(x - px, y - py);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  const crack = smooth(0.0, 0.12, d2 - d1), dome = Math.max(0, 1 - d1 * 1.3);
  return { c: scale(mix(C.feet, C.feetHi, dome * 0.6), 0.6 + 0.4 * crack), h: dome * 0.6 + crack * 0.4 };
}, 3);
const beakTex = makeTexture('beak', 512, 256, (u, v) => {
  const streak = fbm(u * 50, v * 4, 11);
  const c = mix(C.beak, C.beakHi, (1 - v) * 0.55 * streak + smooth(0.85, 1, v) * 0.25);
  return { c, h: streak * 0.4 };
}, 0.8);
console.timeEnd('텍스처');

/* ---------------- glTF 문서 ---------------- */
const doc = new Document();
doc.createBuffer();
const buf = doc.getRoot().listBuffers()[0];
const scene = doc.createScene('Scene');
const acc = (arr, type) => doc.createAccessor().setArray(arr).setType(type).setBuffer(buf);
const cc = doc.createExtension(KHRMaterialsClearcoat);
const sheenExt = doc.createExtension(KHRMaterialsSheen);
const tex = (name, bytes) => doc.createTexture(name).setImage(bytes).setMimeType('image/jpeg');

function material(name, { map, color = [1, 1, 1], rough = 0.8, clear = 0, clearRough = 0.1, sheen = false, normalScale = 1 }) {
  const m = doc.createMaterial(name).setBaseColorFactor([...color, 1]).setRoughnessFactor(rough).setMetallicFactor(0);
  if (map) { m.setBaseColorTexture(tex(`${name}_color`, map.color)); m.setNormalTexture(tex(`${name}_normal`, map.normal)).setNormalScale(normalScale); }
  if (clear) m.setExtension('KHR_materials_clearcoat', cc.createClearcoat().setClearcoatFactor(clear).setClearcoatRoughnessFactor(clearRough));
  if (sheen) m.setExtension('KHR_materials_sheen', sheenExt.createSheen().setSheenColorFactor([0.07, 0.09, 0.07]).setSheenRoughnessFactor(0.4));
  return m;
}
const lin = h => hex(h).map(c => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
const M = {
  body: material('Feather_Body', { map: bodyTex, rough: 0.78, sheen: true }),
  head: material('Feather_Head', { map: headTex, rough: 0.8, sheen: true }),
  wing: material('Feather_Wing', { map: wingTex, rough: 0.62, sheen: true }),
  tail: material('Feather_Tail', { map: tailTex, rough: 0.7, sheen: true }),
  beak: material('Beak', { map: beakTex, rough: 0.38, clear: 0.35, clearRough: 0.25 }),
  eye: material('Eye', { color: lin('#140e0c'), rough: 0.12, clear: 1, clearRough: 0.02 }),
  ring: material('EyeRing', { color: lin('#ece8e3'), rough: 0.6 }),
  lid: material('Eyelid', { color: lin('#ddd7d1'), rough: 0.65 }),
  cere: material('Cere', { color: lin('#bfb6b0'), rough: 0.7 }),
  feet: material('Feet', { map: feetTex, rough: 0.6 }),
  claw: material('Claw', { color: lin('#1d1b1c'), rough: 0.3, clear: 0.4 }),
};

// 뼈대 노드 + 스킨
const jointNodes = [];
for (const [name, parent, p] of JOINTS) {
  const pp = parent ? JPOS[parent] : [0, 0, 0];
  const n = doc.createNode(name).setTranslation([p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]]);
  if (parent) jointNodes[JI[parent]].addChild(n); else scene.addChild(n);
  jointNodes.push(n);
}
const ibm = new Float32Array(JOINTS.length * 16);
JOINTS.forEach(([, , p], i) => ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1], i * 16));
const skin = doc.createSkin('Armature').setSkeleton(jointNodes[0]).setInverseBindMatrices(acc(ibm, 'MAT4'));
jointNodes.forEach(n => skin.addJoint(n));

// 가중치를 0~255 로 양자화(합이 정확히 255가 되도록 가장 큰 값에서 보정)
function quantWeights(w) {
  const out = new Uint8Array(w.length);
  for (let i = 0; i < w.length; i += 4) {
    let sum = 0, max = i;
    for (let k = 0; k < 4; k++) { out[i + k] = Math.round(w[i + k] * 255); sum += out[i + k]; if (w[i + k] > w[max]) max = i + k; }
    out[max] += 255 - sum;
  }
  return out;
}
const meshNodes = {};
function emit(b, mat, morphs = {}) {
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', acc(new Float32Array(b.pos), 'VEC3'))
    .setAttribute('NORMAL', acc(b.nrm, 'VEC3'))
    .setAttribute('TEXCOORD_0', acc(new Float32Array(b.uv), 'VEC2'))
    .setAttribute('JOINTS_0', acc(new Uint16Array(b.ji), 'VEC4'))
    .setAttribute('WEIGHTS_0', acc(quantWeights(b.jw), 'VEC4').setNormalized(true))
    .setIndices(acc(b.pos.length / 3 < 65536 ? new Uint16Array(b.idx) : new Uint32Array(b.idx), 'SCALAR'))
    .setMaterial(mat);
  const names = Object.keys(morphs);
  for (const name of names) prim.addTarget(doc.createPrimitiveTarget(name).setAttribute('POSITION', acc(morphs[name], 'VEC3')));
  const mesh = doc.createMesh(b.name).addPrimitive(prim);
  if (names.length) mesh.setWeights(names.map(() => 0)).setExtras({ targetNames: names });
  const node = doc.createNode(b.name).setMesh(mesh).setSkin(skin);
  scene.addChild(node); meshNodes[b.name] = node;
}
// 블렌드셰이프 만들기 도우미: 점마다 이동량을 계산
function morph(b, fn) {
  const out = new Float32Array(b.pos.length);
  for (let i = 0; i < b.pos.length / 3; i++) {
    const p = V(b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]), n = V(b.nrm[i * 3], b.nrm[i * 3 + 1], b.nrm[i * 3 + 2]);
    const d = fn(p, n, i); if (d) out.set([d.x, d.y, d.z], i * 3);
  }
  return out;
}

emit(body, M.body, {
  fluff: morph(body, (p, n) => n.clone().multiplyScalar(0.022)),                       // 기분 좋을 때 부풀기
});
emit(head, M.head, {
  fluff: morph(head, (p, n) => n.clone().multiplyScalar(0.012)),
  crestUp: morph(head, (p, n) => (n.y > 0.2 && n.z < 0.3 ? n.clone().multiplyScalar(0.028 * smooth(0.2, 0.9, n.y)).add(V(0, 0.006, -0.008)) : null)), // 화날 때 머리깃 세우기
});
const JAW = V(...JPOS.jaw);
emit(beakUpper, M.beak, {
  beakOpen: morph(beakUpper, p => { const q = p.clone().sub(JAW); return rotX(q, -0.12).add(JAW).sub(p); }),
});
emit(beakLower, M.beak, {
  beakOpen: morph(beakLower, p => { const q = p.clone().sub(JAW); return rotX(q, 0.5).add(JAW).sub(p); }),  // 물려고 벌리기
});
emit(cere, M.cere); emit(nostrils, M.beak); emit(eyes, M.eye); emit(rings, M.ring);
const shutPos = []; for (const s of lidClosed) shutPos.push(s);
const closedAll = lidClosed.flatMap(s => s.pos);
emit(lids, M.lid, {
  eyeClose_L: morph(lids, (p, n, i) => (lids.tags[i] === 'L' ? V(closedAll[i * 3] - p.x, closedAll[i * 3 + 1] - p.y, closedAll[i * 3 + 2] - p.z) : null)),
  eyeClose_R: morph(lids, (p, n, i) => (lids.tags[i] === 'R' ? V(closedAll[i * 3] - p.x, closedAll[i * 3 + 1] - p.y, closedAll[i * 3 + 2] - p.z) : null)),
});
for (const w of wings) emit(w, M.wing);
emit(tail, M.tail); emit(feet, M.feet); emit(claws, M.claw);

/* ---------------- 기본 애니메이션 ---------------- */
const quat = (x, y, z, order = 'XYZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order)).toArray();
function clip(name, dur, keys, tracks) {
  const anim = doc.createAnimation(name);
  const times = new Float32Array(Array.from({ length: keys + 1 }, (_, i) => (i / keys) * dur));
  for (const [target, fn, pathName = 'rotation'] of tracks) {
    const vals = [];
    for (let i = 0; i <= keys; i++) vals.push(...fn(i / keys));
    const sampler = doc.createAnimationSampler().setInput(acc(times, 'SCALAR'))
      .setOutput(acc(new Float32Array(vals), pathName === 'weights' ? 'SCALAR' : 'VEC4')).setInterpolation('LINEAR');
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(target).setTargetPath(pathName).setSampler(sampler));
  }
}
const J = n => jointNodes[JI[n]], sin = Math.sin, TAU = Math.PI * 2;
clip('Idle', 4, 40, [
  [J('chest'), t => quat(0.03 * sin(TAU * t), 0, 0)],
  [J('head'), t => quat(0.03 * sin(TAU * t * 2), 0.14 * sin(TAU * t), 0.06 * sin(TAU * t + 1))],
  [J('tail'), t => quat(-0.04 * sin(TAU * t + 0.8), 0, 0)],
]);
clip('Flap', 0.6, 24, [
  ...[['L', 1], ['R', -1]].flatMap(([sd, s]) => [
    [J(`wing_${sd}`), t => quat(-0.7, 0, s * (1.35 + 0.85 * sin(TAU * t)), 'ZYX')],
    [J(`wingMid_${sd}`), t => quat(0, 0, s * 0.35 * sin(TAU * t - 0.7))],
    [J(`wingTip_${sd}`), t => quat(0, 0, s * 0.45 * sin(TAU * t - 1.3))],
  ]),
  [J('tail'), t => quat(0.25 + 0.05 * sin(TAU * t), 0, 0)],
]);
clip('HeadBob', 1.2, 48, [
  [J('neck'), t => quat(0.22 * Math.max(0, sin(TAU * t * 4)), 0, 0)],
  [J('head'), t => quat(-0.12 * Math.max(0, sin(TAU * t * 4 - 0.4)), 0, 0)],
]);
clip('BeakOpen', 0.6, 12, [[J('jaw'), t => quat(0.45 * sin(Math.PI * t) ** 0.5, 0, 0)]]);
clip('Blink', 0.36, 12, [[meshNodes.Eyelids, t => { const w = smooth(0, 0.3, t) * (1 - smooth(0.55, 1, t)); return [w, w]; }, 'weights']]);

const io = new NodeIO().registerExtensions([KHRMaterialsClearcoat, KHRMaterialsSheen]);
await io.write(OUT, doc);
fs.rmSync(TMP, { recursive: true, force: true });
const tris = Object.values({ body, head, beakUpper, beakLower, cere, nostrils, eyes, rings, lids, tail, feet, claws }).concat(wings).reduce((s, b) => s + b.idx.length / 3, 0);
console.log(`저장: ${OUT} (${(fs.statSync(OUT).size / 1024 / 1024).toFixed(2)} MB, 삼각형 ${tris.toLocaleString()}개, 뼈 ${JOINTS.length}개)`);
