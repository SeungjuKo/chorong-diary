import {songs} from './songs';
import {listen} from './inputs';
import {verdicts} from './judge';
import {lazy,Suspense,useEffect,useRef,useState,type RefObject} from 'react';
import {Shop} from './Shop';
import {catalog} from './catalog';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {PerspectiveCamera} from 'three';
import {Arcade,controls,release,type Screen,type Controls} from './engine';
import {games,goals,help,trophies,type RecordBook} from './records';
import type {SoundEngine} from './SoundEngine';
import './arcade.css';

const Dash=lazy(()=>import('./chorong-dash/Dash'));
type Session={sound:SoundEngine;book:RecordBook};
type Bridge=Session&{engine:RefObject<Arcade|null>;host:RefObject<HTMLDivElement|null>;input:Controls;publish:(s:Screen)=>void;fail:()=>void};
function Stage({engine,host,input,sound,book,publish,fail}:Bridge){
  const {scene,camera,gl}=useThree();
  useEffect(()=>{
    let closed=false;
    const loadFail=()=>{if(!closed){sound.pause();fail();}};
    gl.domElement.addEventListener('webglcontextlost',loadFail);
    new GLTFLoader().load('/parrot.glb',data=>{
      if(closed||!host.current){release(data.scene);return;}
      try{
        engine.current=new Arcade(scene,camera as PerspectiveCamera,data.scene,data.animations,input,sound,book,host.current,publish);
        if(document.hidden)engine.current.pause(true);
      }catch(error){console.error(error);release(data.scene);loadFail();}
    },undefined,loadFail);
    return ()=>{
      closed=true;gl.domElement.removeEventListener('webglcontextlost',loadFail);
      engine.current?.dispose();engine.current=null;
    };
  },[scene,camera,gl]);
  const last=useRef('');
  useFrame((_,delta)=>{
    if(engine.current?.shopping&&host.current){
      const item=host.current.querySelector<HTMLCanvasElement>('canvas[data-item]');
      const key=item?.dataset.pet+'-'+item?.dataset.item+'-'+item?.dataset.tone+'-'+host.current.querySelectorAll('canvas[data-item]').length;
      if(item&&last.current!==key)catalog(gl,host.current);
      last.current=key;
    }else last.current='';
    engine.current?.frame(Math.min(.05,delta));
  });
  return null;
}
const initial:Screen={mode:0,done:false,score:0,earned:0,lost:false};
const groups=['','비행','디펜스','리듬','스포츠','스포츠','아케이드','기억력','순발력','배달','슈팅','2.5D 리듬 난투'];
export default function ArcadeRoom({sound,book,exit}:Session&{exit:()=>void}){
  const engine=useRef<Arcade|null>(null),host=useRef<HTMLDivElement>(null);
  const [input]=useState(controls);
  const [screen,publish]=useState<Screen|null>(null);
  const [dash,showDash]=useState(false);
  const [shop,openShop]=useState(false);
  const [menu,setMenu]=useState(false);
  const [library,browse]=useState(false);
  const [picked,pick]=useState(1);
  const [error,fail]=useState(false);
  const [volume,setVolume]=useState(book.volume);
  const unmute=useRef(book.volume||.48);
  const {mode,done,score,lost,earned}=screen??initial;
  const [song,setSong]=useState(0);
  const [speed,setSpeed]=useState(book.speed);
  const [offset,setOffset]=useState(book.offset);
  const selecting=!!screen?.select;
  const judge=engine.current?.highway?.judge;
  const reset=()=>host.current?.dispatchEvent(new Event('arcade-clear'));
  function pause(show:boolean){
    if(!show)browse(false);
    if(show&&(engine.current?.done||engine.current?.selecting))return;
    if(!engine.current?.highway)reset();
    setMenu(show);engine.current?.pause(show);
  }
  function enterDash(){
    const a=engine.current;
    if(!a)return;
    reset();sound.fadeToDash();a.pause(true);a.clear();
    setMenu(false);browse(false);showDash(true);
  }
  function exitDash(){
    const a=engine.current;
    if(!a)return;
    a.start(0);a.pause(true);pick(11);browse(true);showDash(false);
  }
  function go(m:number,select=false){
    if(m===11)return enterDash();
    const a=engine.current;if(!a)return;
    browse(false);reset();pause(false);a.song=song;a.speed=speed;a.offset=offset;a.start(m,m===3&&!select);
  }
  const settings=<div className="ac-tune">
    <label>배속 {speed.toFixed(1)}×<input type="range" min="1" max="3" step=".2" value={speed} onChange={e=>{book.speed=+e.target.value;setSpeed(book.speed);engine.current!.speed=+e.target.value;}}/></label>
    <label>보정 {offset>0?'+':''}{offset} ms<input type="range" min="-100" max="100" step="1" value={offset} onChange={e=>{book.offset=+e.target.value;setOffset(book.offset);engine.current!.offset=+e.target.value;}}/></label>
    <small>늦게 누르는 경우 + 방향으로 조절하세요.</small>
  </div>;
  function leaveGame(){
    if(!mode||error)return exit();
    pick(mode);
    go(0);
    pause(true);
    browse(true);
  }
  function choose(){
    if(engine.current?.transition)return;
    if(mode)pick(mode);
    if(!done)pause(true);
    browse(true);
  }
  function change(v:number){
    if(v)unmute.current=v;
    setVolume(v);book.volume=v;sound.volume(v);engine.current?.persist();
  }
  useEffect(()=>{
    if(engine.current)engine.current.enterDash=enterDash;
  });
  useEffect(()=>{
    if(dash)return;
    const events=new AbortController(),opts={signal:events.signal};
    host.current?.addEventListener('pointerup',e=>{
      const button=(e.target as Element).closest('button');
      if(button&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        button.animate([{scale:'.92'},{scale:'1.06',offset:.56},{scale:'1'}],{duration:235,easing:'ease-out'});
    },opts);

    const unbind=listen(host.current!,()=>engine.current,input,pause);
    document.addEventListener('visibilitychange',()=>{if(engine.current?.shopping){if(document.hidden)sound.pause();else sound.resume();}else if(document.hidden)pause(true);},opts);
    return ()=>{unbind();events.abort();};
  },[dash]);
  return <>
    {dash&&<Suspense fallback={<button onClick={exitDash}>초롱 대시 준비 중 · 돌아가기</button>}><Dash book={book} exit={exitDash}/></Suspense>}
    <div style={dash?{visibility:'hidden',pointerEvents:'none'}:undefined} inert={dash} className="arcade" data-mode={mode} data-shop={shop} ref={host} aria-label="초롱이의 3D 게임방">
    <div className="ac-stage">
      <Canvas camera={{fov:53.13,near:.1,far:100}} flat dpr={[1,1.65]} gl={{antialias:true,alpha:true}} frameloop={dash||done||menu||selecting||(library&&screen)?'demand':'always'}
        fallback={<p>이 기기에서 WebGL을 열 수 없어요.</p>}>
        <Stage engine={engine} host={host} input={input} sound={sound} book={book} publish={publish} fail={()=>fail(true)}/>
      </Canvas>
    </div>
    <button className="ac-tag" data-game="0">CHORONG DASH! · 2.5D 리듬 난투</button>
    <div className="ac-top">
      <button onClick={leaveGame} aria-label={mode?'게임 나가기':'게임방 나가기'}>‹ 나가기</button>
      <strong><i className="ac-seed"/><span className="ac-seeds">{book.seeds}</span></strong>
      <button aria-label="게임 메뉴" disabled={!screen||selecting} onClick={()=>pause(true)}>Ⅱ 메뉴</button>
    </div>
    <div className="ac-title"><h1>{mode===3?songs[song].name:mode?games[mode]:'초롱이의 3D 게임방'}</h1>
      <div><span className="ac-score"/><span className="ac-timer"/></div>
    </div>
    {screen&&!mode&&!error&&<button className="ac-library" onClick={choose}>전체 게임 11</button>}
    {screen&&!mode&&!error&&<button className="shop-entry" onClick={()=>{
      const a=engine.current;
      if(!a||a.transition)return;
      a.clear();a.shopping=true;a.turntable=-.24;a.stage.visible=false;
      a.waypoint=null;openShop(true);
    }}>아바타 상점</button>}
    {shop&&engine.current&&<Shop game={engine.current} seeds={book.seeds} close={()=>openShop(false)}/>}
    <div className="ac-hint">{error?'3D 화면을 열지 못했어요. 나간 뒤 다시 시도하세요.':'다락방을 열고 있어요…'}</div>
    <div className="ac-gauge"><i/></div>
    <div className="ac-result"><div className="ac-timing"/><div className="ac-grade"/></div>
    {screen&&!error&&<div className="ac-controls">
      {mode!==3?<><div className="ac-pad" aria-label="이동"><div/></div>
        {mode!==10&&mode!==6&&<button className="ac-jump" data-action="jump">날갯짓</button>}
        <button className="ac-hit" data-action="peck">{mode===10?'확산탄':mode===6?'강타':'쪼기'}</button>
        <button className="ac-dash" data-action="dash">대시</button>
      </>:['D','F','J','K'].map((k,i)=><button key={k} data-pad={i}>{k}</button>)}
    </div>}
    {selecting&&<div className="ac-cover" role="dialog" aria-label="곡 선택"><section>
      <h2>리듬 콕콕 · 4 KEY</h2>
      <p>{help[3]}</p>
      {songs.map((track,i)=><button key={track.name} className="ac-song" aria-pressed={i===song} onClick={()=>setSong(i)}>
        <b>{track.name}</b><span>{track.level} · {track.bpm} BPM{book.songs[i]?' · '+book.songs[i]+'점':''}</span>
      </button>)}
      {settings}
      {!engine.current?.audioReady()&&<p>오디오 장치를 사용할 수 없어요. 소리 권한을 확인하고 다시 입장해 주세요.</p>}
      <div className="ac-options"><button onClick={leaveGame}>게임방</button><button disabled={!engine.current?.audioReady()} onClick={()=>go(3)}>연주 시작</button></div>
    </section></div>}
    {library&&screen&&!error&&<div className="ac-cover" role="dialog" aria-modal="true" aria-label="전체 게임">
      <section className="ac-shelf">
        <h2>초롱이의 게임방 <small>트로피 {trophies(book).filter(Boolean).length} / 11</small></h2>
        <div className="ac-grid">{games.slice(1).map((label,i)=>
          <button key={label} data-play={i+1} aria-pressed={picked===i+1} onClick={()=>pick(i+1)}>
            <small>{String(i+1).padStart(2,'0')} · {groups[i+1]}{book.best[i+1]>=goals[i+1]?' ★':''}</small>
            <b>{label}</b>
          </button>)}</div>
        <div className="ac-choice">
          <strong>{games[picked]} · 최고 {book.best[picked]}점</strong>
          <p>{help[picked]}</p>
          <div className="ac-options">
            {mode?<button onClick={()=>browse(false)}>뒤로</button>:<>
              <button onClick={exit}>나가기</button>
              <button onClick={()=>pause(false)}>다락방</button>
            </>}
            <button data-start={picked} onClick={()=>go(picked,true)}>{picked===3?'곡 고르기':'게임 시작'}</button>
          </div>
        </div>
      </section>
    </div>}
    {(!library||error)&&(menu||done)&&<div className="ac-cover" role="dialog" aria-modal="true" aria-label="게임 메뉴">
      <section>
        <h2>{done?lost?'STAGE FAILED':games[mode]+' 완료!':'초롱이의 게임 수첩'}</h2>
        {done&&judge&&<div className="ac-summary"><strong>{judge.rank}　{judge.accuracy.toFixed(2)}%　{judge.badge}</strong>
          <p>최대 콤보 {judge.maxCombo}</p>
          {judge.sampleCount>=5&&<p>평균 {Math.abs(Math.round(judge.bias))}ms {judge.bias<0?'빠름':'늦음'} · 추천 보정 {Math.max(-100,Math.min(100,offset+Math.round(judge.bias)))}ms</p>}{verdicts.map((v,i)=><span key={v}>{v} {judge.counts[i]}</span>)}</div>}
        {mode===3&&!done&&settings}
        {!done&&judge?.holds.some(Boolean)&&<p>롱노트를 놓았다면 계속하기 직후 해당 레인을 다시 누르고 끝에서 떼세요.</p>}
        {done?<p>{score}점　·　황금씨앗 +{earned}　·　최고 {book.best[mode]}점</p>:<>
          <p>{help[mode]}</p>
          {mode===10&&<p>방향키나 조이스틱으로 이동하고 대시 중에는 탄을 통과해요.</p>}
          {mode!==3&&mode<10&&<p>WASD 또는 방향키로 이동하고 J로 쪼고 K로 대시하세요. {mode!==6&&'스페이스로 날갯짓하고 공중에서 누른 채 쪼면 급강하합니다.'}{mode===2&&' 적중 직전 110ms 안에 쪼거나 대시하면 패링해요.'}</p>}
          <div className="ac-volume"><button onClick={()=>change(volume?0:unmute.current)}>{volume?'음소거':'소리 켜기'}</button>
            <input aria-label="음량" type="range" min="0" max="1" step=".01" value={volume} onChange={e=>change(Number(e.target.value))}/></div>
        </>}
        <button className="ac-choose" onClick={choose}>전체 게임 11종 · 게임 바꾸기</button>
        <details><summary>트로피 진열대　{trophies(book).filter(Boolean).length} / 11</summary>
        {games.slice(1).map((name,i)=><div className="ac-record" key={name}><span>{name}</span><strong>{book.best[i+1]} / {goals[i+1]} {trophies(book)[i]?'✓':''}</strong></div>)}
        <p>{book.seeds>=30?'다락방 특별 장식을 열었어요!':'황금씨앗 30개로 다락방 장식을 열어요.'}</p></details>
        <div className="ac-options">
          <button onClick={leaveGame}>나가기</button>
          {mode===3?<button onClick={()=>go(3,true)}>곡 선택</button>:mode&&!done?<button onClick={()=>go(mode)}>재시작</button>:null}
          <button onClick={()=>done?go(mode):pause(false)}>{done?'한 번 더':'계속하기'}</button>
        </div>
      </section>
    </div>}
  </div></>;
}
