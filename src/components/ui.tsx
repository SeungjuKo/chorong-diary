import { AnimatePresence, motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { CloseIcon } from './icons';

export function BottomSheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" aria-label="닫기" className="absolute inset-0 bg-[#432C35]/25" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-label={title}
            className="relative z-10 flex max-h-[88dvh] w-full max-w-[430px] flex-col rounded-t-[32px] border-[1.5px] border-b-0 border-line bg-cream"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 34 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 600) onClose();
            }}
          >
            <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-line" />
            <div className="flex items-center justify-between px-5 pb-2 pt-3">
              <h2 className="font-round text-[18px] text-ink">{title}</h2>
              <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-blush" aria-label="닫기">
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="no-scrollbar overflow-y-auto px-5 pb-safe" onPointerDownCapture={e => e.stopPropagation()}>
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Toast({ message }: { message: string }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[70] flex justify-center px-6">
      <AnimatePresence>
        {message && (
          <motion.div
            key={message}
            initial={{ opacity: 0, y: 16, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            className="rounded-full border-[1.5px] border-line bg-white px-4 py-2.5 text-[14px] text-ink shadow-soft"
          >
            {message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between px-1">
      <h3 className="font-round text-[16px] text-ink">{children}</h3>
      {right}
    </div>
  );
}

export function Tape({ color = '#FFC9DB', rotate = -4, className = '' }: { color?: string; rotate?: number; className?: string }) {
  return (
    <span
      className={`washi pointer-events-none absolute h-6 w-20 rounded-[3px] opacity-90 ${className}`}
      style={{ backgroundColor: color, transform: `rotate(${rotate}deg)` }}
    />
  );
}

/** 탭 상단 손글씨 제목. 오른쪽 빈자리는 초롱이가 앉는 횃대 공간 */
export function PageTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex h-[76px] flex-col justify-end pb-1 pl-1 pr-24">
      <h2 className="font-round text-[22px] leading-tight text-ink">{title}</h2>
      <p className="font-hand text-[18px] leading-tight text-mute" style={{ fontFamily: 'var(--font-hand)' }}>
        {sub}
      </p>
    </div>
  );
}
