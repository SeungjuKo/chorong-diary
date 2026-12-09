import { useEffect, useState } from 'react';
import { db } from '../lib/db';

export interface Sprite {
  src: string | null; // null 이면 SVG 폴백
  facing: 1 | -1; // 그림이 바라보는 방향(오른쪽 1, 왼쪽 -1)
}

function probe(src: string) {
  return new Promise<boolean>(resolve => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0);
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

export const MASCOT_EVENT = 'chorong-mascot-updated';

/** 사용자 업로드 PNG → /public PNG → SVG 폴백 순서로 스프라이트 결정 */
export function useMascotSprites() {
  const [sprites, setSprites] = useState<{ idle: Sprite; fly: Sprite }>({
    idle: { src: null, facing: 1 },
    fly: { src: null, facing: 1 },
  });

  useEffect(() => {
    let urls: string[] = [];
    let alive = true;
    const load = async () => {
      urls.forEach(u => URL.revokeObjectURL(u));
      urls = [];
      let customIdle: string | null = null;
      let customFly: string | null = null;
      try {
        const [i, f] = await Promise.all([db.assets.get('mascot-idle'), db.assets.get('mascot-fly')]);
        if (i) urls.push((customIdle = URL.createObjectURL(i.blob)));
        if (f) urls.push((customFly = URL.createObjectURL(f.blob)));
      } catch {
        /* IndexedDB 사용 불가 */
      }
      const idle = customIdle ?? ((await probe('/chorong-idle.png')) ? '/chorong-idle.png' : null);
      const fly = customFly ?? ((await probe('/chorong-fly.png')) ? '/chorong-fly.png' : null);
      if (!alive) return;
      // 사진 컷아웃은 기본적으로 왼쪽을 바라본다고 가정
      setSprites({
        idle: idle ? { src: idle, facing: -1 } : { src: null, facing: 1 },
        fly: fly ? { src: fly, facing: -1 } : idle ? { src: idle, facing: -1 } : { src: null, facing: 1 },
      });
    };
    load();
    window.addEventListener(MASCOT_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(MASCOT_EVENT, load);
      urls.forEach(u => URL.revokeObjectURL(u));
    };
  }, []);

  return sprites;
}
