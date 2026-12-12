import { useBirdPlay } from './PepperPlay';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { RANDOM_LINES } from '../lib/care';
import { mascotBus, perchRegistry } from '../state/bus';
import { ParrotController, type LineKind } from '../three/parrotController';
import { HeartIcon } from './icons';

const PET_LINES = ['거기... 거기 좋아...', '조금만 더 긁어 줘', '스르르... 졸려', '엄마 나랑 같이 놀아줘서 고마워.', '엄마 볼따구 한번만 만져봐도 돼?', '지우 엄마 손 따뜻해'];
const ANGRY_LINES = ['꺅! 물 거야!', '거긴 싫다고!', '그만 콕콕해!', '캬악!'];

let hid = 0;

/** 앱 화면 위 투명 캔버스에 그리는 3D 초롱이. 포인터는 초롱이를 만질 때만 가로챈다 */
export default function Parrot3D({ perchId, onFail }: { perchId: string; onFail: () => void }) {
  const { bird, finishBird } = useBirdPlay();
  const boxRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const ctrl = useRef<ParrotController | null>(null);
  const [bubble, setBubble] = useState('');
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number; dx: number }[]>([]);
  const bubbleTimer = useRef(0);
  const lines = useRef<(k: LineKind) => string>(() => '');
  const lastLine = useRef('');

  lines.current = kind => {
    const pool = kind === 'pet' ? PET_LINES : kind === 'angry' ? ANGRY_LINES : RANDOM_LINES;
    let line = pool[Math.floor(Math.random() * pool.length)];
    if (line === lastLine.current) line = pool[(pool.indexOf(line) + 1) % pool.length];
    lastLine.current = line;
    return line;
  };

  useEffect(() => {
    const say = (text: string) => {
      setBubble(text);
      window.clearTimeout(bubbleTimer.current);
      bubbleTimer.current = window.setTimeout(() => setBubble(''), 2400);
    };
    const c = new ParrotController(boxRef.current!, {
      perch: id => perchRegistry.get(id),
      say,
      finishBird,
      line: k => lines.current(k),
      hearts: (x, y, n) =>
        setHearts(list => [...list.slice(-12), ...Array.from({ length: n }, () => ({ id: ++hid, x, y, dx: (Math.random() - 0.5) * 50 }))]),
      anchor: (x, y) => {
        const el = anchorRef.current;
        if (!el) return;
        const width = boxRef.current!.clientWidth;
        const left = Math.min(width - 210, Math.max(10, x - 170));
        el.style.transform = `translate(${left}px, ${Math.max(86, y - 14)}px)`;
      },
      fail: err => {
        console.warn('[3D] 3D 초롱이를 띄우지 못해 2D 초롱이로 바꿉니다.', err);
        onFail();
      },
    });
    ctrl.current = c;
    if (import.meta.env.DEV || location.search.includes('debug3d')) (window as unknown as { __parrot3d: ParrotController }).__parrot3d = c;
    const off = mascotBus.on(e => {
      if (e.type === 'fly') c.loopFlight('HEAD_BOBBING'); // 저장 완료 등: 한 바퀴 돌고 신나서 고개 까딱
      if (e.type === 'say') say(e.text);
      if (e.type === 'cheer') {
        c.setState('HEAD_BOBBING');
        if (e.text) say(e.text);
      }
    });
    return () => {
      off();
      c.dispose();
      ctrl.current = null;
      window.clearTimeout(bubbleTimer.current);
    };
    // 컨트롤러는 한 번만 만든다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    ctrl.current?.setPerch(perchId);
  }, [perchId]);

  useEffect(() => {
    if (bird) setBubble('');
    ctrl.current?.playBird(bird);
  }, [bird]);

  return (
    <div ref={boxRef} className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      <AnimatePresence>
        {hearts.map(h => (
          <motion.div
            key={h.id}
            className="absolute left-0 top-0"
            initial={{ x: h.x - 8, y: h.y - 4, opacity: 0.9, scale: 0.5 }}
            animate={{ x: h.x - 8 + h.dx, y: h.y - 70, opacity: 0, scale: 1.1 }}
            transition={{ duration: 1, ease: 'easeOut' }}
            onAnimationComplete={() => setHearts(list => list.filter(q => q.id !== h.id))}
          >
            <HeartIcon size={16} color="#FFA8C5" />
          </motion.div>
        ))}
      </AnimatePresence>
      <div ref={anchorRef} className="absolute left-0 top-0 h-0 w-0">
        <AnimatePresence>
          {bubble && (
            <motion.div
              key={bubble}
              initial={{ opacity: 0, scale: 0.6, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              className="absolute bottom-2 left-0 w-max max-w-[200px] origin-bottom-right rounded-[20px] border-[1.5px] border-line bg-white px-3.5 py-2 text-[13px] leading-snug text-ink shadow-soft"
              style={{ fontFamily: 'var(--font-round)' }}
            >
              {bubble}
              <span className="absolute -bottom-[7px] right-6 h-3 w-3 rotate-45 border-b-[1.5px] border-r-[1.5px] border-line bg-white" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
