import { Component, createContext, lazy, Suspense, useEffect, useContext, useState, type ReactNode } from 'react';

const Playground = lazy(() => import('./Playground'));
export type Play = { big: boolean; small: boolean; snacks: boolean };
const empty: Play = { big: false, small: false, snacks: false };
export type Cue = { kind: 'walk' | 'feed' | 'lift' };
const Context = createContext({ play: empty, calendar: false, cue: null as Cue | null, signal: (_: Cue | null) => {}, toggle: (_: keyof Play) => {}, unavailable: false, fail: () => {} });

// A failed lazy chunk must leave the diary and its unsaved text mounted.
class PlayBoundary extends Component<{ children: ReactNode; onFail: () => void }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function useSnacks() {
  const { play, cue } = useContext(Context);
  return play.snacks || cue?.kind === 'feed' || cue?.kind === 'lift';
}

export function PlayProvider({ children, calendar }: { children: ReactNode; calendar: boolean }) {
  const [cue, signal] = useState<Cue | null>(null);
  useEffect(() => { if (!calendar) signal(null); }, [calendar]);
  const [play, setPlay] = useState(empty);
  const [unavailable, setUnavailable] = useState(false);
  function toggle(key: keyof Play) {
    signal(null);
    setPlay(old => ({ ...old, [key]: !old[key] }));
  }
  function fail() { signal(null); setUnavailable(true); setPlay(empty); }
  return <Context.Provider value={{ play, calendar, cue, signal, toggle, unavailable, fail }}>{children}</Context.Provider>;
}

function Paw() {
  return <svg width="23" height="23" viewBox="0 0 24 24" fill="#ff9aba" stroke="#ab516c" strokeWidth="1.3" aria-hidden>
    <ellipse cx="4" cy="10" rx="2" ry="2.8" transform="rotate(-24 4 10)" />
    <ellipse cx="9" cy="5.8" rx="2" ry="2.9" /><ellipse cx="15" cy="5.8" rx="2" ry="2.9" />
    <ellipse cx="20" cy="10" rx="2" ry="2.8" transform="rotate(24 20 10)" />
    <path d="M12 11C9 11 4 16 5 19S10 20 12 20S18 22 19 19S15 11 12 11Z"/>
  </svg>;
}

function SnacksButton({ compact = false }) {
  const { play, toggle } = useContext(Context);
  const label = play.snacks ? '간식 정리' : '간식 꺼내기';
  return <button type="button" title={label} aria-label={label} className="jelly pointer-events-auto inline-flex min-h-10 items-center justify-center gap-1.5 px-4 text-[14px]"
    aria-pressed={play.snacks} onClick={() => toggle('snacks')}>
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      <path transform="rotate(-25 12 12)" fill="#ffe7ad" stroke="#915036" strokeWidth="1.5" d="M6 9C4 4 0 8 2 12C0 16 5 20 6 15H18C19 20 24 16 22 12C24 8 19 4 18 9Z"/>
    </svg>
    {!compact && label}
  </button>;
}

export function PepperPanel() {
  const { play, toggle, unavailable } = useContext(Context);
  const active = play.big || play.small || play.snacks;
  return <section data-pepper className="card relative !mt-2 p-4">
    <h2 className="font-round mb-3 flex items-center gap-2 text-[17px]"><Paw />후추랑 놀기</h2>
    {unavailable ? <p role="alert">3D 화면을 열지 못했어요. WebGL을 지원하는 브라우저에서 다시 열어 주세요.</p> : <>
      <div className="grid grid-cols-2 gap-2">
        {(['big','small'] as const).map(key => <button key={key} type="button" aria-pressed={play[key]}
          className="jelly-soft min-h-11 text-[14px]" onClick={() => toggle(key)}>
          {key === 'big' ? '큰 후추' : '작은 후추'} {play[key] ? '돌려보내기' : '소환'}
        </button>)}
        <div className="col-span-2 grid"><SnacksButton /></div>
      </div>
      {active && <div className="relative mt-3 h-[268px] overflow-hidden rounded-[20px] border border-dashed border-line bg-cream">
        <PepperLayer inline />
      </div>}
      <p className="mt-3 text-[13px] leading-relaxed text-mute">간식을 눌러 집고 후추 코앞으로 끌어 보세요. 다시 누르면 내려놓아요. 후추도 끌어서 옮길 수 있어요.</p>
      <p className="mt-2 text-[13px] leading-relaxed text-mute">달력에서 ‘간식 집어서 들기’를 누르고 손을 끌어 보세요. 작은 후추는 폴짝폴짝 뛰고 큰 후추는 걸어서 따라와요.</p>
    </>}
  </section>;
}

export function PepperLayer({ inline = false }: { inline?: boolean }) {
  const { play, fail, calendar, cue, signal } = useContext(Context);
  const lifting = cue?.kind === 'lift';
  const controls = calendar && !inline && (play.big || play.small);
  if (!play.big && !play.small && !play.snacks) return null;
  return <div data-pepper className={'pointer-events-none absolute inset-x-0 z-[35] ' + (inline ? 'inset-y-0' : 'top-[72px] bottom-[136px]')}>
    <PlayBoundary onFail={fail}>
    <Suspense fallback={<span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-white px-3 py-1 text-sm">준비 중…</span>}>
      <Playground play={play} onFail={fail} cue={controls ? cue : null} signal={signal} />
    </Suspense>
    </PlayBoundary>
    {controls ? <div className="pepper-actions absolute -bottom-11 inset-x-0 flex items-center justify-center gap-1.5 whitespace-nowrap">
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
      <SnacksButton compact />
    </div> : !inline && <div className="absolute -bottom-11 left-1/2 -translate-x-1/2 whitespace-nowrap"><SnacksButton /></div>}
  </div>;
}
