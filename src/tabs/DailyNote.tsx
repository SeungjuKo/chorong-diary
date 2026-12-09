import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { CARE_ICONS, CameraIcon, HeartIcon, MoodStamp, PencilIcon, PlusIcon } from '../components/icons';
import { PhotoViewer } from '../components/PhotoViewer';
import { BottomSheet, SectionTitle, Tape } from '../components/ui';
import { CARE_META, CARE_ORDER, MOODS, TREATS, emptyDay } from '../lib/care';
import { prettyDate } from '../lib/date';
import { kvDel, kvGet, kvSet } from '../lib/db';
import type { CareItem, CareKey, DayRecord, Mood } from '../lib/types';
import { perchRef } from '../state/bus';
import { useDiary } from '../state/diary';

const TAPES = ['#FFC9DB', '#C8EED6', '#FFE9A8', '#D9D2FF', '#BFE3FF'];

export function DailyNote({ date, onJump }: { date: string; onJump: (date: string) => void }) {
  const { days, photosOn, upload, uploading, updateDay, loadMonth, refreshPhotos } = useDiary();
  const record = days[date] ?? emptyDay(date);
  const photos = photosOn(date);
  const lastYear = oneYearAgo(date);
  const memories = lastYear ? photosOn(lastYear) : [];
  const [memoryViewer, setMemoryViewer] = useState<number | null>(null);
  useEffect(() => {
    if (!lastYear) return;
    const [y, m] = lastYear.split('-').map(Number);
    loadMonth(y, m - 1);
  }, [lastYear, loadMonth]);
  const [viewer, setViewer] = useState<number | null>(null);
  const [sheet, setSheet] = useState<CareKey | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    sliderRef.current?.scrollTo({ left: 0 });
  }, [date, photos.length]);

  const pick = () => fileRef.current?.click();

  return (
    <section ref={perchRef('daily')} className="card relative scroll-mt-28 overflow-visible p-4">
      <Tape color="#FFC9DB" rotate={-6} className="-top-3 left-6" />
      <div className="mb-3 flex items-end justify-between">
        <div>
          <p className="font-round text-[18px] text-ink">{prettyDate(date)}</p>
          <p className="text-[12px] text-mute">오늘의 초롱이 다꾸 노트</p>
        </div>
        <button type="button" onClick={pick} disabled={!!uploading} className="jelly flex items-center gap-1 px-3.5 py-2 text-[13px]">
          <CameraIcon size={18} />
          {uploading ? `올리는 중 ${uploading}` : '사진 붙이기'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={e => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = '';
            if (!files.length) return;
            upload(date, files.slice(0, 20)).then(dates => {
              // 고른 날짜에 한 장도 안 붙었으면(모두 다른 촬영일) 그 날짜로 이동
              if (dates && !dates.includes(date)) onJump(dates[dates.length - 1]);
            });
          }}
        />
      </div>

      {/* 폴라로이드 슬라이더 */}
      <div ref={sliderRef} className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-4 pt-3">
        {photos.map((p, i) => (
          <motion.button
            type="button"
            key={String(p.id)}
            onClick={() => setViewer(i)}
            whileTap={{ scale: 0.97 }}
            className="relative w-[72%] shrink-0 snap-center rounded-[6px] bg-white p-2.5 pb-3 text-left shadow-[0_10px_22px_rgba(227,75,129,0.16)] ring-1 ring-[#FFE6EE]"
            style={{ rotate: i % 2 ? 1.6 : -1.6 }}
          >
            <Tape color={TAPES[i % TAPES.length]} rotate={i % 2 ? 5 : -5} className="-top-3 left-1/2 -ml-10" />
            <img
              src={p.url}
              alt={p.memo || '초롱이 사진'}
              loading="lazy"
              onError={() => refreshPhotos(p.date)}
              className="aspect-square w-full rounded-[3px] object-cover object-top"
            />
            <div className="mt-2 flex items-center justify-between gap-1">
              <span className="truncate font-hand text-[19px] leading-tight text-ink" style={{ fontFamily: 'var(--font-hand)' }}>
                {p.memo || '오늘의 초롱이'}
              </span>
              {p.favorite && <HeartIcon size={18} />}
            </div>
          </motion.button>
        ))}
        <button
          type="button"
          onClick={pick}
          className={`relative flex shrink-0 snap-center flex-col items-center justify-center gap-2 rounded-[8px] border-2 border-dashed border-[#FFC0D5] bg-white/70 text-mute ${photos.length ? 'w-[46%]' : 'aspect-[0.86] w-[72%]'}`}
        >
          <span className="grid h-12 w-12 place-items-center rounded-full bg-blush text-pink">
            <PlusIcon size={22} />
          </span>
          <span className="font-hand text-[19px]" style={{ fontFamily: 'var(--font-hand)' }}>
            + 초롱이 사진 붙이기
          </span>
        </button>
      </div>

      {memories.length > 0 && (
        <button
          type="button"
          onClick={() => setMemoryViewer(0)}
          className="mb-1 flex w-full items-center gap-3 rounded-[20px] border-[1.5px] border-dashed border-[#FFC0D5] bg-[#FFFBFC] p-2.5 text-left"
        >
          <span className="relative h-16 w-16 shrink-0 rotate-[-4deg] rounded-[4px] bg-white p-1 shadow-[0_4px_10px_rgba(227,75,129,0.18)]">
            <img src={memories[0].url} alt="" onError={() => refreshPhotos(memories[0].date)} className="h-full w-full rounded-[2px] object-cover object-top" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-round text-[14px] text-pink-deep">1년 전 오늘의 초롱이</span>
            <span className="block truncate font-hand text-[17px] text-mute" style={{ fontFamily: 'var(--font-hand)' }}>
              {memories[0].memo || `${lastYear!.slice(0, 4)}년의 초롱이 사진 ${memories.length}장`}
            </span>
          </span>
          <HeartIcon size={20} />
        </button>
      )}

      <div className="dash-divider my-3" />

      {/* 케어 스티커 */}
      <SectionTitle right={<span className="text-[12px] text-mute">콕 눌러서 기록</span>}>케어 스티커</SectionTitle>
      <div className="grid grid-cols-4 gap-2">
        {CARE_ORDER.map(k => {
          const done = !!record.care[k];
          const Icon = CARE_ICONS[k];
          return (
            <motion.button
              key={k}
              type="button"
              whileTap={{ scale: 0.9, rotate: -4 }}
              onClick={() => setSheet(k)}
              className={`relative flex flex-col items-center gap-1 rounded-[18px] border-[1.5px] px-1 py-2 ${done ? 'border-pink' : 'border-[#FFE6EE] bg-[#FFFBFC]'}`}
              style={done ? { background: CARE_META[k].bg } : undefined}
              aria-pressed={done}
            >
              <span className={done ? '' : 'opacity-60 grayscale-[35%]'}>{Icon({ size: 30 })}</span>
              <span className="font-round text-[11px] text-ink">{CARE_META[k].short}</span>
              {done && <CareBadge k={k} item={record.care[k]!} />}
            </motion.button>
          );
        })}
      </div>

      <div className="dash-divider my-4" />

      <DiaryNote date={date} record={record} />

      <CareSheet date={date} record={record} k={sheet} onClose={() => setSheet(null)} updateDay={updateDay} />
      <PhotoViewer photos={photos} index={viewer} onClose={() => setViewer(null)} />
      <PhotoViewer photos={memories} index={memoryViewer} onClose={() => setMemoryViewer(null)} />
    </section>
  );
}

function CareBadge({ k, item }: { k: CareKey; item: CareItem }) {
  let text = '';
  if (k === 'weight' && item.grams) text = `${item.grams.toFixed(1)}g`;
  if (k === 'poop') text = item.status === 'warn' ? '주의' : '정상';
  if (!text)
    return (
      <span className="absolute -right-1 -top-1">
        <HeartIcon size={16} color="#FF6B9E" />
      </span>
    );
  return (
    <span className={`absolute -right-1.5 -top-2 rounded-full border border-white px-1.5 py-[1px] font-round text-[10px] text-white ${k === 'poop' && item.status === 'warn' ? 'bg-[#F0A04B]' : 'bg-pink'}`}>
      {text}
    </span>
  );
}

/* ---------- 관찰 일기장 (자동 저장) ---------- */

type DraftStatus = 'saved' | 'dirty' | 'saving' | 'error';
const draftKey = (date: string) => `diary-draft:${date}`;

function DiaryNote({ date, record }: { date: string; record: DayRecord }) {
  const { updateDay } = useDiary();
  const [text, setText] = useState(record.diary);
  const [mood, setMood] = useState<Mood>(record.mood);
  const [status, setStatus] = useState<DraftStatus>('saved');
  const saved = useRef({ diary: record.diary, mood: record.mood });
  const latest = useRef({ text, mood });
  latest.current = { text, mood };
  const timer = useRef(0);

  // 서버 기록이 바뀌었고 고칠 중인 글이 없으면 따라간다
  useEffect(() => {
    if (status !== 'saved') return;
    saved.current = { diary: record.diary, mood: record.mood };
    setText(record.diary);
    setMood(record.mood);
  }, [record.diary, record.mood]);

  // 저장 못 한 임시 글이 기기에 남아 있으면 되살린다
  useEffect(() => {
    kvGet<{ diary: string; mood: Mood }>(draftKey(date)).then(d => {
      if (d && (d.diary !== saved.current.diary || d.mood !== saved.current.mood)) {
        setText(d.diary);
        setMood(d.mood);
        setStatus('dirty');
      }
    });
  }, [date]);

  const flush = useRef(async () => {});
  flush.current = async () => {
    window.clearTimeout(timer.current);
    const { text: diary, mood: m } = latest.current;
    if (diary === saved.current.diary && m === saved.current.mood) {
      setStatus('saved');
      kvDel(draftKey(date));
      return;
    }
    setStatus('saving');
    const ok = await updateDay(date, cur => ({ ...cur, diary, mood: m }), { quiet: true });
    if (ok) {
      saved.current = { diary, mood: m };
      const same = latest.current.text === diary && latest.current.mood === m;
      if (same) kvDel(draftKey(date));
      setStatus(same ? 'saved' : 'dirty');
    } else setStatus('error');
  };

  // 입력이 멈추고 1.2초 뒤 자동 저장 + 기기에 임시 보관
  useEffect(() => {
    if (text === saved.current.diary && mood === saved.current.mood) return;
    setStatus(s => (s === 'saving' ? s : 'dirty'));
    kvSet(draftKey(date), { diary: text, mood });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => flush.current(), 1200);
  }, [text, mood, date]);

  // 다른 날짜·탭으로 가거나 앱을 내릴 때 바로 저장
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flush.current();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      const { text: t, mood: m } = latest.current;
      if (t !== saved.current.diary || m !== saved.current.mood) flush.current();
    };
  }, []);

  const label = { saved: '자동 저장됨', dirty: '쓰는 중...', saving: '저장 중...', error: '저장 실패 · 다시 시도' }[status];

  return (
    <div>
      <SectionTitle right={<PencilIcon size={22} />}>관찰 일기장</SectionTitle>
      <p className="mb-1.5 px-1 text-[12px] text-mute">오늘 초롱이 기분 스탬프</p>
      <div className="mb-3 flex justify-between">
        {MOODS.map(m => {
          const on = mood === m.key;
          return (
            <motion.button
              key={m.key}
              type="button"
              whileTap={{ scale: 0.85 }}
              animate={{ rotate: on ? -8 : 0, scale: on ? 1.08 : 1 }}
              onClick={() => setMood(on ? '' : m.key)}
              className={`flex flex-col items-center gap-0.5 rounded-[16px] px-1 py-1 ${on ? 'bg-blush' : ''}`}
              aria-pressed={on}
            >
              <span className={on ? '' : 'opacity-55'}>
                <MoodStamp mood={m.key} size={42} />
              </span>
              <span className={`font-round text-[11px] ${on ? 'text-pink-deep' : 'text-mute'}`}>{m.label}</span>
            </motion.button>
          );
        })}
      </div>
      <div className="rounded-[18px] border-[1.5px] border-line bg-[#FFFDFE] px-3 pb-1 pt-0.5">
        <textarea
          value={text}
          onChange={e => setText(e.target.value.slice(0, 3000))}
          onBlur={() => flush.current()}
          rows={5}
          placeholder="오늘 초롱이는 어땠나요? 손글씨처럼 끄적끄적..."
          spellCheck={false}
          className="lined block w-full resize-none bg-transparent font-hand text-[20px] text-ink outline-none placeholder:text-[#C9A9B5]"
          style={{ fontFamily: 'var(--font-hand)', fontSize: 20 }}
        />
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 px-1">
        {status === 'error' ? (
          <button type="button" onClick={() => flush.current()} className="jelly px-4 py-2 text-[13px]">
            {label}
          </button>
        ) : (
          <span className={`flex items-center gap-1 font-round text-[12px] ${status === 'saved' ? 'text-mute' : 'text-pink'}`}>
            {status === 'saved' && <HeartIcon size={14} />}
            {label}
          </span>
        )}
      </div>
    </div>
  );
}

/* ---------- 케어 기록 바텀시트 ---------- */

function CareSheet({
  date,
  record,
  k,
  onClose,
  updateDay,
}: {
  date: string;
  record: DayRecord;
  k: CareKey | null;
  onClose: () => void;
  updateDay: ReturnType<typeof useDiary>['updateDay'];
}) {
  const [item, setItem] = useState<CareItem>({ note: '' });
  const [saving, setSaving] = useState(false);
  const existing = k ? record.care[k] : undefined;

  useEffect(() => {
    if (!k) return;
    setItem(
      existing ?? {
        note: '',
        ...(k === 'poop' ? { status: 'ok' as const } : {}),
        ...(k === 'molt' ? { level: 1 as const } : {}),
        ...(k === 'treat' ? { items: [] } : {}),
      },
    );
  }, [k, existing]);

  if (!k)
    return <BottomSheet open={false} onClose={onClose} title="">{null}</BottomSheet>;

  const set = (patch: Partial<CareItem>) => setItem(it => ({ ...it, ...patch }));
  const weightInvalid = k === 'weight' && !(item.grams && item.grams > 0);

  const commit = async (remove = false) => {
    setSaving(true);
    const ok = await updateDay(date, cur => {
      const care = { ...cur.care };
      if (remove) delete care[k];
      else care[k] = item;
      return { ...cur, care };
    });
    setSaving(false);
    if (ok) onClose();
  };

  const Icon = CARE_ICONS[k];
  return (
    <BottomSheet open={!!k} onClose={onClose} title={CARE_META[k].label}>
      <div className="mb-4 flex items-center gap-3 rounded-[20px] p-3" style={{ background: CARE_META[k].bg }}>
        {Icon({ size: 40 })}
        <p className="text-[14px] text-ink">{prettyDate(date)} 기록</p>
      </div>

      {k === 'weight' && (
        <Field label="몸무게 (0.1g 단위)">
          <div className="flex items-center gap-2">
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0"
              value={item.grams ?? ''}
              onChange={e => set({ grams: e.target.value === '' ? undefined : Math.round(Number(e.target.value) * 10) / 10 })}
              placeholder="예: 68.4"
              className="input flex-1"
            />
            <span className="font-round text-[18px] text-mute">g</span>
          </div>
        </Field>
      )}

      {k === 'vet' && (
        <>
          <Field label="병원 이름">
            <input value={item.hospital ?? ''} onChange={e => set({ hospital: e.target.value.slice(0, 60) })} placeholder="예: 초록 동물병원" className="input w-full" />
          </Field>
          <Field label="진료비 (원)">
            <input type="number" inputMode="numeric" value={item.cost ?? ''} onChange={e => set({ cost: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder="예: 35000" className="input w-full" />
          </Field>
          <Field label="다음 예약일">
            <input type="date" value={item.nextVisit ?? ''} onChange={e => set({ nextVisit: e.target.value || undefined })} className="input w-full" />
          </Field>
        </>
      )}

      {k === 'molt' && (
        <Field label="깃털 빠짐 정도">
          <div className="flex gap-2">
            {([1, 2, 3] as const).map(l => (
              <Chip key={l} on={item.level === l} onClick={() => set({ level: l })}>
                {['조금', '보통', '많이'][l - 1]}
              </Chip>
            ))}
          </div>
        </Field>
      )}

      {k === 'poop' && (
        <Field label="응가·컨디션">
          <div className="flex gap-2">
            <Chip on={item.status === 'ok'} onClick={() => set({ status: 'ok' })}>
              정상
            </Chip>
            <Chip on={item.status === 'warn'} onClick={() => set({ status: 'warn' })} warn>
              주의
            </Chip>
          </div>
        </Field>
      )}

      {k === 'treat' && (
        <Field label="오늘 준 특식">
          <div className="flex flex-wrap gap-2">
            {TREATS.map(t => {
              const on = item.items?.includes(t) ?? false;
              return (
                <Chip key={t} on={on} onClick={() => set({ items: on ? item.items!.filter(x => x !== t) : [...(item.items ?? []), t] })}>
                  {t}
                </Chip>
              );
            })}
          </div>
        </Field>
      )}

      <Field label={k === 'vet' ? '진료 메모' : '메모'}>
        <textarea
          value={item.note}
          onChange={e => set({ note: e.target.value.slice(0, 300) })}
          rows={3}
          placeholder={k === 'vet' ? '진료 내용, 처방 약 등' : '짧게 남겨도 좋아요'}
          className="input w-full resize-none"
        />
      </Field>

      <div className="mb-3 mt-5 flex gap-2">
        {existing && (
          <button type="button" disabled={saving} onClick={() => commit(true)} className="jelly-soft px-5 py-3">
            기록 지우기
          </button>
        )}
        <button type="button" disabled={saving || weightInvalid} onClick={() => commit(false)} className="jelly flex-1 py-3 text-[16px]">
          {saving ? '붙이는 중...' : existing ? '수정하기' : '스티커 붙이기'}
        </button>
      </div>
    </BottomSheet>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="mb-3.5 block">
      <span className="mb-1.5 block px-1 font-round text-[13px] text-mute">{label}</span>
      {children}
    </label>
  );
}

function Chip({ on, onClick, children, warn }: { on: boolean; onClick: () => void; children: ReactNode; warn?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border-[1.5px] px-4 py-2 font-round text-[14px] transition ${
        on ? (warn ? 'border-[#F0A04B] bg-[#FFF0DC] text-[#B5651D]' : 'border-pink bg-blush text-pink-deep') : 'border-line bg-white text-mute'
      }`}
    >
      {children}
    </button>
  );
}

/** 1년 전 같은 날 (2월 29일처럼 없는 날은 null) */
function oneYearAgo(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(y - 1, m - 1, d);
  if (t.getMonth() !== m - 1) return null;
  return `${y - 1}-${date.slice(5)}`;
}
