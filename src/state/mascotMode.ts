import { useCallback, useEffect, useState } from 'react';
import { kvGet, kvSet } from '../lib/db';

const EVENT = 'chorong-mascot-3d';

/** 3D 초롱이 사용 여부 (기기별 저장, 기본 켜짐). 아직 불러오는 중이면 null */
export function useMascot3D(): [boolean | null, (v: boolean) => void] {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    kvGet<boolean>('mascot-3d').then(v => setOn(v ?? true));
    const h = (e: Event) => setOn((e as CustomEvent<boolean>).detail);
    window.addEventListener(EVENT, h);
    return () => window.removeEventListener(EVENT, h);
  }, []);
  const set = useCallback((v: boolean) => {
    kvSet('mascot-3d', v);
    window.dispatchEvent(new CustomEvent(EVENT, { detail: v }));
  }, []);
  return [on, set];
}
