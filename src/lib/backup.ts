import { savedCloset, type SavedCloset } from '../arcade/closet';
import { api } from './api';
import { blobToDataUrl, dataUrlToBlob } from './image';
import { monthRange, shiftMonth } from './date';
import type { DayRecord, Photo, Settings } from './types';

export interface BackupFile {
  app: 'chorong-pink-diary';
  version: 1;
  exportedAt: string;
  settings: Settings;
  closet?: SavedCloset;
  days: DayRecord[];
  photos: { date: string; memo: string; favorite: boolean; type: string; data: string }[];
}

/** 최근 달부터 거꾸로 훑어 12달 연속 비어 있으면 멈춘다 */
export async function collectAllPhotos(onStep?: (label: string) => void) {
  const now = new Date();
  const all: Photo[] = [];
  let empty = 0;
  for (let i = 0; empty < 12 && i < 240; i++) {
    const { y, m } = shiftMonth(now.getFullYear(), now.getMonth(), -i);
    onStep?.(`${y}년 ${m + 1}월 사진 확인 중`);
    const { from, to } = monthRange(y, m);
    const list = await api.photos(from, to);
    empty = list.length ? 0 : empty + 1;
    all.push(...list);
  }
  return all;
}

export async function exportBackup(days: DayRecord[], settings: Settings, onStep: (label: string) => void) {
  const photos = await collectAllPhotos(onStep);
  const out: BackupFile['photos'] = [];
  for (let i = 0; i < photos.length; i++) {
    const p = photos[i];
    onStep(`사진 담는 중 ${i + 1}/${photos.length}`);
    const res = await fetch(p.url);
    if (!res.ok) throw new Error('사진을 내려받지 못했어요. 잠시 후 다시 시도해 주세요.');
    const blob = await res.blob();
    out.push({ date: p.date, memo: p.memo, favorite: p.favorite, type: blob.type || 'image/jpeg', data: await blobToDataUrl(blob) });
  }
  const file: BackupFile = {
    app: 'chorong-pink-diary',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    days,
    photos: out,
    closet: savedCloset(),
  };
  const blob = new Blob([JSON.stringify(file)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `초롱이-다이어리-백업-${file.exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return { photos: out.length, days: days.length };
}

export async function readBackup(file: File): Promise<BackupFile> {
  let data: BackupFile;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('백업 파일을 읽을 수 없어요.');
  }
  if (data?.app !== 'chorong-pink-diary' || !Array.isArray(data.days) || !Array.isArray(data.photos)) {
    throw new Error('초롱이 다이어리 백업 파일이 아니에요.');
  }
  return data;
}

/** 기존 기록과 합치기: 비어 있는 항목만 백업으로 채운다 */
export function mergeDay(current: DayRecord | undefined, incoming: DayRecord): DayRecord | null {
  if (!current) return { date: incoming.date, care: incoming.care ?? {}, mood: incoming.mood ?? '', diary: incoming.diary ?? '' };
  const care = { ...incoming.care, ...current.care };
  const merged: DayRecord = {
    ...current,
    care,
    mood: current.mood || incoming.mood || '',
    diary: current.diary || incoming.diary || '',
  };
  const changed =
    Object.keys(care).length !== Object.keys(current.care).length || merged.mood !== current.mood || merged.diary !== current.diary;
  return changed ? merged : null;
}

export async function importPhotos(
  photos: BackupFile['photos'],
  onStep: (label: string) => void,
) {
  const byDate = new Map<string, BackupFile['photos']>();
  for (const p of photos) byDate.set(p.date, [...(byDate.get(p.date) ?? []), p]);
  let done = 0;
  for (const [date, list] of byDate) {
    onStep(`사진 올리는 중 ${done}/${photos.length}`);
    const before = new Set((await api.photos(date, date)).map(p => String(p.id)));
    const blobs = await Promise.all(list.map(p => dataUrlToBlob(p.data)));
    await api.upload(date, blobs);
    // 새로 생긴 사진에 메모·즐겨찾기 복원 (올린 순서대로 매칭)
    const added = (await api.photos(date, date)).filter(p => !before.has(String(p.id)));
    for (let i = 0; i < Math.min(added.length, list.length); i++) {
      if (list[i].memo) await api.updatePhoto(added[i], 'memo', list[i].memo).catch(() => {});
      if (list[i].favorite) await api.updatePhoto(added[i], 'favorite', true).catch(() => {});
    }
    done += list.length;
  }
  onStep(`사진 ${done}장 복원 완료`);
}
