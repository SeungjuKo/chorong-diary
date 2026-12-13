import { useEffect, useRef, useState } from 'react';
import type { Pets } from '../state/pets';
import { openWorld, type Friend } from '../three/world';
import type { Place } from '../three/landscape';
import { WorldIcon } from '../components/icons';

const choices = {
  mountain:{name:'시냇물 산',action:'시냇물 건너기',active:'첨벙첨벙!',sky:'#79cffa'},
  park:{name:'공원',action:'공 던지기',active:'공을 쫓는 중',sky:'#8eddda'},
  fair:{name:'놀이공원',action:'관람차 타기',active:'관람차 탑승 중',sky:'#ffadbe'},
};
const names = {bird:'초롱이',big:'큰 후추',small:'작은 후추'};
export default function WorldTab({pets,settings}:{pets:Pets;settings:()=>void}){
  const [place,setPlace]=useState<Place>('mountain');
  const [friend,pick]=useState<Friend>('all');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [retry,reload]=useState(0);
  const stage=useRef<HTMLDivElement>(null);
  const world=useRef<ReturnType<typeof openWorld>|null>(null);
  const active=(Object.keys(names) as (keyof Pets)[]).filter(k=>pets[k]);
  const focus=useRef(friend);
  focus.current=friend==='all'||pets[friend]?friend:'all';
  const info=choices[place];
  const {bird,big,small}=pets;
  useEffect(()=>{
    setError('');setBusy(false);
    if(!bird&&!big&&!small)return;
    try{
      world.current=openWorld(stage.current!,place,{bird,big,small},()=>focus.current,setBusy,setError);
    }catch{setError('3D 놀이터를 열 수 없어요. WebGL을 지원하는 브라우저에서 열어 주세요.');}
    return ()=>{world.current?.dispose();world.current=null;};
  },[place,bird,big,small,retry]);
  return <section aria-label="놀이터" className="world-screen pt-safe">
    <div className="flex items-center justify-between px-4 py-1">
      <h1 className="font-round flex items-center gap-1.5 text-xl"><WorldIcon size={28}/>우리들의 놀이터</h1>
      <button type="button" onClick={settings} className="font-round rounded-full bg-blush px-3 py-2 text-[13px] text-pink-deep">친구 설정</button>
    </div>
    <div role="group" aria-label="장소 선택" className="world-places">
      {(Object.keys(choices) as Place[]).map(k=><button key={k} type="button" aria-pressed={k===place} onClick={()=>setPlace(k)}>{choices[k].name}</button>)}
    </div>
    <div className="world-stage" style={{background:'linear-gradient('+info.sky+',#fffde3 41%)'}}>
      <div ref={stage} className="absolute inset-0"/>
      {!active.length||error?<div className="absolute inset-0 grid place-content-center gap-4 px-7 text-center">
        <p className="font-round">{error||'설정에서 놀 친구를 소환해 주세요.'}</p>
        <button type="button" className="jelly mx-auto" onClick={error?()=>reload(n=>n+1):settings}>{error?'다시 시도':'친구 부르기'}</button>
      </div>:<>
        <p className="world-hint pointer-events-none">{busy?info.active:'가고 싶은 곳을 톡 눌러 보세요'}</p>
        <button type="button" className="world-go jelly" disabled={busy} onClick={()=>world.current?.play()}>{busy?info.active:info.action}</button>
      </>}
    </div>
    {active.length>0 && <div className="world-friends" role="group" aria-label="함께 놀 친구 선택">
      {([...(active.length>1?['all' as const]:[]),...active]).map(k=>
        <button key={k} type="button" disabled={busy} aria-pressed={active.length===1||focus.current===k} onClick={()=>pick(k)}>
          {k==='all'?'다 같이':names[k]}
        </button>)}
    </div>}
  </section>;
}
