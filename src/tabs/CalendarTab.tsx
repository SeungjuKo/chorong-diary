import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CareCapsules } from '../components/Header';
import { ChevronIcon } from '../components/icons';
import { CARE_META, CARE_ORDER } from '../lib/care';
import { monthKey, shiftMonth, todayKey, toKey } from '../lib/date';
import { mascotBus, perchRef, perchRegistry } from '../state/bus';
import { useDiary } from '../state/diary';
import { DailyNote } from './DailyNote';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

export function CalendarTab({ selected, onSelect }: { selected: string | null; onSelect: (d: string | null) => void }) {
  const { days, photosByMonth, loadMonth, refreshPhotos } = useDiary();
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [dir, setDir] = useState(0);
  const today = todayKey();
  const mk = monthKey(cursor.y, cursor.m);

  useEffect(() => {
    loadMonth(cursor.y, cursor.m);
  }, [cursor, loadMonth]);

  // 고른 날짜가 다른 달이면 달력도 그 달로 넘긴다 (촬영일 분류로 이동한 경우 등)
  useEffect(() => {
    if (!selected) return;
    const [y, m] = selected.split('-').map(Number);
    setCursor(c => (c.y === y && c.m === m - 1 ? c : { y, m: m - 1 }));
  }, [selected]);

  // 날짜를 고르면 다꾸 노트가 보이도록 부드럽게 스크롤
  const prevSelected = useRef(selected);
  useEffect(() => {
    if (prevSelected.current === selected) return; // 처음 열 때는 스크롤하지 않음
    prevSelected.current = selected;
    if (!selected) return;
    const t = window.setTimeout(() => perchRegistry.get('daily')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 280);
    return () => window.clearTimeout(t);
  }, [selected]);

  const photosByDate = useMemo(() => {
    const map: Record<string, typeof list> = {};
    const list = photosByMonth[mk] ?? [];
    for (const p of list) (map[p.date] ??= []).push(p);
    return map;
  }, [photosByMonth, mk]);

  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1).getDay();
    const count = new Date(cursor.y, cursor.m + 1, 0).getDate();
    const out: (string | null)[] = Array(first).fill(null);
    for (let d = 1; d <= count; d++) out.push(toKey(new Date(cursor.y, cursor.m, d)));
    while (out.length % 7) out.push(null);
    return out;
  }, [cursor]);

  const move = (delta: number) => {
    setDir(delta);
    setCursor(c => shiftMonth(c.y, c.m, delta));
    mascotBus.emit({ type: 'fly' });
  };
  const goToday = () => {
    setDir(0);
    setCursor({ y: now.getFullYear(), m: now.getMonth() });
    onSelect(today);
  };

  return (
    <div className="space-y-4">
      <CareCapsules />

      <section ref={perchRef('calendar')} className="card relative p-3.5 pt-3">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => move(-1)} className="grid h-9 w-9 place-items-center rounded-full bg-blush" aria-label="이전 달">
              <ChevronIcon dir="left" size={16} />
            </button>
            <h2 className="min-w-[118px] text-center font-round text-[19px] text-ink">
              {cursor.y}년 <span className="text-pink">{cursor.m + 1}월</span>
            </h2>
            <button type="button" onClick={() => move(1)} className="grid h-9 w-9 place-items-center rounded-full bg-blush" aria-label="다음 달">
              <ChevronIcon dir="right" size={16} />
            </button>
          </div>
          <button type="button" onClick={goToday} className="jelly-soft mr-1 px-3.5 py-1.5 text-[13px]">
            오늘
          </button>
        </div>

        <div className="mb-1.5 grid grid-cols-7 gap-1.5 text-center font-round text-[12px]">
          {WEEK.map((w, i) => (
            <span key={w} className={i === 0 ? 'text-pink' : i === 6 ? 'text-[#7DB9F0]' : 'text-mute'}>
              {w}
            </span>
          ))}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mk}
            className="grid grid-cols-7 gap-1.5"
            initial={{ opacity: 0, x: dir * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -40 }}
            transition={{ duration: 0.22 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.25}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60) move(1);
              else if (info.offset.x > 60) move(-1);
            }}
          >
            {cells.map((date, idx) => {
              if (!date) return <span key={`e${idx}`} />;
              const photos = photosByDate[date] ?? [];
              const rec = days[date];
              const careKeys = rec ? CARE_ORDER.filter(k => rec.care[k]) : [];
              const isToday = date === today;
              const isSel = date === selected;
              const dow = idx % 7;
              return (
                <motion.button
                  key={date}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => onSelect(isSel ? null : date)}
                  aria-label={`${date}${photos.length ? ` 사진 ${photos.length}장` : ''}`}
                  aria-pressed={isSel}
                  className={`relative flex aspect-[0.78] flex-col items-center overflow-visible rounded-2xl border-[1.5px] p-[3px] ${
                    isSel ? 'lace border-pink bg-blush' : isToday ? 'lace border-line bg-blush/70' : 'border-[#FFE6EE] bg-[#FFFBFC]'
                  }`}
                >
                  <span
                    className={`font-round text-[12px] leading-[16px] ${isSel || isToday ? 'text-pink-deep' : dow === 0 ? 'text-pink' : dow === 6 ? 'text-[#6FA8DF]' : 'text-ink'}`}
                  >
                    {Number(date.slice(8))}
                  </span>
                  {photos.length > 0 ? (
                    <span className="relative mt-0.5 block w-full flex-1 rounded-[10px] bg-white p-[2px] shadow-[0_2px_5px_rgba(255,125,168,0.25)]">
                      <img src={photos[0].url} alt="" loading="lazy" onError={() => refreshPhotos(date)} className="h-full w-full rounded-[8px] object-cover object-top" />
                    </span>
                  ) : (
                    <span className="flex-1" />
                  )}
                  {photos.length > 1 && (
                    <span className="absolute -right-1.5 -top-1.5 z-10">
                      <RibbonBadge n={photos.length - 1} />
                    </span>
                  )}
                  {careKeys.length > 0 && (
                    <span className="mt-[2px] flex h-[7px] items-center justify-center gap-[2px]">
                      {careKeys.slice(0, 4).map(k => (
                        <span key={k} className="h-[6px] w-[6px] rounded-full ring-1 ring-white" style={{ background: CARE_META[k].dot }} />
                      ))}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </section>

      <AnimatePresence mode="wait">
        {selected && (
          <motion.div key={selected} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.25 }}>
            <DailyNote date={selected} onJump={onSelect} />
          </motion.div>
        )}
      </AnimatePresence>
      {!selected && <p className="pb-2 text-center text-[13px] text-mute">날짜를 콕 누르면 그날의 다꾸 노트가 열려요</p>}
    </div>
  );
}

function RibbonBadge({ n }: { n: number }) {
  return (
    <svg width="26" height="20" viewBox="0 0 26 20" aria-hidden="true">
      <path d="M4 4l-3 7 4-1 1 4 3-6Z" fill="#E34B81" />
      <path d="M22 4l3 7-4-1-1 4-3-6Z" fill="#E34B81" />
      <rect x="3" y="1" width="20" height="13" rx="6.5" fill="#FF6B9E" stroke="#fff" strokeWidth="1.5" />
      <text x="13" y="11" textAnchor="middle" fontSize="9" fill="#fff" style={{ fontFamily: 'var(--font-round)' }}>
        +{n}
      </text>
    </svg>
  );
}
