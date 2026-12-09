import * as THREE from 'three';

/**
 * 앵무새 모델을 움직이기 위한 얇은 래퍼.
 * - 뼈는 여러 이름 후보(별칭)로 찾는다. 다른 모델로 바꿔도 이름이 비슷하면 그대로 동작
 * - 애니메이션 클립이 있으면 쓰고, 없으면 뼈 회전으로 만든 절차적(procedural) 동작으로 대신한다
 * - 블렌드셰이프가 없으면 뼈 회전·크기 변화로 대신한다
 */
export type BoneKey =
  | 'hips' | 'spine' | 'chest' | 'neck' | 'head' | 'jaw' | 'tail' | 'tailTip'
  | 'wingL' | 'wingMidL' | 'wingTipL' | 'wingR' | 'wingMidR' | 'wingTipR';

const ALIASES: Record<BoneKey, string[]> = {
  hips: ['hips', 'pelvis', 'root_body'],
  spine: ['spine', 'spine0', 'spine1'],
  chest: ['chest', 'upperchest', 'spine2'],
  neck: ['neck', 'neck1'],
  head: ['head'],
  jaw: ['jaw', 'beak_lower', 'lowerbeak', 'mandible'],
  tail: ['tail', 'tail0', 'tail1'],
  tailTip: ['tailtip', 'tail_end', 'tail2'],
  wingL: ['wing_l', 'wingl', 'upperarm_l', 'shoulder_l'],
  wingMidL: ['wingmid_l', 'forearm_l', 'lowerarm_l'],
  wingTipL: ['wingtip_l', 'hand_l'],
  wingR: ['wing_r', 'wingr', 'upperarm_r', 'shoulder_r'],
  wingMidR: ['wingmid_r', 'forearm_r', 'lowerarm_r'],
  wingTipR: ['wingtip_r', 'hand_r'],
};
const norm = (s: string) => s.toLowerCase().replace(/[.\s-]/g, '_');

export type MorphKey = 'eyeCloseL' | 'eyeCloseR' | 'beakOpen' | 'fluff' | 'crestUp';
const MORPH_ALIASES: Record<MorphKey, string[]> = {
  eyeCloseL: ['eyeclose_l', 'blink_l', 'eyeblinkleft', 'eyesclosed'],
  eyeCloseR: ['eyeclose_r', 'blink_r', 'eyeblinkright', 'eyesclosed'],
  beakOpen: ['beakopen', 'mouthopen', 'jawopen'],
  fluff: ['fluff', 'puff'],
  crestUp: ['crestup', 'crest', 'featherup'],
};

const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();

export class ParrotRig {
  readonly root: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  private bones: Partial<Record<BoneKey, THREE.Bone>> = {};
  private rest = new Map<THREE.Bone, THREE.Quaternion>();
  private morphs: Partial<Record<MorphKey, { mesh: THREE.Mesh; index: number }[]>> = {};
  private clips = new Map<string, THREE.AnimationAction>();
  readonly missing: string[] = [];

  constructor(scene: THREE.Object3D, animations: THREE.AnimationClip[]) {
    this.root = scene;
    this.mixer = new THREE.AnimationMixer(scene);
    const all: THREE.Bone[] = [];
    scene.traverse(o => {
      if ((o as THREE.Bone).isBone) all.push(o as THREE.Bone);
      const m = o as THREE.Mesh;
      if (m.isMesh && m.morphTargetDictionary) {
        for (const [name, index] of Object.entries(m.morphTargetDictionary)) {
          for (const key of Object.keys(MORPH_ALIASES) as MorphKey[]) {
            if (MORPH_ALIASES[key].includes(norm(name))) (this.morphs[key] ??= []).push({ mesh: m, index });
          }
        }
      }
    });
    for (const key of Object.keys(ALIASES) as BoneKey[]) {
      const cands = ALIASES[key];
      const found = all.find(b => cands.includes(norm(b.name))) ?? all.find(b => cands.some(c => norm(b.name).endsWith(c)));
      if (found) {
        this.bones[key] = found;
        this.rest.set(found, found.quaternion.clone());
      } else this.missing.push(`bone:${key}`);
    }
    for (const k of Object.keys(MORPH_ALIASES) as MorphKey[]) if (!this.morphs[k]) this.missing.push(`morph:${k}`);
    for (const clip of animations) {
      // 블렌드셰이프 트랙은 직접 제어하므로 클립에서 뺀다
      const c = clip.clone();
      c.tracks = c.tracks.filter(t => !t.name.endsWith('.morphTargetInfluences'));
      if (c.tracks.length) this.clips.set(clip.name.toLowerCase(), this.mixer.clipAction(c));
    }
  }

  has(key: BoneKey) { return !!this.bones[key]; }
  hasMorph(key: MorphKey) { return !!this.morphs[key]; }
  clip(name: string) { return this.clips.get(name.toLowerCase()); }

  /** 매 프레임 시작: 모든 뼈를 기본 자세로 되돌린 뒤 클립을 진행 */
  begin(dt: number) {
    for (const [bone, q] of this.rest) bone.quaternion.copy(q);
    this.mixer.update(dt);
  }

  /** 뼈에 회전을 덧붙인다(로컬 기준). 뼈가 없으면 false */
  rotate(key: BoneKey, x: number, y = 0, z = 0, order: THREE.EulerOrder = 'XYZ') {
    const b = this.bones[key];
    if (!b) return false;
    b.quaternion.multiply(tmpQ.setFromEuler(tmpE.set(x, y, z, order)));
    return true;
  }

  bonePosition(key: BoneKey, out: THREE.Vector3) {
    const b = this.bones[key];
    return b ? b.getWorldPosition(out) : null;
  }

  /** 블렌드셰이프 값 설정. 없으면 false (호출한 쪽이 폴백 처리) */
  morph(key: MorphKey, value: number) {
    const list = this.morphs[key];
    if (!list) return false;
    for (const { mesh, index } of list) if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[index] = value;
    return true;
  }
}
