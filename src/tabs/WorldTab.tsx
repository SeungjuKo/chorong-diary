import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Pets } from '../state/pets';
import { openWorld, type Friend } from '../three/world';
import { destinations, names, readTrip, saveTrip, places, counts, moves, skies, trails, costs, stars, starId, gates, nextPlace, stations, type Position, type Sky, type Trip } from '../three/trip';

const pin=([x,z]:number[])=>({left:(50+x*2.65)+'%',top:(50+z*2.65)+'%'});
const zones={mountain:'⛰️',park:'🌷',fair:'🎡'};
const sheets={map:'탐험 지도',tools:'놀이 도구',book:'탐험 수첩'};
export default function WorldTab({pets,settings,enter}:{enter:()=>void;pets:Pets;settings:()=>void}){
  const [trip,setTrip]=useState(readTrip);
  const data=useRef(trip);
  const [friend,pick]=useState<Friend>('all');
  const focus=useRef(friend);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [message,notify]=useState('');
  const [retry,reload]=useState(0);
  const [near,setNear]=useState(0);
  const [sheet,show]=useState<keyof typeof sheets|null>(null);
  const modal=useRef<HTMLDialogElement>(null);
  const stage=useRef<HTMLDivElement>(null);
  const pointer=useRef<HTMLSpanElement>(null);
  const pos=useRef<Position>({x:0,z:5,angle:0});
  const world=useRef<ReturnType<typeof openWorld>|null>(null);
  const audio=useRef<AudioContext|null>(null);
  const timer=useRef(0);
  const {place,found,stamps}=trip;
  const area=destinations[place];
  const active=(Object.keys(names) as (keyof Pets)[]).filter(k=>pets[k]);
  const empty=!active.length;
  function flash(text:string){
    notify(text);clearTimeout(timer.current);
    timer.current=window.setTimeout(()=>notify(''),2400);
  }
  function update(change:Partial<Trip>){
    data.current={...data.current,...change};setTrip(data.current);
    if(!saveTrip(data.current))flash('저장 공간이 부족해 이번에만 유지돼요');
  }
  function chime(){
    if(!data.current.sound||!window.AudioContext)return;
    const ctx=audio.current??=new AudioContext();
    void ctx.resume();
    [660,880,1320].forEach((n,i)=>{
      const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*.09;
      o.frequency.value=n;g.gain.setValueAtTime(.05,t);g.gain.exponentialRampToValueAtTime(.0001,t+.27);
      o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.28);
    });
  }
  function travel(p:Trip['place']){
    show(null);
    update({place:p,visited:Array.from(new Set([...data.current.visited,p]))});
  }
  useEffect(()=>()=>{clearTimeout(timer.current);void audio.current?.close();},[]);
  useEffect(()=>{
    const dialog=modal.current!;
    if(sheet)dialog.showModal();else dialog.close();
  },[sheet]);
  useEffect(()=>{
    setBusy('');setNear(0);setError('');
    if(empty||!stage.current)return;
    if(focus.current!=='all'&&!pets[focus.current])pick(focus.current='all');
    try{
      const w=openWorld(stage.current,place,pets,{
        selected:()=>focus.current,trip:()=>data.current,onBusy:setBusy,error:setError,
        nearby:setNear,travel,paused:()=>!!modal.current?.open,
        award:(kind,id)=>{
          const list=data.current[kind];
          if(list.includes(id))return;
          const total=list.length+1;
          flash(kind==='stamps'?'스탬프 획득!  '+total+' / 9':costs.includes(total)?trails[costs.indexOf(total)]+' 발자국을 열었어요!':'★ 별 발견!  '+total+' / 24');
          update({[kind]:[...list,id]});chime();
        },
        position:p=>{
          pos.current=p;
          if(pointer.current)Object.assign(pointer.current.style,pin([p.x,p.z]),{rotate:-p.angle+'rad'});
        }
      });
      world.current=w;
      flash('바닥을 톡 누르거나 조이스틱으로 이동해요');
      return ()=>{world.current=null;w.dispose();};
    }catch{stage.current.replaceChildren();setError('3D 화면을 열 수 없어요. WebGL 설정을 확인해 주세요.');}
  },[place,pets.big,pets.small,pets.bird,retry]);
  function steer(e:PointerEvent<HTMLDivElement>){
    const el=e.currentTarget;
    if(e.type==='pointerdown')el.setPointerCapture(e.pointerId);
    if(!el.hasPointerCapture(e.pointerId))return;
    const r=el.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
    const d=Math.max(28,Math.hypot(x,y));
    world.current?.pad.set(x/d,y/d);
    el.firstElementChild!.setAttribute('style','transform:translate('+28*x/d+'px,'+28*y/d+'px)');
  }
  function action(fn:()=>void){show(null);fn();}
  const {x,z,angle}=pos.current;
  return <section className="world-screen" aria-label="우리들의 놀이터">
    <div className="world-field">
      <button className="ac-entry" onClick={enter}>3D 게임방</button>
      <div ref={stage} className="world-stage"/>
      {empty||error?<div className="world-empty">{empty?'함께 놀 친구를 소환해 주세요':error}
        <button onClick={empty?settings:()=>reload(retry+1)}>{empty?'친구 소환하기':'다시 시도'}</button></div>:<>
      <div className="world-bar">
        <button onClick={()=>show('map')}>{zones[place]} {area.name} ﹀</button>
        <button onClick={()=>show('book')} aria-label="탐험 수첩"><b>★</b> {found.length}/24</button>
        <button aria-label="사진 저장" onClick={()=>{world.current?.photo();flash('기념사진 다운로드를 요청했어요');}}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h4l2-3h6l2 3h4q1 0 1 2v11q0 2-2 2H4q-2 0-2-2V8q0-2 1-2Z"/><circle cx="12" cy="13" r="4"/></svg></button>
        <button aria-label="놀이 도구" onClick={()=>show('tools')}>☰</button>
      </div>
      <button className="world-radar" onClick={()=>show('map')} aria-label="탐험 지도">
        {stars.map((s,i)=>!found.includes(starId(place,i))&&<i key={i} style={pin(s)}/>)}
        {gates.map((s,i)=><i className="portal" key={i} style={pin(s)}/>)}
        <span ref={pointer} style={{...pin([x,z]),rotate:-angle+'rad'}}>▲</span>
      </button>
      {message&&<output>{message}</output>}
      <div className="world-pad" aria-label="이동 조이스틱" onPointerDown={steer} onPointerMove={steer}
        onLostPointerCapture={e=>{world.current?.pad.set(0,0);e.currentTarget.firstElementChild!.removeAttribute('style');}}><div/></div>
      <div className="world-buttons">
        {!busy&&<button onClick={()=>world.current?.jump()}>{friend==='bird'?'날기':'점프'}</button>}
        <button className="world-go" onClick={()=>world.current?.play(near)}>{busy?busy+' · 그만':area.activities[near]+' ▶'}</button>
      </div></>}
    </div>
    <div className="world-friends">
      {(['all',...active] as Friend[]).map(k=><button key={k} disabled={!!busy||empty} aria-pressed={friend===k} onClick={()=>pick(focus.current=k)}>{k==='all'?'다 같이':names[k]}</button>)}
      <button onClick={settings} aria-label="친구 소환 설정">⚙</button>
    </div>
    <dialog ref={modal} onCancel={()=>show(null)} onClick={e=>{if(e.target===modal.current)show(null);}} aria-label={sheet?sheets[sheet]:''}>
    {sheet&&<div className="world-panel">
      <header>{sheets[sheet]}<button onClick={()=>show(null)} aria-label="닫기">✕</button></header>
      {sheet==='map'?<>
        <div className="world-places">{places.map(p=><button key={p} aria-pressed={p===place} onClick={()=>travel(p)}>{zones[p]} {destinations[p].name}</button>)}</div>
        <div className="world-map">
          {stars.map((s,i)=>!found.includes(starId(place,i))&&<b key={i} style={pin(s)}>★</b>)}
          {gates.map((s,i)=><button key={i} style={pin(s)} onClick={()=>travel(nextPlace(place,i))}>{zones[nextPlace(place,i)]}</button>)}
          {stations.map((s,i)=><button key={i} disabled={!!busy} style={pin(s)} onClick={()=>action(()=>world.current?.visit(i))}>{i+1}</button>)}
          <span style={{...pin([x,z]),rotate:-angle+'rad'}}>▲</span>
        </div>
        <p>▲ 내 위치　★ 남은 별　숫자를 누르면 이동해요</p>
        <h3>바로 놀기</h3>
        <div>{area.activities.map((a,i)=><button key={a} disabled={!!busy} onClick={()=>action(()=>world.current?.play(i))}>{i+1}. {a} {stamps.includes(starId(place,i))?'✓':''}</button>)}</div>
        {busy&&<p>진행 중인 놀이를 끝내면 다른 놀이를 시작할 수 있어요.</p>}
      </>:sheet==='tools'?<>
        <h3>친구와 함께</h3><div>{moves.map(m=><button key={m} onClick={()=>action(()=>world.current?.perform(m))}>{m}</button>)}</div>
        <h3>하늘과 날씨</h3><div>{(Object.keys(skies) as Sky[]).map(k=><button key={k} aria-pressed={trip.sky===k} onClick={()=>action(()=>update({sky:k}))}>{skies[k]}</button>)}</div>
        <h3>카메라</h3><div><button onClick={()=>action(()=>world.current?.zoom(.8))}>확대</button><button onClick={()=>action(()=>world.current?.zoom(1.25))}>축소</button><button onClick={()=>action(()=>world.current?.reset())}>시점 초기화</button></div>
        <h3>환경 설정</h3><div><button aria-pressed={trip.auto} onClick={()=>update({auto:!trip.auto})}>자유 산책 {trip.auto?'켜짐':'꺼짐'}</button><button aria-pressed={trip.sound} onClick={()=>{update({sound:!trip.sound});chime();}}>획득 소리 {trip.sound?'켜짐':'꺼짐'}</button></div>
        <p>화면을 끌면 시점이 돌아가요. 두 손가락이나 휠로 확대하고, 빛나는 문으로 들어가 다른 곳으로 가세요.</p>
        <p>방향키 또는 WASD 이동 · Q/R 회전 · E 놀이 · 스페이스 점프</p>
      </>:<>
        <h3>방문 {trip.visited.length}/3　★ {found.length}/24　스탬프 {stamps.length}/9</h3>
        {places.map(p=><article key={p}><strong>{zones[p]} {destinations[p].name}　★ {counts(trip,p)}/8</strong><p>{destinations[p].activities.map((a,i)=>(stamps.includes(starId(p,i))?'✓ ':'○ ')+a).join('　')}</p></article>)}
        <h3>발자국 꾸미기</h3><div>{trails.map((v,i)=><button key={v} disabled={found.length<costs[i]} aria-pressed={trip.trail===i} onClick={()=>action(()=>update({trail:i}))}>{v}{found.length<costs[i]?' ★'+costs[i]:''}</button>)}</div>
        <p>별을 모으면 발자국이 열려요. 놀이를 끝까지 즐기면 스탬프를 받아요. 기록은 이 브라우저에 저장돼요.</p>
      </>}
    </div>}
    </dialog>
  </section>;
}
