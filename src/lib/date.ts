const pad = (n: number) => String(n).padStart(2, '0');

export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => toKey(new Date());
export const monthKey = (y: number, m: number) => `${y}-${pad(m + 1)}`;

export function parseKey(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** a → b 까지의 날짜 차이(일). b 가 미래면 양수 */
export function diffDays(a: string, b: string) {
  return Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86400000);
}

export function monthRange(y: number, m: number) {
  const last = new Date(y, m + 1, 0).getDate();
  return { from: `${monthKey(y, m)}-01`, to: `${monthKey(y, m)}-${pad(last)}` };
}

export function shiftMonth(y: number, m: number, delta: number) {
  const d = new Date(y, m + delta, 1);
  return { y: d.getFullYear(), m: d.getMonth() };
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export function prettyDate(key: string) {
  const d = parseKey(key);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`;
}
export function shortDate(key: string) {
  const d = parseKey(key);
  return `${d.getFullYear() % 100}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}
