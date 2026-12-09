// 개발 모드(?demo) 전용 가짜 데이터. 운영 빌드에서는 import.meta.env.DEV 가 false 라 제거된다
import type { DayRecord, Photo, Settings } from './types';
import { toKey } from './date';

const d = (offset: number) => {
  const x = new Date();
  x.setDate(x.getDate() + offset);
  return toKey(x);
};

let days: DayRecord[] = [
  { date: d(-50), care: { wing: { note: '양쪽 4장씩' }, weight: { note: '', grams: 66.8 } }, mood: 'grumpy', diary: '' },
  { date: d(-30), care: { weight: { note: '', grams: 67.5 }, bath: { note: '' } }, mood: 'excited', diary: '' },
  { date: d(-14), care: { vet: { note: '정기 검진, 깃털 상태 좋음', cost: 35000, hospital: '초록 동물병원', nextVisit: d(9) }, weight: { note: '', grams: 68.2 } }, mood: 'sleepy', diary: '병원 다녀와서 계속 잤다.' },
  { date: d(-6), care: { weight: { note: '', grams: 68.9 }, treat: { note: '', items: ['해바라기씨', '사과'] } }, mood: 'sweet', diary: '' },
  { date: d(-1), care: { bath: { note: '' }, poop: { note: '', status: 'ok' } }, mood: 'fluffy', diary: '목욕하고 털 뿜뿜!' },
  { date: d(0), care: { weight: { note: '', grams: 69.4 }, molt: { note: '', level: 2 } }, mood: 'excited', diary: '오늘 초롱이가 내 어깨에서 노래를 불렀다. 너무 귀여워서 숙제를 못 했다.' },
];
let settings: Settings = { wingCycleDays: 45, weighCycleDays: 7 };
const photos: Photo[] = [
  { id: 'p1', date: d(0), url: '/chorong-idle.png', memo: '어깨 위 초롱이', favorite: true },
  { id: 'p2', date: d(0), url: '/icons/icon-512.png', memo: '', favorite: false },
  { id: 'p3', date: d(0), url: '/apple-touch-icon.png', memo: '', favorite: false },
  { id: 'p4', date: d(-1), url: '/icons/icon-512.png', memo: '목욕 후 뽀송', favorite: false },
  { id: 'p5', date: d(-6), url: '/chorong-idle.png', memo: '', favorite: true },
  { id: 'p6', date: (() => { const x = new Date(); x.setFullYear(x.getFullYear() - 1); return toKey(x); })(), url: '/icons/icon-512.png', memo: '처음 집에 온 날', favorite: true },
];

export const demo = {
  status: async () => ({ pinConfigured: true, authenticated: true }),
  bootstrap: async () => ({ days, settings }),
  saveDay: async (day: DayRecord) => {
    days = [...days.filter(x => x.date !== day.date), day];
    return { day };
  },
  saveSettings: async (s: Settings) => ({ settings: (settings = s) }),
  photos: async (from: string, to: string) => photos.filter(p => p.date >= from && p.date <= to),
  favorites: async () => photos.filter(p => p.favorite),
  updatePhoto: async (p: Photo, field: 'memo' | 'favorite', value: string | boolean) => {
    const t = photos.find(x => x.id === p.id);
    if (t) Object.assign(t, { [field]: value });
    return {};
  },
};
