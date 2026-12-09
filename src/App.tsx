import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { LockScreen } from './components/LockScreen';
import { Mascot } from './components/Mascot';
import { TabBar } from './components/TabBar';
import { Toast } from './components/ui';
import { todayKey } from './lib/date';
import type { TabKey } from './lib/types';
import { useDiary } from './state/diary';
import { CalendarTab } from './tabs/CalendarTab';
import { GalleryTab } from './tabs/GalleryTab';
import { HealthTab } from './tabs/HealthTab';
import { SettingsTab } from './tabs/SettingsTab';
import { ChorongIdleSvg } from './components/ChorongSvg';

export default function App() {
  const { gate, toast } = useDiary();
  const [tab, setTab] = useState<TabKey>('calendar');
  const [selected, setSelected] = useState<string | null>(todayKey());
  const scrollRef = useRef<HTMLDivElement>(null);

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
          <>
            <div ref={scrollRef} className="no-scrollbar relative flex-1 overflow-y-auto overflow-x-hidden">
              <Header />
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
                    {tab === 'health' && <HealthTab />}
                    {tab === 'settings' && <SettingsTab />}
                  </motion.div>
                </AnimatePresence>
                <Mascot perchId={perch} />
              </main>
            </div>
            <TabBar tab={tab} onChange={changeTab} />
          </>
        )}
        <Toast message={toast} />
      </div>
    </div>
  );
}
