import type { DayRecord, Photo, Settings } from './types';
import { compressImage } from './image';
import { demo } from './demo';

const DEMO = import.meta.env.DEV && new URLSearchParams(location.search).has('demo');

const AUTH_API = 'https://cmfteohycprcjrkknmoz.supabase.co/functions/v1/chorong-api';
const PUBLISHABLE_KEY = 'sb_publishable_NoMkmdMoxhHc3l1ItNYTtw_B9RCy0wX';
const TOKEN_KEY = 'chorong-diary-session-token';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}
function setToken(token: string) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* 무시 */
  }
}

async function request<T>(url: string, headers: Record<string, string>, body: object, action: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('인터넷 연결을 확인해 주세요.', 0);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && action !== 'unlock') {
      setToken('');
      onUnauthorized();
    }
    throw new ApiError(data.error || '서버 요청에 실패했어요.', response.status);
  }
  return data as T;
}

/** 기존 Supabase 함수(인증·사진 원본) */
function auth<T>(action: string, payload: object = {}) {
  const headers: Record<string, string> = { apikey: PUBLISHABLE_KEY };
  const token = getToken();
  if (token) headers['x-chorong-token'] = token;
  return request<T>(AUTH_API, headers, { action, ...payload }, action);
}

/** Vercel 함수(케어·일기·메모·설정) */
function data<T>(action: string, payload: object = {}) {
  return request<T>('/api/diary', { 'x-chorong-token': getToken() }, { action, ...payload }, action);
}

const realApi = {
  status: () => auth<{ pinConfigured: boolean; authenticated: boolean }>('status'),
  async setupPin(pin: string) {
    const r = await auth<{ token?: string }>('setup-pin', { pin });
    if (r.token) setToken(r.token);
  },
  async unlock(pin: string) {
    const r = await auth<{ token?: string }>('unlock', { pin });
    if (r.token) setToken(r.token);
  },
  lock: () => setToken(''),

  bootstrap: () => data<{ days: DayRecord[]; settings: Settings }>('bootstrap'),
  saveDay: (day: DayRecord) => data<{ day: DayRecord | null }>('day-save', { day }),
  saveSettings: (settings: Settings) => data<{ settings: Settings }>('settings-save', { settings }),

  async photos(from: string, to: string): Promise<Photo[]> {
    try {
      return (await data<{ photos: Photo[] }>('photos', { from, to })).photos;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 0)) throw error;
      // 메모 저장소가 잠시 안 될 때는 사진만이라도 보여 준다
      const r = await auth<{ photos: Photo[] }>('list', { from, to });
      return r.photos.map(p => ({ ...p, memo: '', favorite: false, metadataUnavailable: true }));
    }
  },
  favorites: async () => (await data<{ photos: Photo[] }>('favorites')).photos,
  updatePhoto: (photo: Photo, field: 'memo' | 'favorite', value: string | boolean) =>
    data('photo-update', { date: photo.date, id: photo.id, field, value }),

  async deletePhoto(photo: Photo) {
    await auth('delete-photo', { id: photo.id });
    await data('photo-cleared', { date: photo.date, id: photo.id }).catch(() => {});
  },

  /** 사진 업로드: 압축 → 서명 URL 로 PUT → 확정. WebP 를 거절하면 JPEG 로 재시도 */
  async upload(date: string, files: Blob[], onProgress?: (done: number, total: number) => void) {
    let type: 'image/webp' | 'image/jpeg' = 'image/webp';
    const blobs: Blob[] = [];
    for (const f of files) blobs.push(await compressImage(f, { type }));
    const meta = (list: Blob[]) =>
      list.map((b, i) => ({ name: `chorong-${date}-${i + 1}.${b.type === 'image/webp' ? 'webp' : 'jpg'}`, type: b.type, size: b.size }));

    let prepared: { uploads: { signedUrl: string; storagePath: string; name: string; type: string; size: number }[] };
    try {
      prepared = await auth('prepare-upload', { date, files: meta(blobs) });
    } catch (error) {
      if (!(error instanceof ApiError) || error.status === 401 || error.status === 0) throw error;
      type = 'image/jpeg';
      for (let i = 0; i < blobs.length; i++) if (blobs[i].type !== type) blobs[i] = await compressImage(files[i], { type });
      prepared = await auth('prepare-upload', { date, files: meta(blobs) });
    }
    const { uploads } = prepared;
    if (!Array.isArray(uploads) || uploads.length !== blobs.length) throw new Error('업로드 준비에 실패했어요.');
    const items = [];
    for (let i = 0; i < blobs.length; i++) {
      const target = uploads[i];
      const put = await fetch(target.signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': target.type || blobs[i].type, 'x-upsert': 'false' },
        body: blobs[i],
      });
      if (!put.ok) throw new Error('클라우드에 사진을 올리지 못했어요.');
      items.push({ storagePath: target.storagePath, name: target.name, type: target.type, size: target.size });
      onProgress?.(i + 1, blobs.length);
    }
    await auth('confirm-upload', { date, items });
  },
};

export const api: typeof realApi = DEMO
  ? { ...realApi, ...demo, unlock: async () => {}, lock: () => {}, deletePhoto: async () => {}, upload: async () => {} }
  : realApi;
