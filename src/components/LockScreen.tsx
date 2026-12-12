import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { kvGet, kvSet } from '../lib/db';
import { useDiary } from '../state/diary';
import { ChorongIdleSvg } from './ChorongSvg';
import { HeartIcon } from './icons';

/** 하트 키패드 잠금 화면. 4자리면 자동 확인, 더 긴 비밀번호는 확인 버튼 */
export function LockScreen() {
  const { gate, setGate } = useDiary();
  const setup = gate === 'setup';
  const [pin, setPinState] = useState('');
  // 빠르게 연달아 눌러도 숫자가 빠지지 않도록 최신 값을 ref 로도 들고 있는다
  const pinRef = useRef('');
  const setPin = (v: string | ((p: string) => string)) => {
    pinRef.current = typeof v === 'function' ? v(pinRef.current) : v;
    setPinState(pinRef.current);
  };
  const [first, setFirst] = useState(''); // 설정 모드 1차 입력
  const [error, setError] = useState('');
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const [knownLength, setKnownLength] = useState<number | null>(null);
  const [imgOk, setImgOk] = useState(true);

  useEffect(() => {
    kvGet<number>('pin-length').then(n => setKnownLength(n ?? null));
  }, []);

  const autoLength = setup ? 4 : (knownLength ?? 4);
  const slots = Math.max(autoLength, pin.length);

  const fail = (msg: string) => {
    setError(msg);
    setShake(s => s + 1);
    setPin('');
    navigator.vibrate?.(80);
  };

  const submit = async (value: string) => {
    if (busy || value.length < 4) return;
    if (setup && !first) {
      setFirst(value);
      setPin('');
      setError('');
      return;
    }
    if (setup && value !== first) {
      setFirst('');
      fail('두 번 입력한 비밀번호가 달라요. 처음부터 다시!');
      return;
    }
    setBusy(true);
    try {
      if (setup) await api.setupPin(value);
      else await api.unlock(value);
      await kvSet('pin-length', value.length);
      setGate('open');
    } catch (e) {
      fail(e instanceof ApiError && e.status === 0 ? e.message : setup ? '비밀번호를 설정하지 못했어요.' : '비밀번호가 달라요');
    } finally {
      setBusy(false);
    }
  };

  const press = (d: string) => {
    if (busy || pinRef.current.length >= 12) return;
    const next = pinRef.current + d;
    setPin(next);
    setError('');
    if (next.length === autoLength && (setup || knownLength === autoLength)) {
      window.setTimeout(() => submit(next), 120);
    }
  };

  const title = setup ? (first ? '한 번 더 눌러 주세요' : '비밀번호 4자리를 정해요') : '비밀번호를 눌러 주세요';

  return (
    <div className="no-scrollbar flex h-full flex-1 flex-col items-center justify-center overflow-y-auto px-8 pt-safe pb-safe">
      <motion.div initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="relative mb-2">
        <motion.div animate={{ scaleY: [1, 1.03, 1] }} transition={{ duration: 2.5, repeat: Infinity }} style={{ originY: 1 }}>
          {imgOk ? (
            <img src="/chorong-idle.png" alt="초롱이" className="h-24 w-auto" onError={() => setImgOk(false)} />
          ) : (
            <ChorongIdleSvg size={80} />
          )}
        </motion.div>
      </motion.div>
      <h1 className="font-round text-[22px] text-ink">
        초롱이의 <span className="text-pink">핑크 다이어리</span>
      </h1>
      <p className="mt-1.5 text-[14px] text-mute">{gate === 'offline' ? '서버에 연결할 수 없어요. 인터넷을 확인해 주세요.' : title}</p>

      <motion.div key={shake} className={`mt-6 flex h-9 items-center gap-3 ${shake ? 'shake' : ''}`}>
        {Array.from({ length: slots }).map((_, i) => (
          <motion.span key={i} animate={{ scale: i < pin.length ? [1.3, 1] : 1 }} transition={{ duration: 0.2 }}>
            <HeartIcon size={28} filled={i < pin.length} />
          </motion.span>
        ))}
      </motion.div>
      <p className="mt-2 h-5 text-[13px] text-pink-deep">{error}</p>

      <div className="mt-3 grid w-full max-w-[290px] grid-cols-3 gap-3.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => (
          <Key key={d} onPress={() => press(d)}>{d}</Key>
        ))}
        <Key soft onPress={() => setPin(p => p.slice(0, -1))} label="지우기">
          <span className="text-[15px]">지우기</span>
        </Key>
        <Key onPress={() => press('0')}>0</Key>
        <Key soft onPress={() => submit(pin)} label="확인" disabled={pin.length < 4}>
          <span className="text-[15px]">확인</span>
        </Key>
      </div>
      {gate === 'offline' && (
        <button type="button" className="jelly-soft mt-6 px-5 py-2.5" onClick={() => location.reload()}>
          다시 연결하기
        </button>
      )}
    </div>
  );
}

function Key({ children, onPress, soft, label, disabled }: { children: ReactNode; onPress: () => void; soft?: boolean; label?: string; disabled?: boolean }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      disabled={disabled}
      whileTap={{ scale: 0.9 }}
      onClick={onPress}
      className={`relative grid aspect-square place-items-center font-round text-[26px] disabled:opacity-40 ${
        soft ? 'text-mute' : 'text-ink'
      }`}
    >
      {!soft && (
        <svg viewBox="0 0 32 32" className="absolute inset-1.5 h-[calc(100%-12px)] w-[calc(100%-12px)]" aria-hidden="true">
          <path
            d="M16 28.5c-1-.8-12-7.6-12-15a6 6 0 0 1 12-1.8 6 6 0 0 1 12 1.8c0 7.4-11 14.2-12 15Z"
            fill="#fff"
            stroke="#FFD9E6"
            strokeWidth={1.4}
          />
        </svg>
      )}
      <span
        className={soft ? 'relative -mt-1' : 'relative font-hand text-[32px] leading-none'}
        style={soft ? undefined : { fontFamily: 'var(--font-hand)', WebkitTextStroke: '0.35px' }}
      >
        {children}
      </span>
    </motion.button>
  );
}
