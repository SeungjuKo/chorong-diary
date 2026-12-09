import type { Object3D, AnimationClip, Bone, Mesh } from 'three';

export interface GlbReport {
  bones: string[];
  clips: { name: string; duration: number }[];
  morphs: Record<string, string[]>;
  meshes: string[];
}

/** GLB 안의 뼈 이름, 애니메이션 클립, 블렌드셰이프(모프 타깃) 목록을 모아 콘솔에 출력한다 */
export function inspectGlb(scene: Object3D, animations: AnimationClip[], label = 'parrot.glb'): GlbReport {
  const report: GlbReport = { bones: [], clips: [], morphs: {}, meshes: [] };
  scene.traverse(o => {
    if ((o as Bone).isBone) report.bones.push(o.name);
    const m = o as Mesh;
    if (m.isMesh) {
      report.meshes.push(m.name);
      if (m.morphTargetDictionary) report.morphs[m.name] = Object.keys(m.morphTargetDictionary);
    }
  });
  report.clips = animations.map(a => ({ name: a.name, duration: Number(a.duration.toFixed(2)) }));
  console.groupCollapsed(`[3D] ${label} — 뼈 ${report.bones.length} · 클립 ${report.clips.length} · 블렌드셰이프 ${Object.values(report.morphs).flat().length}`);
  console.log('뼈(Bone):', report.bones);
  console.table(report.clips);
  console.log('블렌드셰이프(메쉬별):', report.morphs);
  console.log('메쉬:', report.meshes);
  console.groupEnd();
  return report;
}
