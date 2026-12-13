import { Component, createContext, lazy, Suspense, useEffect, useContext, useState, useCallback, type ReactNode } from 'react';
import type { Pets } from '../state/pets';

const Playground = lazy(() => import('./Playground'));
export type Play = { big: boolean; small: boolean; snacks: boolean };
const resting: Play = { big: true, small: true, snacks: false };
export type Cue = { kind: 'walk' | 'feed' | 'lift' };
type BirdAction = 'seed' | 'palm' | null;
const Context = createContext({
  showBird: false, play: resting, cue: null as Cue | null, signal: (_: Cue | null) => {},
  bird: null as BirdAction, chooseBird: (_: BirdAction) => {}, finishBird: () => {},
  snacks: () => {}, unavailable: false, fail: () => {},
});

// A failed lazy chunk must leave the diary and its unsaved text mounted.
class PlayBoundary extends Component<{ children: ReactNode; onFail: () => void }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function useBirdPlay() {
  const { bird, finishBird } = useContext(Context);
  return { bird, finishBird };
}

export function PlayProvider({ children, calendar, pets }: { children: ReactNode; calendar: boolean; pets: Pets }) {
  const [cue, setCue] = useState<Cue | null>(null);
  const [bird, setBird] = useState<BirdAction>(null);
  const [showSnacks, setShowSnacks] = useState(false);
  const play: Play = { big: pets.big, small: pets.small, snacks: showSnacks };
  const [unavailable, setUnavailable] = useState(false);
  const finishBird = useCallback(() => setBird(null), []);
  function chooseBird(action: BirdAction) {
    setCue(null);
    setShowSnacks(false);
    setBird(action);
  }
  useEffect(() => { if (!calendar) chooseBird(null); }, [calendar]);
  function signal(next: Cue | null) {
    if (next) setBird(null);
    setCue(next);
  }
  function snacks() {
    setBird(null);
    setCue(null);
    setShowSnacks(old => !old);
  }
  function fail() { setUnavailable(true); setShowSnacks(false); setCue(null); }
  return <Context.Provider value={{ showBird: pets.bird, play, cue, signal, bird, chooseBird, finishBird, snacks, unavailable, fail }}>{children}</Context.Provider>;
}

function Paw() {
  return <svg width="23" height="23" viewBox="0 0 24 24" fill="#ff9aba" stroke="#ab516c" strokeWidth="1.3" aria-hidden>
    <ellipse cx="4" cy="10" rx="2" ry="2.8" transform="rotate(-24 4 10)" />
    <ellipse cx="9" cy="5.8" rx="2" ry="2.9" /><ellipse cx="15" cy="5.8" rx="2" ry="2.9" />
    <ellipse cx="20" cy="10" rx="2" ry="2.8" transform="rotate(24 20 10)" />
    <path d="M12 11C9 11 4 16 5 19S10 20 12 20S18 22 19 19S15 11 12 11Z"/>
  </svg>;
}

function SnacksButton() {
  const { play, snacks } = useContext(Context);
  const label = play.snacks ? '간식 정리' : '간식 꺼내기';
  return <button type="button" title={label} aria-label={label} className="jelly pointer-events-auto inline-flex min-h-10 items-center justify-center gap-1.5 px-4 text-[14px]"
    aria-pressed={play.snacks} onClick={snacks}>
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      <path transform="rotate(-25 12 12)" fill="#ffe7ad" stroke="#915036" strokeWidth="1.5" d="M6 9C4 4 0 8 2 12C0 16 5 20 6 15H18C19 20 24 16 22 12C24 8 19 4 18 9Z"/>
    </svg>
  </button>;
}

export function PepperLayer() {
  const { showBird, play, fail, unavailable, cue, signal, bird, chooseBird } = useContext(Context);
  const showDogs = play.big || play.small;
  if (!showBird && !showDogs) return null;
  const lifting = cue?.kind === 'lift';
  return <div data-pepper data-rows={showBird && showDogs ? 2 : 1} className="pointer-events-none absolute inset-x-0 top-[72px] z-[35]">
    {showDogs && !unavailable && <PlayBoundary onFail={fail}>
      <Suspense fallback={<span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-white px-3 py-1 text-sm">준비 중…</span>}>
        <Playground play={play} onFail={fail} cue={cue} signal={signal} />
      </Suspense>
    </PlayBoundary>}
    {showBird && <div className="bird-actions absolute inset-x-0 top-full flex justify-center gap-2" role="group" aria-label="초롱이랑 놀기">
      <button type="button" className="jelly-soft" disabled={bird==='seed'} onClick={() => chooseBird('seed')}>
        <svg width="25" height="25" viewBox="0 0 28 28" aria-hidden>
          <g transform="rotate(33 14 14)" strokeLinecap="round">
            <path d="M14 2Q6 11 6 18a8 8 0 0 0 16 0Q22 11 14 2Z" fill="#474144" stroke="#392d31" strokeWidth="1.4"/>
            <path d="M13 6Q6 19 12 24M16 8Q20 18 17 23" fill="none" stroke="#f6dfb3" strokeWidth="2.1"/>
          </g>
        </svg>{bird==='seed' ? '초롱이 냠냠…' : '해바라기씨 주기'}
      </button>
      <button type="button" className="jelly-soft" aria-pressed={bird==='palm'} onClick={() => chooseBird(bird==='palm' ? null : 'palm')}>
        <svg width="24" height="24" viewBox="0 0 30 30" aria-hidden>
          <path d="M8 26C6 22 2 17 2 14Q3 11 6 14L9 17V7Q11 3 13 7V14V4Q15 1 17 4V14V6Q19 3 21 6V15V10Q23 7 25 10V19Q25 26 20 28H11Z" fill="#ffd3b6" stroke="#ae674d" strokeWidth="1.5" strokeLinejoin="round"/>
          <path d="M13 19Q13 16 16 18Q20 15 20 19L16 23Z" fill="#ec7196"/>
        </svg>쓰다듬기
      </button>
    </div>}
    {showDogs && (unavailable ? <span role="alert" className="dog-error absolute -bottom-24 inset-x-0 text-center text-sm">후추를 보려면 WebGL이 필요해요.</span> :
    <div className="pepper-actions absolute -bottom-24 inset-x-0 flex items-center justify-center gap-1.5 whitespace-nowrap">
      <button type="button" className="walk-bubble jelly-soft" onClick={() => signal({kind:'walk'})}>
        <Paw />산책갈까?
      </button>
      <button type="button" className="jelly" onClick={() => signal({kind:'feed'})}>
        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden>
          <path d="M2 7Q2 3 6 3Q9 3 10 6Q11 3 14 3Q18 3 18 7Q18 11 10 17Q2 11 2 7Z" fill="#ffe1b8" stroke="#fff7ef" strokeWidth="1.5"/>
        </svg>간식 주기
      </button>
      <button type="button" className="jelly-soft" aria-pressed={lifting}
        onClick={() => signal(lifting ? null : {kind:'lift'})}>
        {lifting ? '간식 내려놓기' : '간식 집어서 들기'}
      </button>
      <SnacksButton />
    </div>)}
  </div>;
}
