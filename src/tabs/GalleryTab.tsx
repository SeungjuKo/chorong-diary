import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BathIcon, FeatherIcon, HeartIcon, AlbumIcon } from '../components/icons';
import { PhotoViewer } from '../components/PhotoViewer';
import { PageTitle, Tape } from '../components/ui';
import { api } from '../lib/api';
import { shiftMonth, shortDate, monthKey } from '../lib/date';
import type { Photo } from '../lib/types';
import { perchRef } from '../state/bus';
import { useDiary } from '../state/diary';

type Filter = 'all' | 'wing' | 'bath' | 'favorite';
const TAPES = ['#FFC9DB', '#C8EED6', '#FFE9A8', '#D9D2FF', '#BFE3FF'];

export function GalleryTab() {
  const { photosByMonth, loadMonth, days, refreshPhotos } = useDiary();
  const now = new Date();
  const [loadedMonths, setLoadedMonths] = useState(0);
  const [emptyStreak, setEmptyStreak] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [favorites, setFavorites] = useState<Photo[] | null>(null);
  const [viewer, setViewer] = useState<number | null>(null);

  // 최근 달부터 거꾸로 3개월씩 불러오기
  const loadMore = useCallback(async () => {
    if (loading) return;
    setLoading(true);
    let streak = emptyStreak;
    const batch = [];
    for (let i = 0; i < 3; i++) {
      const { y, m } = shiftMonth(now.getFullYear(), now.getMonth(), -(loadedMonths + i));
      batch.push(loadMonth(y, m));
    }
    const results = await Promise.all(batch);
    for (const r of results) streak = r.length ? 0 : streak + 1;
    setEmptyStreak(streak);
    setLoadedMonths(n => n + 3);
    setLoading(false);
  }, [loading, loadedMonths, emptyStreak, loadMonth]);

  useEffect(() => {
    if (loadedMonths === 0) loadMore();
  }, [loadedMonths, loadMore]);

  // 필터에 해당하는 날짜가 있는 달은 따로 불러온다
  useEffect(() => {
    if (filter === 'favorite') {
      api.favorites().then(setFavorites).catch(() => setFavorites([]));
      return;
    }
    if (filter === 'wing' || filter === 'bath') {
      const months = new Set(Object.values(days).filter(d => d.care[filter]).map(d => d.date.slice(0, 7)));
      months.forEach(mk => {
        const [y, m] = mk.split('-').map(Number);
        loadMonth(y, m - 1);
      });
    }
  }, [filter, days, loadMonth]);

  const allPhotos = useMemo(
    () =>
      Object.values(photosByMonth)
        .flat()
        .sort((a, b) => (a.date === b.date ? String(b.id).localeCompare(String(a.id)) : b.date.localeCompare(a.date))),
    [photosByMonth],
  );

  const shown = useMemo(() => {
    if (filter === 'favorite') {
      // 즐겨찾기 해제가 바로 반영되도록 캐시된 최신 상태와 합친다
      const latest = new Map(allPhotos.map(p => [String(p.id), p]));
      return (favorites ?? []).map(p => latest.get(String(p.id)) ?? p).filter(p => p.favorite);
    }
    if (filter === 'all') return allPhotos;
    return allPhotos.filter(p => days[p.date]?.care[filter]);
  }, [filter, allPhotos, favorites, days]);

  const exhausted = emptyStreak >= 12;
  const oldest = shiftMonth(now.getFullYear(), now.getMonth(), -(loadedMonths - 1));

  return (
    <div className="space-y-4">
      <PageTitle title="초롱이 사진첩" sub="우리 초롱이 폴라로이드 북" />
      <section ref={perchRef('gallery')} className="card relative !mt-2 p-4">
        <p className="mb-3 flex items-center gap-1.5 text-[13px] text-mute">
          <AlbumIcon size={22} /> 날짜 상관없이 붙인 사진을 모두 모아 봐요
        </p>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <FilterChip on={filter === 'all'} onClick={() => setFilter('all')}>
            전체
          </FilterChip>
          <FilterChip on={filter === 'wing'} onClick={() => setFilter('wing')}>
            <FeatherIcon size={16} /> 윙컷한 날
          </FilterChip>
          <FilterChip on={filter === 'bath'} onClick={() => setFilter('bath')}>
            <BathIcon size={16} /> 목욕한 날
          </FilterChip>
          <FilterChip on={filter === 'favorite'} onClick={() => setFilter('favorite')}>
            <HeartIcon size={16} /> 즐겨찾기 하트
          </FilterChip>
        </div>
      </section>

      {shown.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 border-dashed px-6 py-10 text-center">
          <AlbumIcon size={44} />
          <p className="font-hand text-[21px] text-ink" style={{ fontFamily: 'var(--font-hand)' }}>
            {filter === 'favorite' && favorites === null ? '하트 사진을 찾는 중...' : '아직 여기에 붙인 사진이 없어요'}
          </p>
          <p className="text-[12px] text-mute">달력에서 날짜를 누르고 사진을 붙여 보세요</p>
        </div>
      ) : (
        <div className="columns-2 gap-3 [column-fill:_balance]">
          {shown.map((p, i) => (
            <motion.button
              key={String(p.id)}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 10) * 0.03 }}
              onClick={() => setViewer(i)}
              className="relative mb-3.5 block w-full break-inside-avoid rounded-[6px] bg-white p-2 pb-2.5 text-left shadow-[0_8px_18px_rgba(227,75,129,0.14)] ring-1 ring-[#FFE6EE]"
              style={{ rotate: i % 3 === 0 ? -1.4 : i % 3 === 1 ? 1.2 : 0 }}
            >
              {i % 4 === 0 && <Tape color={TAPES[i % TAPES.length]} rotate={-8} className="-left-3 -top-2 !w-14" />}
              <img
                src={p.url}
                alt={p.memo || '초롱이 사진'}
                loading="lazy"
                onError={() => refreshPhotos(p.date)}
                className={`w-full rounded-[3px] object-cover object-top ${i % 3 === 1 ? 'aspect-[3/4]' : 'aspect-square'}`}
              />
              <div className="mt-1.5 flex items-center justify-between gap-1">
                <span className="truncate font-hand text-[16px] leading-tight text-ink" style={{ fontFamily: 'var(--font-hand)' }}>
                  {p.memo || shortDate(p.date)}
                </span>
                {p.favorite && <HeartIcon size={15} />}
              </div>
              {p.memo && <span className="block text-[10px] text-mute">{shortDate(p.date)}</span>}
            </motion.button>
          ))}
        </div>
      )}

      {filter === 'all' && (
        <div className="flex flex-col items-center gap-1 pb-2">
          {!exhausted ? (
            <button type="button" onClick={loadMore} disabled={loading} className="jelly-soft px-5 py-2.5 text-[14px]">
              {loading ? '불러오는 중...' : '더 예전 사진 보기'}
            </button>
          ) : (
            <p className="text-[12px] text-mute">처음 사진까지 다 봤어요</p>
          )}
          {loadedMonths > 0 && <p className="text-[11px] text-mute">{monthKey(oldest.y, oldest.m).replace('-', '년 ')}월까지 불러왔어요</p>}
        </div>
      )}

      <PhotoViewer photos={shown} index={viewer} onClose={() => setViewer(null)} />
    </div>
  );
}

function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex shrink-0 items-center gap-1 rounded-full border-[1.5px] px-3.5 py-1.5 font-round text-[13px] transition ${
        on ? 'border-pink bg-blush text-pink-deep' : 'border-line bg-white text-mute'
      }`}
    >
      {children}
    </button>
  );
}
