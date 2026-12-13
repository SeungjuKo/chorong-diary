import {useEffect,useState,useRef} from 'react';
import type {Arcade} from './engine';
import {bare,closet,colors,funds,price,purchase,racks,selection,spent,tones,type Outfit} from './closet';
import './shop.css';

export function Shop({game,seeds,close}:{game:Arcade;seeds:number;close:()=>void}){
  const drag=useRef(0);
  const [store]=useState(closet);
  const [look,setLook]=useState(store.look);
  const [slot,setSlot]=useState(0);
  const [ownedOnly,filter]=useState(false);
  const [error,fail]=useState('');
  const [paint,tint]=useState(0);
  const value=look[slot],style=Math.floor(value/10),color=value<0?paint:value%10;
  const order=selection(look).filter(id=>!store.owned.has(id));
  const balance=funds(seeds)-spent(store.owned),cost=spent(order);
  const fmt=(n:number)=>n.toLocaleString('ko-KR');
  useEffect(()=>{game.actor.wardrobe.dress(look);},[game,look]);
  function change(part:number){
    setSlot(part);
    game.turntable=part===6?2.85:part===8?2.05:part===5?1.2:part===1||part===2?.58:-.24;
    game.detail=part===1||part===2;
    document.querySelector('.shop-list')?.scrollTo(0,0);
  }
  function pick(design:number,tone=color){
    const next=[...look];next[slot]=design<0?-1:design*10+tone;setLook(next);tint(tone);
  }
  function leave(next:Outfit){
    game.actor.wardrobe.dress(next);game.shopping=false;game.detail=false;game.stage.visible=true;
    game.tags.forEach(t=>t.hidden=false);close();
  }
  function commit(){
    if(!purchase(look,seeds)){fail('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.');return;}
    leave(look);game.celebrate();
  }
  function surprise(){
    const next=racks.map((_,i)=>{
      const pool=Array.from({length:8},(_,n)=>n).filter(n=>!ownedOnly||store.owned.has(i*8+n));
      return pool.length?pool[Math.floor(Math.random()*pool.length)]*10+(i%3===0?(color+3)%10:color):-1;
    });
    setLook(next);change(0);
  }
  const items=racks[slot].slice(1).map((label,i)=>({label,i,id:slot*8+i})).filter(x=>!ownedOnly||store.owned.has(x.id));
  return <section className="shop" role="dialog" aria-modal="true" aria-label="초롱이 아바타 상점">
    <header><button onClick={()=>leave(store.look)}>취소</button><h2>아바타 상점</h2><strong><i/> {fmt(balance)}</strong></header>
    <div className="shop-turn" aria-label="초롱이를 좌우로 끌어 돌려 보기"
      onPointerDown={e=>{if(e.target===e.currentTarget){drag.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId);}}}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)){game.turntable+=(e.clientX-drag.current)*.024;drag.current=e.clientX;}}}>
      <button onClick={()=>game.turntable-=Math.PI/3} aria-label="왼쪽으로 돌리기">‹</button>
      <button onClick={()=>game.turntable+=Math.PI/3} aria-label="오른쪽으로 돌리기">›</button>
    </div>
    <div className="shop-sheet">
      <div className="shop-options">
        <button aria-pressed={!ownedOnly} onClick={()=>filter(false)}>상점</button>
        <button aria-pressed={ownedOnly} onClick={()=>filter(true)}>옷장 {store.owned.size}</button>
        <button onClick={surprise}>랜덤 코디</button>
        <button onClick={()=>{setLook(bare());change(0);}}>모두 벗기</button>
      </div>
      <div className="shop-parts">{racks.map(([name],i)=><button key={name} aria-pressed={slot===i} onClick={()=>change(i)}>{name}{look[i]>=0&&<i/>}</button>)}</div>
      <div className="shop-tones">{colors.map((c,i)=><button key={c} aria-label={tones[i]+' 색상'} aria-pressed={color===i} style={{background:c}} onClick={()=>pick(style,i)}/>)}</div>
      <div className="shop-list">
        <button onClick={()=>pick(-1)} aria-pressed={style<0}><span>×</span>벗기</button>
        {items.map(({label,id,i})=><button key={id} onClick={()=>pick(i)} aria-pressed={style===i}>
          <canvas width="120" height="84" data-item={id} data-tone={color}/>{label}
          <small>{store.owned.has(id)?'보유 중':fmt(price(id))+' 코인'}</small>
        </button>)}
        {!items.length&&<p>아직 이 부위에 산 옷이 없어요.</p>}
      </div>
      <footer><div>{error||<>{order.length?order.length+'개 · '+fmt(cost)+' 코인':'추가 비용 없음'}<small> {order.length?'남을 코인 '+fmt(balance-cost):'황금씨앗 1개당 50코인'}</small></>}</div>
        <button disabled={cost>balance} onClick={commit}>{order.length?'구매하고 입기':'코디 저장'}</button></footer>
    </div>
  </section>;
}
