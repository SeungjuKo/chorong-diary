import Dexie, { type Table } from 'dexie';
import type { DayRecord, Settings } from './types';

/** 기기 안 IndexedDB: 클라우드 기록의 로컬 캐시 + 기기별 설정(마스코트 이미지 등) */
export interface KV {
  key: string;
  value: unknown;
}
export interface Asset {
  key: 'mascot-idle' | 'mascot-fly';
  blob: Blob;
}

class ChorongDB extends Dexie {
  days!: Table<DayRecord, string>;
  kv!: Table<KV, string>;
  assets!: Table<Asset, string>;
  constructor() {
    super('chorong-pink-diary');
    this.version(1).stores({ days: 'date', kv: 'key', assets: 'key' });
  }
}

export const db = new ChorongDB();

export async function kvGet<T>(key: string): Promise<T | undefined> {
  try {
    return (await db.kv.get(key))?.value as T | undefined;
  } catch {
    return undefined;
  }
}
export async function kvSet(key: string, value: unknown) {
  try {
    await db.kv.put({ key, value });
  } catch {
    /* 사파리 사생활 보호 모드 등 */
  }
}

export async function cacheDays(days: DayRecord[]) {
  try {
    await db.transaction('rw', db.days, async () => {
      await db.days.clear();
      await db.days.bulkPut(days);
    });
  } catch {
    /* 캐시 실패는 무시 */
  }
}
export async function cachedDays() {
  try {
    return await db.days.toArray();
  } catch {
    return [];
  }
}
export const cachedSettings = () => kvGet<Settings>('settings');
export async function kvDel(key: string) {
  try {
    await db.kv.delete(key);
  } catch {
    /* 무시 */
  }
}
