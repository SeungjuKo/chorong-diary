import { restoreCloset } from '../arcade/closet';
import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { ChorongIdleSvg } from '../components/ChorongSvg';
import { BirdIcon, DownloadIcon, HeartLockIcon, UploadIcon } from '../components/icons';
import { PageTitle, SectionTitle } from '../components/ui';
import { MASCOT_EVENT } from '../components/useMascotSprites';
import { useMascot3D } from '../state/mascotMode';
import { exportBackup, importPhotos, mergeDay, readBackup } from '../lib/backup';
import { db, kvGet, kvSet } from '../lib/db';
import { perchRef } from '../state/bus';
import { useDiary } from '../state/diary';
import type { Pets } from '../state/pets';

const petNames = [['bird', '초롱이'], ['big', '큰 후추'], ['small', '작은 후추']] as const;

export function SettingsTab({ pets, onVisibility, onRestore }: {
  onRestore: () => void;
  pets: Pets;
  onVisibility: (pet: keyof Pets, value: boolean) => void;
}) {
  const [mascot3d, setMascot3d] = useMascot3D();
  const { lock, settings, days, updateDay, showToast, refresh } = useDiary();
  const [lockOnOpen, setLockOnOpen] = useState(true);
  const [step, setStep] = useState('');
  const [hasCustom, setHasCustom] = useState({ idle: false, fly: false });
  const importRef = useRef<HTMLInputElement>(null);
  const idleRef = useRef<HTMLInputElement>(null);
  const flyRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    kvGet<boolean>('lock-on-open').then(v => setLockOnOpen(v ?? true));
    refreshCustom();
  }, []);

  const refreshCustom = async () => {
    try {
      const [i, f] = await Promise.all([db.assets.get('mascot-idle'), db.assets.get('mascot-fly')]);
      setHasCustom({ idle: !!i, fly: !!f });
    } catch {
      /* 무시 */
    }
  };

  const setMascot = async (key: 'mascot-idle' | 'mascot-fly', file?: File) => {
    try {
      if (file) {
        if (!file.type.startsWith('image/')) throw new Error('이미지 파일을 골라 주세요.');
        if (file.size > 8 * 1024 * 1024) throw new Error('8MB 이하 이미지를 골라 주세요.');
        await db.assets.put({ key, blob: file });
      } else {
        await db.assets.delete(key);
      }
      await refreshCustom();
      window.dispatchEvent(new Event(MASCOT_EVENT));
      showToast(file ? '초롱이 이미지를 바꿨어요' : '기본 초롱이로 돌아왔어요');
    } catch (e) {
      showToast(e instanceof Error ? e.message : '이미지를 저장하지 못했어요.');
    }
  };

  const doExport = async () => {
    if (step) return;
    try {
      const r = await exportBackup(Object.values(days), settings, setStep);
      showToast(`기록 ${r.days}일 · 사진 ${r.photos}장을 내보냈어요`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '백업 파일을 만들지 못했어요.');
    } finally {
      setStep('');
    }
  };

  const doImport = async (file: File) => {
    if (step) return;
    try {
      const data = await readBackup(file);
      setStep('기록 합치는 중');
      let merged = 0;
      for (const d of data.days) {
        if (!mergeDay(days[d.date], d)) continue; // 바뀌는 게 없으면 건너뜀
        if (await updateDay(d.date, cur => mergeDay(cur, d) ?? cur, { quiet: true })) merged++;
      }
      if (data.photos.length && window.confirm(`백업에 사진 ${data.photos.length}장이 있어요. 클라우드에 다시 올릴까요?\n(이미 올라가 있는 사진은 중복될 수 있어요)`)) {
        await importPhotos(data.photos, setStep);
      }
      const restored=await restoreCloset(data.closet);
      if(restored)onRestore();
      await refresh();
      showToast(`기록 ${merged}일을 합쳤어요${restored?' · 옷장 복원 완료':''}`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '백업을 불러오지 못했어요.');
    } finally {
      setStep('');
    }
  };

  return (
    <div className="settings-tab space-y-4">
      <PageTitle title="설정" sub="우리만의 비밀 다이어리" />
      <section ref={perchRef('settings')} className="card relative p-4" aria-label="초롱이와 두 후추">
        <SectionTitle>
          <span className="flex items-center gap-1.5">
            <BirdIcon size={24} /> 초롱이와 두 후추
          </span>
        </SectionTitle>
        <p className="mb-3 px-1 text-[13px] leading-relaxed text-mute">
          달력과 놀이터에 나올 친구를 골라 주세요. 이 기기에만 저장돼요.
        </p>
        <div className="space-y-2">
          {petNames.map(([key, name]) => (
            <div key={key} role="group" aria-label={name} className="grid grid-cols-3 items-center gap-2">
              <div className="pl-1">
                <span className="font-round text-[14px] text-ink">{name}</span>
                <span role="status" aria-label={name} className="block text-[12px] text-mute">
                  {pets[key] ? '나와 있어요' : '쉬고 있어요'}
                </span>
              </div>
              {[true, false].map(value => {
                const label = value ? '소환!' : '들어가!';
                const disabled = pets[key] === value;
                return (
                  <button key={label} type="button" aria-label={`${name} ${label}`}
                    disabled={disabled} onClick={() => onVisibility(key, value)}
                    className={`${disabled ? 'jelly-soft' : 'jelly'} min-h-11 text-[15px] disabled:opacity-60`}>
                    {label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </section>
      <section className="card relative p-4">
        <SectionTitle>
          <span className="flex items-center gap-1.5">
            <HeartLockIcon size={24} /> 다이어리 비밀 잠금
          </span>
        </SectionTitle>
        <p className="mb-3 px-1 text-[13px] leading-relaxed text-mute">
          비밀번호는 클라우드에 안전하게 저장돼요. 다른 폰에서도 같은 비밀번호로 열 수 있어요.
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={lockOnOpen}
          onClick={() => {
            setLockOnOpen(!lockOnOpen);
            kvSet('lock-on-open', !lockOnOpen);
          }}
          className="mb-3 flex w-full items-center justify-between rounded-[18px] bg-blush px-4 py-3"
        >
          <span className="font-round text-[14px] text-ink">앱을 열 때마다 잠그기</span>
          <span className={`relative h-7 w-12 rounded-full transition-colors ${lockOnOpen ? 'bg-pink' : 'bg-line'}`}>
            <motion.span
              className="absolute top-1 h-5 w-5 rounded-full bg-white shadow"
              animate={{ left: lockOnOpen ? 24 : 4 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            />
          </span>
        </button>
        <button type="button" onClick={lock} className="jelly w-full py-3 text-[15px]">
          지금 바로 잠그기
        </button>
      </section>

      <section className="card p-4">
        <SectionTitle>
          <span className="flex items-center gap-1.5">
            <DownloadIcon size={24} /> 데이터 백업 · 복원
          </span>
        </SectionTitle>
        <p className="mb-3 px-1 text-[13px] leading-relaxed text-mute">
          모든 기록과 사진을 파일 하나로 내려받아 둘 수 있어요. 폰을 바꾸기 전에 한 번 챙겨 두면 든든해요.
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={doExport} disabled={!!step} className="jelly flex items-center justify-center gap-1.5 py-3 text-[14px]">
            <DownloadIcon size={20} /> 내보내기
          </button>
          <button type="button" onClick={() => importRef.current?.click()} disabled={!!step} className="jelly-soft flex items-center justify-center gap-1.5 py-3 text-[14px]">
            <UploadIcon size={20} /> 불러오기
          </button>
        </div>
        {step && <p className="mt-3 rounded-full bg-blush px-4 py-2 text-center text-[13px] text-pink-deep">{step}</p>}
        <input
          ref={importRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={e => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) doImport(f);
          }}
        />
      </section>

      <section className="card p-4">
        <SectionTitle>
          <span className="flex items-center gap-1.5">
            <BirdIcon size={24} /> 초롱이 마스코트 바꾸기
          </span>
        </SectionTitle>
        <button
          type="button"
          role="switch"
          aria-checked={mascot3d !== false}
          onClick={() => setMascot3d(mascot3d === false)}
          className="mb-3 flex w-full items-center justify-between rounded-[18px] bg-blush px-4 py-3"
        >
          <span className="text-left">
            <span className="block font-round text-[14px] text-ink">3D 초롱이</span>
            <span className="block text-[12px] text-mute">끄면 그림 초롱이(PNG)로 바뀌어요</span>
          </span>
          <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${mascot3d !== false ? 'bg-pink' : 'bg-line'}`}>
            <motion.span
              className="absolute top-1 h-5 w-5 rounded-full bg-white shadow"
              animate={{ left: mascot3d !== false ? 24 : 4 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            />
          </span>
        </button>
        <p className="mb-3 px-1 text-[13px] leading-relaxed text-mute">
          그림 초롱이는 배경을 지운 투명 PNG로 바꿀 수 있어요. (이 기기에만 저장돼요)
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              ['mascot-idle', '앉은 모습', idleRef, hasCustom.idle],
              ['mascot-fly', '나는 모습', flyRef, hasCustom.fly],
            ] as const
          ).map(([key, label, ref, has]) => (
            <div key={key} className="flex flex-col items-center gap-2 rounded-[18px] bg-[#FFFBFC] p-3 ring-1 ring-line">
              <div className="grid h-16 place-items-center">
                <ChorongIdleSvg size={48} />
              </div>
              <span className="font-round text-[13px] text-ink">
                {label} {has && <span className="text-pink">· 교체됨</span>}
              </span>
              <button type="button" onClick={() => ref.current?.click()} className="jelly-soft w-full py-2 text-[13px]">
                PNG 고르기
              </button>
              {has && (
                <button type="button" onClick={() => setMascot(key)} className="text-[12px] text-mute underline underline-offset-2">
                  기본으로 되돌리기
                </button>
              )}
              <input
                ref={ref}
                type="file"
                accept="image/png,image/webp,image/*"
                hidden
                onChange={e => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) setMascot(key, f);
                }}
              />
            </div>
          ))}
        </div>
        <p className="mt-3 px-1 text-[12px] leading-relaxed text-mute">
          {mascot3d !== false
            ? '머리나 등을 살살 문지르면 좋아하고, 배·발·부리를 건드리거나 콕콕 여러 번 누르면 화내요. 빈 곳을 두 번 누르면 날아와요.'
            : '초롱이를 한 번 누르면 쓰다듬기, 두 번 누르면 한 바퀴 날아요.'}
        </p>
      </section>
    </div>
  );
}
