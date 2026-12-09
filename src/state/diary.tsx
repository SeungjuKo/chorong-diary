import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError, getToken, setUnauthorizedHandler } from '../lib/api';
import { cacheDays, cachedDays, cachedSettings, kvGet, kvSet } from '../lib/db';
import { monthRange } from '../lib/date';
import { summarize, type CareSummary } from '../lib/care';
import type { DayRecord, Photo, Settings } from '../lib/types';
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
  saveDay: (day: DayRecord) => Promise<boolean>;
  saveSettings: (s: Settings) => Promise<boolean>;
  upload: (date: string, files: File[]) => Promise<boolean>;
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
      const [cd, cs] = await Promise.all([cachedDays(), cachedSettings()]);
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

  const loadMonth = useCallback((y: number, m: number, force = false) => {
    const { from, to } = monthRange(y, m);
    const key = from.slice(0, 7);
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

  const photosOn = useCallback(
    (date: string) => (photosByMonth[date.slice(0, 7)] ?? []).filter(p => p.date === date),
    [photosByMonth],
  );

  const saveDay = useCallback(async (day: DayRecord) => {
    const prev = days[day.date];
    setDays(d => ({ ...d, [day.date]: day }));
    try {
      const r = await api.saveDay(day);
      setDays(d => {
        const next = { ...d };
        if (r.day) next[day.date] = r.day;
        else delete next[day.date];
        cacheDays(Object.values(next));
        return next;
      });
      mascotBus.emit({ type: 'fly' });
      return true;
    } catch (e) {
      setDays(d => {
        const next = { ...d };
        if (prev) next[day.date] = prev;
        else delete next[day.date];
        return next;
      });
      showToast(e instanceof Error ? e.message : '저장하지 못했어요.');
      return false;
    }
  }, [days, showToast]);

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
    if (!files.length) return false;
    setUploading(`0/${files.length}`);
    try {
      await api.upload(date, files, (done, total) => setUploading(`${done}/${total}`));
      await reloadMonthOf(date);
      showToast(`사진 ${files.length}장을 붙였어요`);
      mascotBus.emit({ type: 'fly' });
      return true;
    } catch (e) {
      showToast(e instanceof Error ? e.message : '사진을 올리지 못했어요.');
      return false;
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
    saveDay, saveSettings, upload, uploading, removePhoto, patchPhoto, refresh, lock, toast, showToast,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
