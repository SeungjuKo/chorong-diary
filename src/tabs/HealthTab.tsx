import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { FeatherIcon, HealthIcon, ScaleIcon, VetIcon } from '../components/icons';
import { PageTitle, SectionTitle } from '../components/ui';
import { diffDays, prettyDate, shortDate, todayKey } from '../lib/date';
import { perchRef } from '../state/bus';
import { useDiary } from '../state/diary';

type Range = 30 | 90 | 0;

export function HealthTab() {
  const { days, summary, settings } = useDiary();
  const [range, setRange] = useState<Range>(90);
  const sorted = useMemo(() => Object.values(days).sort((a, b) => a.date.localeCompare(b.date)), [days]);
  const weights = useMemo(() => {
    const today = todayKey();
    return sorted
      .filter(d => d.care.weight?.grams && (range === 0 || diffDays(d.date, today) <= range))
      .map(d => ({ date: d.date, g: d.care.weight!.grams! }));
  }, [sorted, range]);
  const wings = sorted.filter(d => d.care.wing).reverse();
  const vets = sorted.filter(d => d.care.vet).reverse();

  // 2주 사이 10% 이상 체중 변화 감지 (앵무새 건강 이상 신호)
  const alert = useMemo(() => {
    const all = sorted.filter(d => d.care.weight?.grams);
    if (all.length < 2) return '';
    const last = all[all.length - 1];
    const base = [...all].reverse().find(d => diffDays(d.date, last.date) >= 7 && diffDays(d.date, last.date) <= 21);
    if (!base) return '';
    const change = (last.care.weight!.grams! - base.care.weight!.grams!) / base.care.weight!.grams!;
    if (Math.abs(change) < 0.1) return '';
    return `최근 ${diffDays(base.date, last.date)}일 동안 몸무게가 ${(change * 100).toFixed(1)}% ${change < 0 ? '줄었어요' : '늘었어요'}. 컨디션을 잘 살펴보고 필요하면 병원에 물어봐요.`;
  }, [sorted]);

  return (
    <div className="space-y-4">
      <PageTitle title="건강·체중 수첩" sub="0.1g까지 꼼꼼하게 지켜 줄게" />
      <section ref={perchRef('health')} className="card relative !mt-2 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HealthIcon size={28} />
            <h2 className="font-round text-[19px] text-ink">체중 변화</h2>
          </div>
          <div className="flex rounded-full bg-blush p-0.5">
            {([30, 90, 0] as Range[]).map(r => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-full px-2.5 py-1 font-round text-[12px] ${range === r ? 'bg-white text-pink-deep shadow-sm' : 'text-mute'}`}
              >
                {r === 0 ? '전체' : r === 30 ? '1달' : '3달'}
              </button>
            ))}
          </div>
        </div>
        <div className="mb-2 flex items-end gap-2 px-1">
          <span className="font-round text-[30px] leading-none text-pink">{summary.lastWeight ? summary.lastWeight.grams.toFixed(1) : '--.-'}</span>
          <span className="pb-0.5 font-round text-[15px] text-mute">g</span>
          {summary.lastWeight && <span className="pb-1 text-[12px] text-mute">· {shortDate(summary.lastWeight.date)} 측정</span>}
        </div>
        <WeightChart points={weights} />
        {alert && <p className="mt-3 rounded-[16px] bg-[#FFF0DC] px-3 py-2.5 text-[13px] leading-relaxed text-[#9A5A1E]">{alert}</p>}
        {summary.weighDue && <p className="mt-2 text-center text-[12px] text-mute">몸무게를 잰 지 {settings.weighCycleDays}일이 넘었어요. 오늘 재 볼까요?</p>}
      </section>

      <section className="card p-4">
        <SectionTitle right={<span className="text-[12px] text-mute">주기 {settings.wingCycleDays}일</span>}>
          <span className="flex items-center gap-1.5">
            <FeatherIcon size={22} /> 윙컷 히스토리
          </span>
        </SectionTitle>
        {wings.length === 0 ? (
          <Empty>윙컷 스티커를 붙이면 여기에 모여요</Empty>
        ) : (
          <ol className="relative ml-3 border-l-2 border-dashed border-line pl-5">
            {wings.map((d, i) => {
              const gap = wings[i + 1] ? diffDays(wings[i + 1].date, d.date) : null;
              return (
                <motion.li key={d.date} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="relative mb-3.5 last:mb-0">
                  <span className="absolute -left-[31px] top-0.5 grid h-5 w-5 place-items-center rounded-full border-2 border-white bg-[#FFB8CF]" />
                  <p className="font-round text-[14px] text-ink">
                    {prettyDate(d.date)} {i === 0 && summary.wingDays !== undefined && <span className="ml-1 text-[12px] text-pink">D+{summary.wingDays}</span>}
                  </p>
                  {gap !== null && <p className="text-[12px] text-mute">이전 윙컷 후 {gap}일 만</p>}
                  {d.care.wing?.note && <p className="mt-0.5 text-[13px] text-ink/80">{d.care.wing.note}</p>}
                </motion.li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="card p-4">
        <SectionTitle right={summary.vetDays !== undefined ? <span className="rounded-full bg-mint px-2.5 py-0.5 font-round text-[12px] text-mint-deep">다음 예약 D-{summary.vetDays}</span> : undefined}>
          <span className="flex items-center gap-1.5">
            <VetIcon size={22} /> 동물병원 진료 기록
          </span>
        </SectionTitle>
        {vets.length === 0 ? (
          <Empty>동물병원 스티커를 붙이면 진료 카드가 생겨요</Empty>
        ) : (
          <div className="space-y-2.5">
            {vets.map(d => {
              const v = d.care.vet!;
              return (
                <div key={d.date} className="rounded-[18px] border-[1.5px] border-[#CDEEDB] bg-mint/60 p-3">
                  <div className="flex items-center justify-between">
                    <p className="font-round text-[14px] text-mint-deep">{prettyDate(d.date)}</p>
                    {v.cost != null && <p className="font-round text-[13px] text-ink">{v.cost.toLocaleString()}원</p>}
                  </div>
                  {v.hospital && <p className="text-[13px] text-ink">{v.hospital}</p>}
                  {v.note && <p className="mt-1 whitespace-pre-wrap text-[13px] text-ink/80">{v.note}</p>}
                  {v.nextVisit && <p className="mt-1.5 inline-block rounded-full bg-white px-2.5 py-0.5 text-[12px] text-mint-deep">다음 예약 {shortDate(v.nextVisit)}</p>}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-[16px] border-2 border-dashed border-line px-3 py-5 text-center text-[13px] text-mute">{children}</p>;
}

/** 0.1g 단위 체중 핑크 꺾은선 그래프 (SVG 직접 구현) */
function WeightChart({ points }: { points: { date: string; g: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const W = 340;
  const H = 170;
  const pad = { l: 36, r: 14, t: 16, b: 26 };

  if (points.length === 0) {
    return (
      <div className="flex h-[150px] flex-col items-center justify-center gap-2 rounded-[18px] bg-[#FFFBFC] text-center">
        <ScaleIcon size={36} />
        <p className="text-[13px] text-mute">몸무게 스티커로 첫 체중을 기록해 보세요</p>
      </div>
    );
  }

  const gs = points.map(p => p.g);
  let min = Math.min(...gs);
  let max = Math.max(...gs);
  if (max - min < 2) {
    const mid = (max + min) / 2;
    min = mid - 1;
    max = mid + 1;
  }
  const span = max - min;
  min -= span * 0.15;
  max += span * 0.15;
  const t0 = new Date(points[0].date).getTime();
  const t1 = new Date(points[points.length - 1].date).getTime();
  const sx = (d: string) => (t1 === t0 ? (pad.l + W - pad.r) / 2 : pad.l + ((new Date(d).getTime() - t0) / (t1 - t0)) * (W - pad.l - pad.r));
  const sy = (g: number) => pad.t + (1 - (g - min) / (max - min)) * (H - pad.t - pad.b);
  const pts = points.map(p => ({ x: sx(p.date), y: sy(p.g), ...p }));

  // 부드러운 곡선 (Catmull-Rom → Bézier)
  const path = pts.reduce((acc, p, i, a) => {
    if (i === 0) return `M${p.x},${p.y}`;
    const p0 = a[i - 2] ?? a[i - 1];
    const p1 = a[i - 1];
    const p3 = a[i + 1] ?? p;
    const c1 = { x: p1.x + (p.x - p0.x) / 6, y: p1.y + (p.y - p0.y) / 6 };
    const c2 = { x: p.x - (p3.x - p1.x) / 6, y: p.y - (p3.y - p1.y) / 6 };
    return `${acc} C${c1.x},${c1.y} ${c2.x},${c2.y} ${p.x},${p.y}`;
  }, '');
  const area = `${path} L${pts[pts.length - 1].x},${H - pad.b} L${pts[0].x},${H - pad.b} Z`;
  const ticks = [0, 1, 2, 3].map(i => min + ((max - min) * i) / 3);
  const shown = active ?? pts.length - 1;
  const ap = pts[shown];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-none select-none" role="img" aria-label="체중 변화 그래프">
      <defs>
        <linearGradient id="wfill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#FF6B9E" stopOpacity="0.22" />
          <stop offset="1" stopColor="#FF6B9E" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map(t => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} stroke="#FFE1EB" strokeDasharray="3 5" />
          <text x={pad.l - 6} y={sy(t) + 4} textAnchor="end" fontSize="10" fill="#9E7B88">
            {t.toFixed(1)}
          </text>
        </g>
      ))}
      <text x={pad.l} y={H - 6} fontSize="10" fill="#9E7B88">
        {shortDate(points[0].date)}
      </text>
      {points.length > 1 && (
        <text x={W - pad.r} y={H - 6} fontSize="10" fill="#9E7B88" textAnchor="end">
          {shortDate(points[points.length - 1].date)}
        </text>
      )}
      <path d={area} fill="url(#wfill)" />
      <motion.path d={path} fill="none" stroke="#FF6B9E" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
      {pts.map((p, i) => (
        <g key={p.date} onPointerDown={() => setActive(i)} onPointerEnter={() => setActive(i)} style={{ cursor: 'pointer' }}>
          <circle cx={p.x} cy={p.y} r={14} fill="transparent" />
          <circle cx={p.x} cy={p.y} r={i === shown ? 6 : 4} fill="#fff" stroke="#FF6B9E" strokeWidth={i === shown ? 3 : 2} />
        </g>
      ))}
      {ap && (
        <g transform={`translate(${Math.min(Math.max(ap.x, pad.l + 46), W - pad.r - 46)}, ${Math.max(ap.y - 30, 6)})`} pointerEvents="none">
          <rect x={-46} y={0} width={92} height={22} rx={11} fill="#FF6B9E" />
          <text x={0} y={15} textAnchor="middle" fontSize="11" fill="#fff" style={{ fontFamily: 'var(--font-round)' }}>
            {ap.g.toFixed(1)}g · {ap.date.slice(5).replace('-', '/')}
          </text>
        </g>
      )}
    </svg>
  );
}
