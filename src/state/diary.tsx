import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError, getToken, setUnauthorizedHandler } from '../lib/api';
import { cacheDays, cachedDays, cachedSettings, kvGet, kvSet } from '../lib/db';
import { monthRange, todayKey } from '../lib/date';
import { readCaptureDate } from '../lib/captureDate';
import { emptyDay, summarize, type CareSummary } from '../lib/care';
import type { DayRecord, Photo, Settings } from '../lib/types';
import { loadCloset } from '../arcade/closet';
import { mascotBus } from './bus';

export type Gate = 'checking' | 'setup' | 'locked' | 'open' | 'offline';

interface DiaryState {
  gate: Gate;
  setGate: (g: Gate) => void;
  days: Record<string, DayRecord>;
  settings: Settings;
  summary: CareSummary;
  syncing: boolean;
  photosByMonth: Record<string, Photo[]>;
  loadMonth: (y: number, m: number, force?: boolean) => Promise<Photo[]>;
  photosOn: (date: string) => Photo[];
  /** 날짜 기록 수정. 저장은 순서대로 하나씩 처리하고, 실행 시점의 최신 기록에 updater 를 적용한다 */
  updateDay: (date: string, updater: (cur: DayRecord) => DayRecord, opts?: { quiet?: boolean }) => Promise<boolean>;
  saveSettings: (s: Settings) => Promise<boolean>;
  /** 촬영일(EXIF)별로 나눠 올린다. 성공하면 사진이 붙은 날짜 목록을 돌려준다 */
  upload: (date: string, files: File[]) => Promise<string[] | null>;
  refreshPhotos: (date: string) => void;
  uploading: string;
  removePhoto: (p: Photo) => Promise<boolean>;
  patchPhoto: (p: Photo, field: 'memo' | 'favorite', value: string | boolean) => Promise<boolean>;
  refresh: () => Promise<void>;
  lock: () => void;
  toast: string;
  showToast: (msg: string) => void;
}

const DEFAULT_SETTINGS: Settings = { wingCycleDays: 45, weighCycleDays: 7 };
const Ctx = createContext<DiaryState | null>(null);

export function useDiary() {
  const v = useContext(Ctx);
  if (!v) throw new Error('DiaryProvider 가 필요해요');
  return v;
}

const toMap = (list: DayRecord[]) => Object.fromEntries(list.map(d => [d.date, d]));

export function DiaryProvider({ children }: { children: ReactNode }) {
  const [gate, setGate] = useState<Gate>('checking');
  const [days, setDays] = useState<Record<string, DayRecord>>({});
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [syncing, setSyncing] = useState(false);
  const [photosByMonth, setPhotosByMonth] = useState<Record<string, Photo[]>>({});
  const [uploading, setUploading] = useState('');
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number>(0);
  const inflight = useRef<Record<string, Promise<Photo[]> | undefined>>({});

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  }, []);

  const lock = useCallback(() => {
    api.lock();
    setPhotosByMonth({});
    inflight.current = {};
    setGate('locked');
  }, []);

  useEffect(() => setUnauthorizedHandler(() => setGate(g => (g === 'open' ? 'locked' : g))), []);

  const refresh = useCallback(async () => {
    setSyncing(true);
    try {
      const r = await api.bootstrap();
      setDays(toMap(r.days));
      setSettings({ ...DEFAULT_SETTINGS, ...r.settings });
      cacheDays(r.days);
      kvSet('settings', r.settings);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) showToast('기록을 불러오지 못했어요. 저장된 기록을 보여 줄게요.');
    } finally {
      setSyncing(false);
    }
  }, [showToast]);

  // 첫 실행: 캐시를 먼저 보여 주고 인증 상태 확인
  useEffect(() => {
    (async () => {
      const [cd, cs] = await Promise.all([cachedDays(), cachedSettings(), loadCloset()]);
      if (cd.length) setDays(toMap(cd));
      if (cs) setSettings({ ...DEFAULT_SETTINGS, ...cs });
      try {
        const info = await api.status();
        if (!info.pinConfigured) setGate('setup');
        else if (info.authenticated && getToken()) {
          // '앱을 열 때마다 잠그기'(기본 켜짐)면 저장된 로그인도 지우고 잠금 화면부터
          if ((await kvGet<boolean>('lock-on-open')) ?? true) {
            api.lock();
            setGate('locked');
          } else setGate('open');
        }
        else setGate('locked');
      } catch {
        setGate('offline');
      }
    })();
  }, []);

  useEffect(() => {
    if (gate === 'open') refresh();
  }, [gate, refresh]);

  const loadedAt = useRef<Record<string, number>>({});
  const loadMonth = useCallback((y: number, m: number, force = false) => {
    const { from, to } = monthRange(y, m);
    const key = from.slice(0, 7);
    loadedAt.current[key] = Date.now();
    const existing = inflight.current[key];
    if (!force && existing) return existing;
    const p = api
      .photos(from, to)
      .then(list => {
        setPhotosByMonth(prev => ({ ...prev, [key]: list }));
        return list;
      })
      .catch(e => {
        delete inflight.current[key];
        if (!(e instanceof ApiError && e.status === 401)) showToast(e.message || '사진을 불러오지 못했어요.');
        return [] as Photo[];
      });
    inflight.current[key] = p;
    return p;
  }, [showToast]);

  // 사진 주소(서명 URL)는 시간이 지나면 만료된다: 앱으로 돌아왔을 때 20분 넘은 달은 새로 받는다
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || gate !== 'open') return;
      const stale = Object.entries(loadedAt.current).filter(([, t]) => Date.now() - t > 20 * 60 * 1000);
      for (const [key] of stale) {
        const [y, m] = key.split('-').map(Number);
        loadMonth(y, m - 1, true);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [gate, loadMonth]);

  // 사진이 안 열리면(만료 등) 그 달을 한 번 새로 받는다. 같은 달은 1분에 한 번만
  const lastRefresh = useRef<Record<string, number>>({});
  const refreshPhotos = useCallback((date: string) => {
    const key = date.slice(0, 7);
    if (Date.now() - (lastRefresh.current[key] ?? 0) < 60 * 1000) return;
    lastRefresh.current[key] = Date.now();
    const [y, m] = key.split('-').map(Number);
    loadMonth(y, m - 1, true);
  }, [loadMonth]);

  const photosOn = useCallback(
    (date: string) => (photosByMonth[date.slice(0, 7)] ?? []).filter(p => p.date === date),
    [photosByMonth],
  );

  const daysRef = useRef(days);
  daysRef.current = days;
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());

  const updateDay = useCallback(
    (date: string, updater: (cur: DayRecord) => DayRecord, opts: { quiet?: boolean } = {}) => {
      const run = async () => {
        const prev = daysRef.current[date];
        const next = updater(prev ?? emptyDay(date));
        daysRef.current = { ...daysRef.current, [date]: next };
        setDays(d => ({ ...d, [date]: next }));
        try {
          const r = await api.saveDay(next);
          setDays(d => {
            const merged = { ...d };
            if (r.day) merged[date] = r.day;
            else delete merged[date];
            daysRef.current = merged;
            cacheDays(Object.values(merged));
            return merged;
          });
          if (!opts.quiet) mascotBus.emit({ type: 'fly' });
          return true;
        } catch (e) {
          setDays(d => {
            const merged = { ...d };
            if (prev) merged[date] = prev;
            else delete merged[date];
            daysRef.current = merged;
            return merged;
          });
          showToast(e instanceof Error ? e.message : '저장하지 못했어요.');
          return false;
        }
      };
      // 케어 스티커와 일기 자동 저장이 동시에 일어나도 서로 덮어쓰지 않도록 줄 세운다
      const p = saveQueue.current.then(run, run);
      saveQueue.current = p;
      return p;
    },
    [showToast],
  );

  const saveSettings = useCallback(async (s: Settings) => {
    try {
      const r = await api.saveSettings(s);
      setSettings(r.settings);
      kvSet('settings', r.settings);
      showToast('설정을 저장했어요');
      return true;
    } catch (e) {
      showToast(e instanceof Error ? e.message : '설정을 저장하지 못했어요.');
      return false;
    }
  }, [showToast]);

  const reloadMonthOf = useCallback(async (date: string) => {
    const [y, m] = date.split('-').map(Number);
    delete inflight.current[date.slice(0, 7)];
    await loadMonth(y, m - 1, true);
  }, [loadMonth]);

  const upload = useCallback(async (date: string, files: File[]) => {
    if (!files.length) return null;
    setUploading(`0/${files.length}`);
    try {
      const today = todayKey();
      const groups = new Map<string, File[]>();
      for (const f of files) {
        const captured = await readCaptureDate(f);
        // 촬영일이 없거나 미래(시계 오류)면 고른 날짜에 붙인다
        const target = captured && captured <= today ? captured : date;
        groups.set(target, [...(groups.get(target) ?? []), f]);
      }
      let done = 0;
      for (const [d, list] of groups) {
        await api.upload(d, list, n => setUploading(`${done + n}/${files.length}`));
        done += list.length;
      }
      const dates = [...groups.keys()].sort();
      await Promise.all(dates.map(d => d.slice(0, 7)).filter((m, i, a) => a.indexOf(m) === i).map(m => reloadMonthOf(m + '-01')));
      const moved = dates.filter(d => d !== date);
      showToast(
        moved.length
          ? `찍은 날짜에 맞춰 붙였어요 · ${dates.map(d => `${Number(d.slice(5, 7))}/${Number(d.slice(8))} ${groups.get(d)!.length}장`).join(', ')}`
          : `사진 ${files.length}장을 붙였어요`,
      );
      mascotBus.emit({ type: 'fly' });
      return dates;
    } catch (e) {
      showToast(e instanceof Error ? e.message : '사진을 올리지 못했어요.');
      return null;
    } finally {
      setUploading('');
    }
  }, [reloadMonthOf, showToast]);

  const removePhoto = useCallback(async (p: Photo) => {
    try {
      await api.deletePhoto(p);
      const key = p.date.slice(0, 7);
      setPhotosByMonth(prev => ({ ...prev, [key]: (prev[key] ?? []).filter(x => x.id !== p.id) }));
      showToast('사진을 지웠어요');
      return true;
    } catch (e) {
      showToast(e instanceof Error ? e.message : '사진을 지우지 못했어요.');
      return false;
    }
  }, [showToast]);

  const patchPhoto = useCallback(async (p: Photo, field: 'memo' | 'favorite', value: string | boolean) => {
    const key = p.date.slice(0, 7);
    const apply = (v: string | boolean) =>
      setPhotosByMonth(prev => ({
        ...prev,
        [key]: (prev[key] ?? []).map(x => (x.id === p.id ? { ...x, [field]: v } : x)),
      }));
    const old = p[field];
    apply(value);
    try {
      await api.updatePhoto(p, field, value);
      return true;
    } catch (e) {
      apply(old);
      showToast(e instanceof Error ? e.message : '저장하지 못했어요.');
      return false;
    }
  }, [showToast]);

  const summary = useMemo(() => summarize(Object.values(days), settings), [days, settings]);

  const value: DiaryState = {
    gate, setGate, days, settings, summary, syncing, photosByMonth, loadMonth, photosOn,
    updateDay, saveSettings, upload, uploading, refreshPhotos, removePhoto, patchPhoto, refresh, lock, toast, showToast,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
