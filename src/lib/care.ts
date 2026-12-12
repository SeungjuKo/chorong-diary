import type { CareKey, DayRecord, Mood, Settings } from './types';
import { diffDays, todayKey } from './date';

export const CARE_ORDER: CareKey[] = ['wing', 'vet', 'weight', 'trim', 'molt', 'bath', 'poop', 'treat'];

export const CARE_META: Record<CareKey, { label: string; short: string; dot: string; bg: string }> = {
  wing: { label: '윙컷 (날개 손질)', short: '윙컷', dot: '#FF8FB6', bg: '#FFEBF2' },
  vet: { label: '동물병원', short: '병원', dot: '#469D6E', bg: '#E4F7ED' },
  weight: { label: '몸무게 측정', short: '몸무게', dot: '#F6B26B', bg: '#FFF3C9' },
  trim: { label: '발톱·부리 손질', short: '손질', dot: '#B79CF2', bg: '#EFE6FF' },
  molt: { label: '털갈이', short: '털갈이', dot: '#C9A27E', bg: '#F8EDE3' },
  bath: { label: '목욕 완료', short: '목욕', dot: '#7DB9F0', bg: '#E3F1FF' },
  poop: { label: '응가·컨디션', short: '컨디션', dot: '#E8A1C4', bg: '#FCEAF4' },
  treat: { label: '오늘 준 특식', short: '특식', dot: '#FFB37A', bg: '#FFEFE0' },
};

export const MOODS: { key: Exclude<Mood, ''>; label: string }[] = [
  { key: 'excited', label: '신남' },
  { key: 'sweet', label: '애교쟁이' },
  { key: 'sleepy', label: '졸림' },
  { key: 'grumpy', label: '까칠함' },
  { key: 'fluffy', label: '털뿜뿜' },
];

export const TREATS = ['해바라기씨', '사과', '바나나', '블루베리', '당근', '수수', '조', '브로콜리'];

export function emptyDay(date: string): DayRecord {
  return { date, care: {}, mood: '', diary: '' };
}

export interface CareSummary {
  lastWing?: string;
  wingDays?: number;
  wingDue: boolean;
  nextVet?: string;
  vetDays?: number; // 다음 예약까지 남은 일수
  lastVet?: string;
  lastWeight?: { date: string; grams: number };
  weighDue: boolean;
}

export function summarize(days: DayRecord[], settings: Settings): CareSummary {
  const today = todayKey();
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let lastWing: string | undefined;
  let lastVet: string | undefined;
  let nextVet: string | undefined;
  let lastWeight: CareSummary['lastWeight'];
  for (const d of sorted) {
    if (d.date > today) continue;
    if (d.care.wing) lastWing = d.date;
    if (d.care.vet) lastVet = d.date;
    if (d.care.weight?.grams) lastWeight = { date: d.date, grams: d.care.weight.grams };
  }
  for (const d of sorted) {
    const nv = d.care.vet?.nextVisit;
    if (nv && nv >= today && (!nextVet || nv < nextVet)) nextVet = nv;
  }
  const wingDays = lastWing ? diffDays(lastWing, today) : undefined;
  return {
    lastWing,
    wingDays,
    wingDue: wingDays !== undefined && wingDays >= settings.wingCycleDays,
    nextVet,
    vetDays: nextVet ? diffDays(today, nextVet) : undefined,
    lastVet,
    lastWeight,
    weighDue: !lastWeight || diffDays(lastWeight.date, today) >= settings.weighCycleDays,
  };
}

const RANDOM_LINES = [
  '엄마는 왜 이렇게 동그랗게 생겼어?',
  '엄마 나랑 같이 놀아줘서 고마워.',
  '해바라기씨 하나만 줘!',
  '엄마 볼따구 한번만 만져봐도 돼?',
  '지우 엄마, 오늘 내 사진 찍었어?',
  '목욕하고 뽀송해지고 싶어!',
  '머리 긁어 줘, 여기 여기!',
  '오늘 일기에 나 귀엽다고 써 줘',
  '삐약! 아니 꺅!',
  '지우 엄마, 숙제 다 했어? 나랑 놀자',
];

export function chorongLines(summary: CareSummary, settings: Settings) {
  const lines = [...RANDOM_LINES];
  if (summary.wingDue) lines.push(`윙컷한 지 ${settings.wingCycleDays}일 넘었어! 날개 봐줘!`, `날개가 길어져서 멀리 날 수 있을 것 같아!`);
  if (summary.weighDue) lines.push('이번 주 내 몸무게 재줄 거지?');
  if (summary.vetDays !== undefined && summary.vetDays <= 3) lines.push(summary.vetDays === 0 ? '오늘 병원 가는 날이야... 안아 줘' : `병원 가기 ${summary.vetDays}일 전이야. 떨려!`);
  if (summary.lastWeight) lines.push(`나 지금 ${summary.lastWeight.grams.toFixed(1)}g! 딱 좋지?`);
  return lines;
}
