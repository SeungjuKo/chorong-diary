import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { prettyDate } from '../lib/date';
import type { Photo } from '../lib/types';
import { useDiary } from '../state/diary';
import { ChevronIcon, CloseIcon, HeartIcon, TrashIcon } from './icons';

/** 전체화면 확대 뷰어: 좌우 스와이프, 캡션 수정, 즐겨찾기, 삭제 */
export function PhotoViewer({ photos, index, onClose }: { photos: Photo[]; index: number | null; onClose: () => void }) {
  const { patchPhoto, removePhoto, refreshPhotos } = useDiary();
  const [i, setI] = useState(index ?? 0);
  const [dir, setDir] = useState(0);
  const [memo, setMemo] = useState('');
  const photo = index === null ? undefined : photos[Math.min(i, photos.length - 1)];

  useEffect(() => {
    if (index !== null) setI(index);
  }, [index]);
  useEffect(() => {
    setMemo(photo?.memo ?? '');
  }, [photo?.id, photo?.memo]);
  useEffect(() => {
    if (index !== null && photos.length === 0) onClose();
  }, [photos.length, index, onClose]);

  const go = (d: number) => {
    const n = i + d;
    if (n < 0 || n >= photos.length) return;
    setDir(d);
    setI(n);
  };

  const saveMemo = () => {
    if (photo && memo.trim() !== photo.memo) patchPhoto(photo, 'memo', memo.trim().slice(0, 200));
  };

  return (
    <AnimatePresence>
      {photo && (
        <motion.div role="dialog" aria-label="사진 크게 보기" aria-modal="true" className="fixed inset-0 z-[60] flex justify-center bg-[#3a2630]/90" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="pt-safe pb-safe relative flex w-full max-w-[430px] flex-col">
            <div className="flex items-center justify-between px-4 py-2 text-white">
              <span className="font-round text-[15px]">
                {prettyDate(photo.date)} · {i + 1}/{photos.length}
              </span>
              <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-white/90" aria-label="닫기">
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="relative flex flex-1 items-center justify-center overflow-hidden">
              <AnimatePresence initial={false} custom={dir} mode="popLayout">
                <motion.img
                  key={String(photo.id)}
                  src={photo.url}
                  alt={photo.memo || '초롱이 사진'}
                  onError={() => refreshPhotos(photo.date)}
                  custom={dir}
                  initial={{ x: dir * 300, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: dir * -300, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.5}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -70) go(1);
                    else if (info.offset.x > 70) go(-1);
                  }}
                  className="max-h-full max-w-full select-none rounded-[14px] object-contain"
                  draggable={false}
                />
              </AnimatePresence>
              {i > 0 && (
                <button type="button" onClick={() => go(-1)} className="absolute left-2 grid h-10 w-10 place-items-center rounded-full bg-white/85" aria-label="이전 사진">
                  <ChevronIcon dir="left" size={18} />
                </button>
              )}
              {i < photos.length - 1 && (
                <button type="button" onClick={() => go(1)} className="absolute right-2 grid h-10 w-10 place-items-center rounded-full bg-white/85" aria-label="다음 사진">
                  <ChevronIcon dir="right" size={18} />
                </button>
              )}
            </div>
            <div className="m-3 rounded-[24px] bg-white p-3">
              <input
                value={memo}
                maxLength={200}
                onChange={e => setMemo(e.target.value.replace(/[\r\n]/g, ''))}
                onBlur={saveMemo}
                onKeyDown={e => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
                placeholder="한 줄 캡션 남기기"
                disabled={photo.metadataUnavailable}
                className="w-full rounded-full bg-blush px-4 py-2.5 font-hand text-[20px] outline-none placeholder:text-mute"
                style={{ fontFamily: 'var(--font-hand)' }}
              />
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  className="jelly-soft flex flex-1 items-center justify-center gap-1.5 py-2.5"
                  disabled={photo.metadataUnavailable}
                  onClick={() => patchPhoto(photo, 'favorite', !photo.favorite)}
                >
                  <HeartIcon size={20} filled={photo.favorite} />
                  {photo.favorite ? '즐겨찾기 해제' : '즐겨찾기'}
                </button>
                <button
                  type="button"
                  className="jelly-soft flex items-center gap-1 px-4 py-2.5"
                  onClick={async () => {
                    if (!window.confirm('이 사진을 지울까요? 지우면 되돌릴 수 없어요.')) return;
                    if (await removePhoto(photo)) setI(n => Math.max(0, Math.min(n, photos.length - 2)));
                  }}
                >
                  <TrashIcon size={20} />
                  지우기
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
