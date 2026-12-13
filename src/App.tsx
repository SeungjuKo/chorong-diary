import { PlayProvider, PepperLayer, useBirdPlay } from './components/PepperPlay';
import { AnimatePresence, motion } from 'framer-motion';
import { Component, type ReactNode, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { LockScreen } from './components/LockScreen';
import { BirdFallback } from './components/BirdFallback';
import { Mascot } from './components/Mascot';
import { TabBar } from './components/TabBar';
import { Toast } from './components/ui';
import { usePets } from './state/pets';
import { todayKey } from './lib/date';
import type { TabKey } from './lib/types';
import { useDiary } from './state/diary';
import { CalendarTab } from './tabs/CalendarTab';
import { GalleryTab } from './tabs/GalleryTab';
import { SettingsTab } from './tabs/SettingsTab';
import { ChorongIdleSvg } from './components/ChorongSvg';
import { useMascot3D } from './state/mascotMode';

// three.js 는 무거우니 3D 초롱이를 쓸 때만 따로 불러온다
import { SoundEngine } from './arcade/SoundEngine';
import { readBook } from './arcade/records';
const ArcadeRoom = lazy(() => import('./arcade/ArcadeRoom'));
const WorldTab = lazy(() => import('./tabs/WorldTab'));
const Parrot3D = lazy(() => import('./components/Parrot3D'));

class GameBoundary extends Component<{children:ReactNode;exit:()=>void;sound:SoundEngine}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(){this.props.sound.dispose();}
  render(){
    if(this.state.failed)return <div className="m-auto p-6 text-center font-round">게임방을 열지 못했어요. WebGL을 확인해 주세요.
      <button className="ac-entry mx-auto mt-4" onClick={this.props.exit}>돌아가기</button></div>;
    return this.props.children;
  }
}

function FlatMascot({ perch }: { perch: string }) {
  const { bird } = useBirdPlay();
  return bird ? null : <Mascot perchId={perch} />;
}

function FlatAction() {
  const { bird, finishBird } = useBirdPlay();
  return bird && <BirdFallback key={bird} action={bird} done={finishBird} />;
}

export default function App() {
  const { gate, toast } = useDiary();
  const [arcade, setArcade] = useState<{sound:SoundEngine;book:ReturnType<typeof readBook>}|null>(null);
  function enter(){
    const book=readBook();
    setArcade({book,sound:new SoundEngine(book.volume)});
  }
  useEffect(()=>()=>arcade?.sound.dispose(),[arcade]);
  useEffect(()=>{if(gate!=='open')setArcade(null);},[gate]);
  const [tab, setTab] = useState<TabKey>('calendar');
  const [selected, setSelected] = useState<string | null>(todayKey());
  const scrollRef = useRef<HTMLDivElement>(null);
  const [mascot3d] = useMascot3D();
  const [outfitVersion, setOutfitVersion] = useState(0);
  const [failed3d, setFailed3d] = useState(false);
  const [pets, setPet] = usePets();
  const visible = pets.bird && tab !== 'world';
  const use3d = visible && mascot3d === true && !failed3d;
  const useFlat = visible && (mascot3d === false || failed3d);

  const changeTab = (t: TabKey) => {
    if (t === tab) {
      scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setTab(t);
    scrollRef.current?.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (gate !== 'open') setTab('calendar');
  }, [gate]);

  const perch = tab === 'calendar' ? (selected ? 'daily' : 'calendar') : tab;

  return (
    <div className="app-shell min-h-dvh">
      <div className="app-frame relative mx-auto flex h-dvh max-w-[430px] flex-col overflow-hidden">
        {gate === 'checking' ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3">
            <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 1.2, repeat: Infinity }}>
              <ChorongIdleSvg size={72} />
            </motion.div>
            <p className="font-round text-[15px] text-mute">초롱이 다이어리 여는 중...</p>
          </div>
        ) : gate !== 'open' ? (
          <LockScreen />
        ) : (
          arcade ? <GameBoundary sound={arcade.sound} exit={()=>setArcade(null)}><Suspense fallback={<button className="m-auto font-round" onClick={()=>setArcade(null)}>게임방 준비 중 · 취소</button>}>
            <ArcadeRoom {...arcade} exit={()=>setArcade(null)}/>
          </Suspense></GameBoundary> : <PlayProvider pets={pets} calendar={tab === 'calendar'}>
            {tab === 'world' ? (
              <Suspense fallback={<div className="m-auto font-round">놀이터 준비 중…</div>}>
                <WorldTab enter={enter} pets={pets} settings={() => changeTab('settings')} />
              </Suspense>
            ) : <div ref={scrollRef} className="no-scrollbar relative flex-1 overflow-y-auto overflow-x-hidden">
              <Header enter={enter} />
              <main className="relative px-5 pb-36 pt-2">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={tab}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                  >
                    {tab === 'calendar' && <CalendarTab selected={selected} onSelect={setSelected} />}
                    {tab === 'gallery' && <GalleryTab />}
                    {tab === 'settings' && <SettingsTab onRestore={() => setOutfitVersion(v => v + 1)} pets={pets} onVisibility={setPet} />}
                  </motion.div>
                </AnimatePresence>
                {useFlat && <FlatMascot perch={perch} />}
              </main>
            </div>}
            {use3d && (
              <Suspense fallback={null}>
                <Parrot3D key={outfitVersion} perchId={perch} onFail={() => setFailed3d(true)} />
              </Suspense>
            )}
            {useFlat && <FlatAction />}
            {(pets.big || pets.small || pets.bird) && tab === 'calendar' && <PepperLayer />}
            <TabBar tab={tab} onChange={changeTab} />
          </PlayProvider>
        )}
        <Toast message={toast} />
      </div>
    </div>
  );
}
