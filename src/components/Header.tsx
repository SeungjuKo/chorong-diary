import {useState} from 'react';
import { motion } from 'framer-motion';
import { useDiary } from '../state/diary';
import { HeartLockIcon } from './icons';

import { readBook, trophies } from '../arcade/records';
export function Header({enter}:{enter:()=>void}) {
  const [book]=useState(readBook);
  const count=trophies(book).filter(Boolean).length;
  const { lock, syncing } = useDiary();
  return (
    <header className="pt-safe sticky top-0 z-20 bg-cream/90 px-5 pb-2 backdrop-blur-[2px]">
      <div className="flex items-center justify-between">
        <button className="ac-entry" onClick={enter} aria-label="초롱이의 3D 게임방">게임방{count>0&&<span aria-label={count+'개 트로피'}>★{count}</span>}</button>
        <div className="flex items-center gap-2">

          <h1 className="font-round text-[21px] tracking-tight text-ink">
            초롱이의 <span className="text-pink">다이어리</span>
          </h1>
          {syncing && <span className="ml-1 h-2 w-2 animate-pulse rounded-full bg-pink/60" aria-label="동기화 중" />}
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.88, rotate: -8 }}
          onClick={lock}
          aria-label="다이어리 잠그기"
          className="grid h-11 w-11 place-items-center rounded-full border-[1.5px] border-line bg-white shadow-soft"
        >
          <HeartLockIcon size={26} />
        </motion.button>
      </div>
    </header>
  );
}
