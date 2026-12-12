import { motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { ChorongIdleSvg } from './ChorongSvg';

function Seed() {
  return <>
    <motion.svg className="absolute left-[92px] top-[61px] overflow-visible" width="20" height="24" viewBox="0 0 20 24"
      initial={{ x: 80, y: 36 }} animate={{ x: [80,0,0], y: [36,0,0], scale: [1,1,0.9,0] }}
      transition={{ duration: 3.2, x: { times: [0,.3,1], duration: 3.2 }, y: { times: [0,.3,1], duration: 3.2 }, times: [0,.3,.5,1] }}>
      <ellipse cx="10" cy="12" rx="5" ry="9" fill="#f6cb7d"/>
      {[-1,1].map(side => <motion.g key={side} animate={{ x: side*15, y: [0, -5, 58], rotate: side*125, opacity:[1,1,0] }}
        transition={{ delay: 1.55, duration: .68, times: [0,.25,1] }}>
        <g transform={side === 1 ? 'translate(20 0) scale(-1 1)' : undefined}>
          <path d="M10 1Q-5 21 10 23Z" fill="#3e3542"/>
          <path d="M10 3Q2 18 9 22" stroke="#e5d4bb" strokeWidth="1.6" fill="none"/>
        </g>
      </motion.g>)}
    </motion.svg>
    {Array.from({ length: 20 }, (_, i) => <motion.i key={i} className="absolute left-[100px] top-[75px] h-1 w-1 rounded-sm bg-amber-300 ring-1 ring-amber-800/50"
      initial={{opacity:0}} animate={{ opacity:[0,1,1,0], x: (i%5-2)*10, y:[0,-4,20,80], rotate:i*43 }}
      transition={{ delay:1.55+Math.floor(i/5)*.5+i%5*.03, duration:.8, times:[0,.14,.58,1] }}/>)}
  </>;
}

export function BirdFallback({ action, done }: { action: 'seed' | 'palm'; done: () => void }) {
  const onDone = useRef(done);
  onDone.current = done;
  const feed = action === 'seed';
  useEffect(() => {
    const id = window.setTimeout(() => onDone.current(), feed ? 4200 : 2000);
    return () => window.clearTimeout(id);
  }, [feed]);

  return <div key={action} aria-hidden className="pointer-events-none absolute left-1/2 top-[40%] z-30 h-[180px] w-[206px] -translate-x-1/2 -translate-y-1/2 drop-shadow-md">
    <motion.div className="absolute left-3 top-6 origin-bottom" animate={{ rotate:[0,3,0], scaleY: [1,.96,1] }}
      transition={{ duration:.5, repeat:3, delay:feed ? 1.3 : 0 }}>
      <ChorongIdleSvg size={120}/>
    </motion.div>
    <motion.svg className="absolute left-[101px] top-[48px]" width="94" height="62" viewBox="0 0 94 62"
      animate={feed ? { x:[80,0,0,80], y:[36,0,0,36], opacity:[0,1,1,0] }
        : {x:[-10,-48,-10,-48,-10],y:[-44,-32,-44,-32,-44],rotate:[-12,0,-12,0,-12],opacity:[0,1,1,1,0]}}
      transition={feed ? { duration:1.65, times:[0,.58,.7,1] } : { duration:2 }}>
      <g fill="#ffd4b5" stroke="#945754" strokeWidth="2" strokeLinejoin="round">
        <path d={feed ? 'M77 18Q29 -11 6 13C-2 21 5 25 11 22Q24 15 37 24L14 28C3 29 5 40 15 40L32 41Q43 59 75 47Z'
          : 'M76 18Q59 8 43 10L9 11C0 12 0 21 10 22L37 23L21 31Q14 41 27 41L42 36Q57 47 76 43Z'}/>
        <path d="M35 25q-9 24 8 20m-1-17q-6 21 7 19m1-16q-2 17 9 16" fill="none"/>
        <rect x="70" y="14" width="21" height="38" rx="6" fill="#ffa9c3"/>
      </g>
    </motion.svg>
    {feed && <Seed/>}
  </div>;
}
