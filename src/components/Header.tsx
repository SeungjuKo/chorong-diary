import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useDiary } from '../state/diary';
import { BirdIcon, FeatherIcon, HeartLockIcon, ScaleIcon, VetIcon } from './icons';

export function Header() {
  const { lock, syncing } = useDiary();
  return (
    <header className="pt-safe sticky top-0 z-40 bg-cream/90 px-5 pb-2 backdrop-blur-[2px]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BirdIcon size={30} />
          <h1 className="font-round text-[21px] tracking-tight text-ink">
            초롱이의 <span className="text-pink">다이어리</span>
          </h1>
          {syncing && <span className="ml-1 h-2 w-2 animate-pulse rounded-full bg-pink/60" aria-label="동기화 중" />}
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.88, rotate: -8 }}
          onClick={lock}
          aria-label="다이어리 잠그기"
          className="grid h-11 w-11 place-items-center rounded-full border-[1.5px] border-line bg-white shadow-soft"
        >
          <HeartLockIcon size={26} />
        </motion.button>
      </div>
    </header>
  );
}

export function CareCapsules() {
  const { summary, settings } = useDiary();
  const wingText = summary.wingDays === undefined ? '윙컷 기록 없음' : `윙컷 D+${summary.wingDays}`;
  const vetText =
    summary.vetDays !== undefined
      ? summary.vetDays === 0
        ? '병원 오늘!'
        : `병원 D-${summary.vetDays}`
      : summary.lastVet
        ? `병원 ${summary.lastVet.slice(5).replace('-', '/')} 진료`
        : '병원 기록 없음';
  const weightText = summary.lastWeight ? `${summary.lastWeight.grams.toFixed(1)}g` : '몸무게 --.-g';
  return (
    <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 pt-1">
      <Capsule alert={summary.wingDue} bg="#FFEBF2" title={summary.wingDue ? `윙컷 주기(${settings.wingCycleDays}일)가 지났어요` : undefined}>
        <FeatherIcon size={18} />
        {wingText}
      </Capsule>
      <Capsule bg="#E4F7ED" color="#2F7D50" alert={summary.vetDays !== undefined && summary.vetDays <= 3}>
        <VetIcon size={18} />
        {vetText}
      </Capsule>
      <Capsule bg="#FFF3C9" alert={summary.weighDue && !!summary.lastWeight}>
        <ScaleIcon size={18} />
        {weightText}
      </Capsule>
    </div>
  );
}

function Capsule({ children, bg, color = '#432C35', alert, title }: { children: ReactNode; bg: string; color?: string; alert?: boolean; title?: string }) {
  return (
    <span
      title={title}
      className={`flex shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-white px-3 py-1.5 font-round text-[13px] shadow-[0_3px_10px_rgba(255,125,168,0.14)] ${alert ? 'twinkle !border-pink' : ''}`}
      style={{ background: bg, color }}
    >
      {children}
    </span>
  );
}
