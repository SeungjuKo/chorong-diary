import {useEffect,useRef,useState,type PointerEvent,type RefObject} from 'react';
import {Shop} from './Shop';
import {catalog} from './catalog';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {PerspectiveCamera} from 'three';
import {Arcade,controls,release,type Screen,type Controls} from './engine';
import {games,goals,trophies,type RecordBook} from './records';
import type {SoundEngine} from './SoundEngine';
import './arcade.css';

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
      const key=item?.dataset.item+'-'+item?.dataset.tone+'-'+host.current.querySelectorAll('canvas[data-item]').length;
      if(item&&last.current!==key)catalog(gl,host.current);
      last.current=key;
    }else last.current='';
    engine.current?.frame(Math.min(.05,delta));
  });
  return null;
}
const initial:Screen={mode:0,done:false,score:0,earned:0,lost:false};
const help=[
  '게임기를 누르면 초롱이가 다가가요. 종과 선물을 쪼고 쿠션 위에서 뛰어 보세요.',
  '위로 날아가 링을 통과하고 풍선과 마지막 황금 열매를 쪼아요. 링을 지나면 날갯짓이 충전돼요.',
  '태엽 장난감이 바구니에 닿기 전에 쪼아요. 날갯짓을 누른 채 쪼면 급강하해요.',
  '씨앗과 음표 열매가 바닥의 원에 닿을 때 쪼아요. 박자에 가까울수록 점수가 높아요.',
];
export default function ArcadeRoom({sound,book,exit}:Session&{exit:()=>void}){
  const engine=useRef<Arcade|null>(null),host=useRef<HTMLDivElement>(null);
  const [input]=useState(controls);
  const [screen,publish]=useState<Screen|null>(null);
  const [shop,openShop]=useState(false);
  const [menu,setMenu]=useState(false);
  const [error,fail]=useState(false);
  const [volume,setVolume]=useState(book.volume);
  const unmute=useRef(book.volume||.48);
  const {mode,done,score,lost,earned}=screen??initial;
  const stick=useRef<HTMLDivElement>(null);
  function pause(show:boolean){
    setMenu(show);engine.current?.pause(show);
    if(stick.current)stick.current.style.transform='';
  }
  function go(m:number){
    pause(false);engine.current?.start(m);
  }
  function change(v:number){
    if(v)unmute.current=v;
    setVolume(v);book.volume=v;sound.volume(v);engine.current?.persist();
  }
  useEffect(()=>{
    const events=new AbortController(),opts={signal:events.signal};
    host.current?.addEventListener('pointerup',e=>{
      const button=(e.target as Element).closest('button');
      if(button&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        button.animate([{scale:'.92'},{scale:'1.06',offset:.56},{scale:'1'}],{duration:235,easing:'ease-out'});
    },opts);

    window.addEventListener('keydown',e=>{
      const a=engine.current;
      if(!a||e.ctrlKey||e.metaKey||e.altKey)return;
      if(a.shopping){
        if(e.code==='Escape')host.current?.querySelector<HTMLButtonElement>('.shop header button')?.click();
        return;
      }
      if(e.code==='Escape'&&!e.repeat){pause(!a.paused);return;}
      if(a.paused||a.done||!['KeyW','KeyA','KeyS','KeyD','KeyJ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))return;
      e.preventDefault();if(e.repeat)return;
      input.getState().keys.add(e.code);
      if(e.code==='Space')a.jump();
      if(e.code==='KeyJ')a.attack();
    },opts);
    window.addEventListener('keyup',e=>input.getState().keys.delete(e.code),opts);
    window.addEventListener('blur',()=>engine.current?.clear(),opts);
    document.addEventListener('visibilitychange',()=>{if(engine.current?.shopping){if(document.hidden)sound.pause();else sound.resume();}else if(document.hidden)pause(true);},opts);
    return ()=>events.abort();
  },[]);
  function steer(e:PointerEvent<HTMLDivElement>){
    const el=e.currentTarget;
    if(e.type==='pointerdown')el.setPointerCapture(e.pointerId);
    if(!el.hasPointerCapture(e.pointerId))return;
    const r=el.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2,d=Math.max(28,Math.hypot(x,z));
    input.setState({x:x/d,z:z/d});
    stick.current!.style.transform='translate('+28*x/d+'px,'+28*z/d+'px)';
  }
  return <div className="arcade" data-mode={mode} data-shop={shop} ref={host} aria-label="초롱이의 3D 게임방">
    <div className="ac-stage" onPointerDown={e=>{
      const r=e.currentTarget.getBoundingClientRect();
      engine.current?.click(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
    }}>
      <Canvas camera={{fov:53.13,near:.1,far:100}} flat dpr={[1,1.65]} gl={{antialias:true,alpha:true}} frameloop={done||menu?'demand':'always'}
        fallback={<p>이 기기에서 WebGL을 열 수 없어요.</p>}>
        <Stage engine={engine} host={host} input={input} sound={sound} book={book} publish={publish} fail={()=>fail(true)}/>
      </Canvas>
    </div>
    {['하늘 비행','바구니 수비','리듬 파티'].map((label,i)=><button className="ac-tag" key={label}
      onClick={()=>engine.current?.visit(i)}>{label}</button>)}
    <div className="ac-top">
      <button onClick={exit} aria-label="게임방 나가기">‹ 나가기</button>
      <strong><i className="ac-seed"/><span className="ac-seeds">{book.seeds}</span></strong>
      <button aria-label="게임 메뉴" disabled={!screen} onClick={()=>pause(true)}>Ⅱ 메뉴</button>
    </div>
    <div className="ac-title"><h1>{mode?games[mode]:'초롱이의 3D 게임방'}</h1>
      <div><span className="ac-score"/><span className="ac-timer"/></div>
    </div>
    {screen&&!mode&&!error&&<button className="shop-entry" onClick={()=>{
      const a=engine.current;
      if(!a||a.transition)return;
      a.clear();a.shopping=true;a.turntable=-.24;a.stage.visible=false;
      a.waypoint=null;openShop(true);
    }}>아바타 상점</button>}
    {shop&&engine.current&&<Shop game={engine.current} seeds={book.seeds} close={()=>openShop(false)}/>}
    <div className="ac-hint">{error?'3D 화면을 열지 못했어요. 나간 뒤 다시 시도하세요.':'다락방을 열고 있어요…'}</div>
    {screen&&!error&&<div className="ac-controls">
      {mode!==3&&<><div className="ac-pad" aria-label="이동" onPointerDown={steer} onPointerMove={steer} onLostPointerCapture={()=>{
        input.setState({x:0,z:0});if(stick.current)stick.current.style.transform='';
      }}><div ref={stick}/></div>
      <button className="ac-jump" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);input.setState({hold:true});engine.current?.jump();}}
        onLostPointerCapture={()=>input.setState({hold:false})} onClick={e=>{if(!e.detail)engine.current?.jump();}}>날갯짓</button></>}
      <button className={'ac-hit '+(mode===3?'ac-rhythm':'')} onPointerDown={()=>engine.current?.attack()} onClick={e=>{if(!e.detail)engine.current?.attack();}}>쪼기</button>
    </div>}
    {(menu||done)&&<div className="ac-cover" role="dialog" aria-modal="true" aria-label="게임 메뉴">
      <section>
        <h2>{done?lost?'바구니가 비었어요':games[mode]+' 완료!':'초롱이의 게임 수첩'}</h2>
        {done?<p>{score}점　·　황금씨앗 +{earned}　·　최고 {book.best[mode]}점</p>:<>
          <p>{help[mode]}</p>
          {mode!==3&&<p>조이스틱 또는 방향키·WASD로 이동해요. 날갯짓은 스페이스, 쪼기는 J 또는 클릭이에요. 공중에서 세 번 더 날고 길게 눌러 활강해요. 두 버튼을 함께 누르면 급강하해요.</p>}
          <div className="ac-volume"><button onClick={()=>change(volume?0:unmute.current)}>{volume?'음소거':'소리 켜기'}</button>
            <input aria-label="음량" type="range" min="0" max="1" step=".01" value={volume} onChange={e=>change(Number(e.target.value))}/></div>
        </>}
        <h3>트로피 진열대　{trophies(book).filter(Boolean).length} / 3</h3>
        {games.slice(1).map((name,i)=><div className="ac-record" key={name}><span>{name}</span><strong>{book.best[i+1]} / {goals[i+1]} {trophies(book)[i]?'✓':''}</strong></div>)}
        <p>{book.seeds>=30?'다락방 특별 장식을 열었어요!':'황금씨앗 30개로 다락방 장식을 열어요.'}</p>
        <div className="ac-options">
          {mode>0&&<button onClick={()=>go(0)}>다락방</button>}
          <button onClick={exit}>나가기</button>
          <button onClick={()=>done?go(mode):pause(false)}>{done?'한 번 더':'계속하기'}</button>
        </div>
      </section>
    </div>}
  </div>;
}
