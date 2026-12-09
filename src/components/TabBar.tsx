import { motion } from 'framer-motion';
import type { TabKey } from '../lib/types';
import { AlbumIcon, CalendarIcon, HealthIcon, KeyIcon } from './icons';

const TABS: { key: TabKey; label: string; Icon: typeof CalendarIcon }[] = [
  { key: 'calendar', label: '달력', Icon: CalendarIcon },
  { key: 'gallery', label: '사진첩', Icon: AlbumIcon },
  { key: 'health', label: '건강수첩', Icon: HealthIcon },
  { key: 'settings', label: '잠금·백업', Icon: KeyIcon },
];

export function TabBar({ tab, onChange }: { tab: TabKey; onChange: (t: TabKey) => void }) {
  return (
    <nav className="pb-safe pointer-events-none absolute inset-x-0 bottom-0 z-40 px-4">
      <div className="pointer-events-auto mx-auto flex max-w-[400px] items-center justify-between rounded-[28px] border-[1.5px] border-line bg-white/95 p-1.5 shadow-[0_10px_30px_rgba(255,125,168,0.22)]">
        {TABS.map(({ key, label, Icon }) => {
          const active = key === tab;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              aria-current={active ? 'page' : undefined}
              className="relative flex flex-1 flex-col items-center gap-0.5 rounded-[22px] py-1.5"
            >
              {active && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-[22px] bg-blush" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
              <motion.span className="relative" animate={{ y: active ? -1 : 0, scale: active ? 1.08 : 1 }}>
                <Icon size={26} />
              </motion.span>
              <span className={`relative font-round text-[11px] ${active ? 'text-pink-deep' : 'text-mute'}`}>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
