import { AnimatePresence, animate, motion, useMotionValue } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { mascotBus, perchRegistry } from '../state/bus';
import { useDiary } from '../state/diary';
import { chorongLines } from '../lib/care';
import { ChorongFlySvg, ChorongIdleSvg } from './ChorongSvg';
import { FeatherIcon, HeartIcon } from './icons';
import { useMascotSprites } from './useMascotSprites';

const W = 76; // 앉은 초롱이 박스 크기
const H = 88;

interface Particle {
  id: number;
  x: number;
  y: number;
  kind: 'feather' | 'heart';
  drift: number;
  rise?: boolean;
}

type Pt = { x: number; y: number };
const bezier = (t: number, a: Pt, c: Pt, b: Pt) => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
});

let pid = 0;

/** 화면 속 카드(횃대)를 옮겨 다니는 초롱이. layer 는 스크롤 콘텐츠 안의 relative 박스를 가득 채운다 */
export function Mascot({ perchId }: { perchId: string }) {
  const { summary, settings } = useDiary();
  const sprites = useMascotSprites();
  const layerRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(-200);
  const y = useMotionValue(-200);
  const rotate = useMotionValue(0);
  const tilt = useMotionValue(0);
  const squashX = useMotionValue(1);
  const squashY = useMotionValue(1);
  const hopY = useMotionValue(0);
  const [mode, setMode] = useState<'idle' | 'fly'>('idle');
  const [facing, setFacing] = useState<1 | -1>(-1);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [bubble, setBubble] = useState('');
  const flying = useRef(false);
  const placed = useRef(false);
  const perchRefId = useRef(perchId);
  const bubbleTimer = useRef(0);
  const tapTimer = useRef(0);
  const lastLine = useRef('');

  /** 횃대 카드의 오른쪽 위 모서리 테두리에 발을 딛는 지점 (layer 좌표) */
  const target = useCallback((id: string): Pt | null => {
    const el = perchRegistry.get(id);
    const layer = layerRef.current;
    if (!el || !layer) return null;
    const r = el.getBoundingClientRect();
    const l = layer.getBoundingClientRect();
    if (r.width === 0) return null;
    return { x: r.right - l.left - W - 4, y: r.top - l.top - H + 8 };
  }, []);

  const spawn = useCallback((p: Omit<Particle, 'id'>) => {
    const id = ++pid;
    setParticles(list => [...list.slice(-14), { ...p, id }]);
  }, []);

  const land = useCallback(() => {
    setMode('idle');
    rotate.set(0);
    // 착지 스쿼시 & 스트레치
    animate(squashY, [0.78, 1.08, 1], { duration: 0.45, ease: 'easeOut' });
    animate(squashX, [1.16, 0.96, 1], { duration: 0.45, ease: 'easeOut' });
  }, [rotate, squashX, squashY]);

  const flyPath = useCallback(async (points: Pt[]) => {
    flying.current = true;
    setBubble('');
    setMode('fly');
    for (const p1 of points) {
      const p0 = { x: x.get(), y: y.get() };
      const dx = p1.x - p0.x;
      const dist = Math.hypot(dx, p1.y - p0.y);
      const dir: 1 | -1 = dx >= 0 ? 1 : -1;
      setFacing(dir);
      const ctrl = { x: (p0.x + p1.x) / 2, y: Math.min(p0.y, p1.y) - (50 + dist * 0.35) };
      let lastSpawn = 0;
      const duration = Math.min(1.6, 0.7 + dist / 700);
      await animate(0, 1, {
        duration,
        ease: [0.45, 0, 0.4, 1],
        onUpdate: t => {
          const pt = bezier(t, p0, ctrl, p1);
          // 날갯짓 상하 리듬 바운스
          x.set(pt.x);
          y.set(pt.y + Math.sin(t * Math.PI * 9) * 4);
          rotate.set(dir * (13 + Math.sin(t * Math.PI * 9) * 2) * (t < 0.85 ? 1 : (1 - t) / 0.15));
          const now = performance.now();
          if (now - lastSpawn > (duration * 1000) / 4 && t > 0.08 && t < 0.92) {
            lastSpawn = now;
            spawn({ x: pt.x + W / 2, y: pt.y + H / 2, kind: Math.random() < 0.55 ? 'feather' : 'heart', drift: (Math.random() - 0.5) * 40 });
          }
        },
      });
    }
    // 비행 중에 카드가 움직였을 수 있으니 착지 직전 위치 보정
    const fix = target(perchRefId.current);
    if (fix && points[points.length - 1] !== fix) {
      animate(x, fix.x, { type: 'spring', stiffness: 300, damping: 28 });
      animate(y, fix.y, { type: 'spring', stiffness: 300, damping: 28 });
    }
    flying.current = false;
    land();
  }, [land, rotate, spawn, target, x, y]);

  // 처음 자리 잡기 + 횃대 변경 시 비행
  useEffect(() => {
    perchRefId.current = perchId;
    let tries = 0;
    let raf = 0;
    const go = () => {
      const t = target(perchId);
      if (!t) {
        if (tries++ < 60) raf = requestAnimationFrame(go);
        return;
      }
      if (!placed.current) {
        placed.current = true;
        x.set(t.x);
        y.set(t.y - 140);
        flyPath([t]);
      } else {
        flyPath([t]);
      }
    };
    raf = requestAnimationFrame(go);
    return () => cancelAnimationFrame(raf);
  }, [perchId, target, flyPath, x, y]);

  // 레이아웃이 바뀌면(카드 높이 변화, 화면 회전) 횃대 위치에 다시 맞춘다
  useEffect(() => {
    const snap = () => {
      if (flying.current || !placed.current) return;
      const t = target(perchRefId.current);
      if (!t) return;
      if (Math.abs(t.x - x.get()) > 1 || Math.abs(t.y - y.get()) > 1) {
        animate(x, t.x, { type: 'spring', stiffness: 260, damping: 26 });
        animate(y, t.y, { type: 'spring', stiffness: 260, damping: 26 });
      }
    };
    const ro = new ResizeObserver(snap);
    if (layerRef.current) ro.observe(layerRef.current);
    const off = perchRegistry.on(() => {
      const el = perchRegistry.get(perchRefId.current);
      if (el) ro.observe(el);
      requestAnimationFrame(snap);
    });
    const el = perchRegistry.get(perchRefId.current);
    if (el) ro.observe(el);
    window.addEventListener('resize', snap);
    return () => {
      ro.disconnect();
      off();
      window.removeEventListener('resize', snap);
    };
  }, [target, x, y]);

  // 앉아 있을 때 간헐적으로 고개 갸우뚱
  useEffect(() => {
    let timer = 0;
    const loop = () => {
      timer = window.setTimeout(() => {
        if (!flying.current) animate(tilt, [0, -4, 6, 0], { duration: 0.9, ease: 'easeInOut' });
        loop();
      }, 3500 + Math.random() * 4000);
    };
    loop();
    return () => window.clearTimeout(timer);
  }, [tilt]);

  const say = useCallback((text: string) => {
    setBubble(text);
    window.clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => setBubble(''), 2500);
  }, []);

  const loopFlight = useCallback(() => {
    const home = target(perchRefId.current);
    const layer = layerRef.current;
    if (!home || !layer || flying.current) return;
    const width = layer.clientWidth;
    // 횃대가 화면 위쪽(헤더 근처)에 있으면 아래로 한 바퀴 돌아 보이게 한다
    const screenY = home.y + layer.getBoundingClientRect().top;
    const away = {
      x: Math.max(10, Math.min(width - W - 10, home.x > width / 2 ? home.x - 170 : home.x + 170)),
      y: screenY < 160 ? home.y + 150 : home.y - 30,
    };
    flyPath([away, home]);
  }, [flyPath, target]);

  // 외부 이벤트(저장 완료, 월 이동 등)
  useEffect(
    () =>
      mascotBus.on(e => {
        if (e.type === 'fly') loopFlight();
        if (e.type === 'say') say(e.text);
      }),
    [loopFlight, say],
  );

  const pet = useCallback(() => {
    animate(hopY, [0, -22, 0], { duration: 0.42, ease: 'easeOut' });
    for (let i = 0; i < 4; i++) {
      window.setTimeout(() => {
        spawn({ x: x.get() + W / 2 + (Math.random() - 0.5) * 30, y: y.get() + 10, kind: 'heart', drift: (Math.random() - 0.5) * 30, rise: true });
      }, i * 90);
    }
    const lines = chorongLines(summary, settings);
    // 케어 상태 대사를 조금 더 자주 보여 준다
    const careLines = lines.slice(7);
    let line = careLines.length && Math.random() < 0.5 ? careLines[Math.floor(Math.random() * careLines.length)] : lines[Math.floor(Math.random() * lines.length)];
    if (line === lastLine.current) line = lines[(lines.indexOf(line) + 1) % lines.length];
    lastLine.current = line;
    say(line);
  }, [hopY, say, settings, spawn, summary, x, y]);

  const onTap = () => {
    if (flying.current) return;
    if (tapTimer.current) {
      window.clearTimeout(tapTimer.current);
      tapTimer.current = 0;
      loopFlight(); // 더블탭: 한 바퀴 비행
      return;
    }
    tapTimer.current = window.setTimeout(() => {
      tapTimer.current = 0;
      pet();
    }, 240);
  };

  const sprite = mode === 'fly' ? sprites.fly : sprites.idle;
  const flip = facing * sprite.facing;

  return (
    <div ref={layerRef} className="pointer-events-none absolute inset-0 z-30 overflow-visible" aria-hidden={false}>
      {/* 깃털·하트 파티클 트레일 (터치 방해 금지) */}
      <AnimatePresence>
        {particles.map(p => (
          <motion.div
            key={p.id}
            className="pointer-events-none absolute left-0 top-0"
            initial={{ x: p.x, y: p.y, opacity: 0.85, rotate: 0, scale: 0.6 }}
            animate={
              p.rise
                ? { x: p.x + p.drift, y: p.y - 70, opacity: 0, scale: 1.1, rotate: p.drift / 2 }
                : { x: [p.x, p.x + p.drift, p.x + p.drift / 2], y: p.y + 70, opacity: 0, rotate: p.drift * 3, scale: 1 }
            }
            transition={{ duration: p.rise ? 1 : 1.5, ease: 'easeOut' }}
            onAnimationComplete={() => setParticles(list => list.filter(q => q.id !== p.id))}
          >
            {p.kind === 'heart' ? <HeartIcon size={16} color="#FFA8C5" /> : <FeatherIcon size={18} color="#BDEBC9" />}
          </motion.div>
        ))}
      </AnimatePresence>

      <motion.div className="absolute left-0 top-0" style={{ x, y, width: W, height: H }}>
        {/* 말풍선 */}
        <AnimatePresence>
          {bubble && (
            <motion.div
              key={bubble}
              initial={{ opacity: 0, scale: 0.6, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              className="pointer-events-none absolute bottom-[92%] right-2 w-max max-w-[210px] origin-bottom-right rounded-[20px] border-[1.5px] border-line bg-white px-3.5 py-2 text-[13px] leading-snug text-ink shadow-soft"
              style={{ fontFamily: 'var(--font-round)' }}
            >
              {bubble}
              <span className="absolute -bottom-[7px] right-7 h-3 w-3 rotate-45 border-b-[1.5px] border-r-[1.5px] border-line bg-white" />
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          type="button"
          aria-label="초롱이 쓰다듬기"
          onClick={onTap}
          className={`absolute inset-0 flex items-end justify-center bg-transparent p-0 ${mode === 'fly' ? 'pointer-events-none' : 'pointer-events-auto'}`}
          style={{ rotate, y: hopY, scaleX: squashX, scaleY: squashY, originY: 1 }}
        >
          <motion.div style={{ rotate: tilt, originY: 1 }} className="flex items-end justify-center">
            <motion.div
              animate={mode === 'idle' ? { scaleY: [1, 1.03, 1] } : { y: [0, -3, 0] }}
              transition={mode === 'idle' ? { duration: 2.5, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.22, repeat: Infinity }}
              style={{ originY: 1, scaleX: flip }}
              className="drop-shadow-[0_6px_8px_rgba(227,75,129,0.22)]"
            >
              {sprite.src ? (
                <img src={sprite.src} alt="" draggable={false} className="block h-[84px] w-auto max-w-[96px] select-none object-contain" />
              ) : mode === 'fly' ? (
                <ChorongFlySvg size={66} />
              ) : (
                <ChorongIdleSvg size={70} />
              )}
            </motion.div>
          </motion.div>
        </motion.button>
      </motion.div>
    </div>
  );
}
