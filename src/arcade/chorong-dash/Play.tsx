import {useEffect,useRef,useState} from 'react'
import type {Session,Tune} from './session'
import type {Lane,Note} from './types'
import {Match} from './match'
import {DashStage} from './stage'

export type SongData={buffer:AudioBuffer,notes:Note[],bpm:number,saveKey:string,offset:number}
const keys:Record<string,Lane>={KeyD:0,KeyF:0,ArrowUp:0,KeyJ:1,KeyK:1,ArrowDown:1}
export function Play({audio,data,tune,paused,pause,finish,fail}:{
  audio:Session,data:SongData,tune:Tune,paused:boolean,pause:()=>void,finish:(match:Match)=>void,fail:()=>void
}){
  const root=useRef<HTMLDivElement>(null)
  const game=useRef<{toggle:(p:boolean)=>void}|null>(null)
  const [loading,load]=useState(true)
  useEffect(()=>{
    const host=root.current!
    const el=(name:string)=>host.querySelector<HTMLElement>('.cd-'+name)!
    const hp=el('hp'),fever=el('fever'),score=el('score'),combo=el('combo'),call=el('call'),prompt=el('prompt')
    const pads=[el('air'),el('ground')]
    const progress=host.querySelector('progress')!
    let stage:DashStage|undefined
    let regrab:Lane|undefined
    let ended=false,ready=false,frozen=paused,at=-2,frame=0,punch=-Infinity,last=-Infinity
    const events=new AbortController(),opt={signal:events.signal}
    const held=new Map<string,Lane>()
    const time=()=>audio.time-tune.offset/1000
    const match=new Match(data.notes,data.bpm,(note,grade,ms,t)=>{
      stage!.hit(note,grade,t,tune.stop)
      audio.hit(note,grade)
      last=t
      if(grade!=='TICK')punch=t
      const detail=tune.detail&&['PERFECT','GREAT'].includes(grade)&&note.kind!=='mash'
      call.textContent=(grade==='DODGE'?'DODGE! +650':grade==='TICK'?'HOLD!':grade)+(detail?'  '+(ms<0?'FAST ':'LATE +')+Math.round(ms)+'ms':'')
      call.dataset.grade=grade
      if(grade==='MISS')navigator.vibrate?.(16)
    })
    function done(){
      if(ended)return
      ended=true;cancelAnimationFrame(frame);events.abort();audio.stop();finish(match)
    }
    function draw(){
      if(frozen||ended||!ready||audio.closing)return
      const t=time()
      if(regrab!==undefined&&t>=at-tune.offset/1000){
        match.release(regrab,at-tune.offset/1000,tune.hang)
        regrab=undefined
      }
      if(regrab===undefined)match.update(t,tune.hang)
      if(!match.hp||t>data.buffer.duration+.1){done();return}
      const hot=t<match.feverEnd,n=match.current
      const mash=n?.kind==='mash'&&t>=n.time-.065
      const pulse=Math.max(0,1-(t-punch)*6)
      stage!.draw(t,match.notes.slice(match.index,match.index+64),match.y(t,tune.hang),hot,data.bpm,tune.speed,tune.shake/100*pulse,match.holding)
      hp.style.setProperty('--fill',match.hp/2.5+'%');hp.textContent='HP '+match.hp
      fever.style.setProperty('--fill',(hot?(match.feverEnd-t)*12.5:match.energy)+'%')
      fever.textContent=hot?'FEVER! ×1.5':'FEVER '+match.energy+'%'
      score.textContent=String(match.score).padStart(7,'0')
      combo.textContent=match.combo>1?match.combo+' COMBO':''
      call.style.opacity=String(Math.min(1,Math.max(0,2-(t-last)*5)))
      call.style.transform='translate('+pulse*8+'px,'+(-18+18*pulse)+'px) scale('+(1+pulse*.12)+') rotate(-5deg)'
      prompt.textContent=regrab!==undefined?(regrab?'지상 다시 누르기':'공중 다시 누르기'):t<0?String(Math.ceil(-t*data.bpm/60)):mash?'MASH!! D·F·J·K   '+match.mash+' / '+match.quota:hot?'FEVER!':''
      progress.value=Math.max(0,t/data.buffer.duration)
      frame=requestAnimationFrame(draw)
    }
    function toggle(p:boolean){
      if(ended||p===frozen)return
      frozen=p
      if(!ready)return
      if(p){
        if(regrab===undefined)at=audio.time;audio.stop();cancelAnimationFrame(frame)
        held.clear();pads.forEach(b=>b.removeAttribute('data-on'))
      }else{
        void audio.ctx.resume()
        if(match.holding)regrab=match.current.lane
        audio.play(data.buffer,at-(regrab===undefined?0:.45));draw()
      }
    }
    game.current={toggle}
    function press(id:string,lane:Lane){
      if(ended||frozen||!ready||audio.closing||held.has(id))return
      const t=time()
      held.set(id,lane);pads[lane].dataset.on=''
      stage!.attack(lane,t)
      if(regrab!==undefined){
        if(regrab===lane){regrab=undefined;audio.play(data.buffer,at)}
        return
      }
      match.press(lane,t,tune.hang)
      if(!match.hp)done()
    }
    function release(id:string){
      const lane=held.get(id)
      if(lane===undefined)return
      held.delete(id)
      if([...held.values()].includes(lane))return
      pads[lane].removeAttribute('data-on')
      if(!ended&&!frozen)match.release(lane,time(),tune.hang)
      if(!match.hp)done()
    }
    window.addEventListener('keydown',e=>{
      if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||frozen)return
      if(keys[e.code]!==undefined){e.preventDefault();press(e.code,keys[e.code])}
    },opt)
    window.addEventListener('keyup',e=>release(e.code),opt)
    host.addEventListener('pointerdown',e=>{
      if(frozen||e.button!==0)return
      e.preventDefault()
      const r=host.getBoundingClientRect()
      press('p'+e.pointerId,e.clientX<r.left+r.width/2?0:1)
      if(e.isTrusted)host.setPointerCapture(e.pointerId)
    },opt)
    for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)
      host.addEventListener(event,e=>release('p'+e.pointerId),opt)
    const hide=()=>{if(!ended&&!frozen){toggle(true);pause()}}
    window.addEventListener('blur',hide,opt)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()},opt)
    // Defer context creation until React has committed this run, including development remounts.
    Promise.resolve().then(async()=>{
      if(ended)return
      stage=new DashStage(host.querySelector('canvas')!)
      await stage.ready
      if(ended||audio.closing)return
      stage.draw(at,data.notes.slice(0,64),-1.15,false,data.bpm,tune.speed,0,false)
      ready=true;load(false)
      if(!frozen){audio.play(data.buffer,at);draw()}
    }).catch(()=>{if(!ended)fail()})
    return ()=>{
      ended=true;events.abort();cancelAnimationFrame(frame);game.current=null
      if(!audio.closing)audio.stop()
      const old=stage
      if(old)setTimeout(()=>old.dispose(),Math.max(0,audio.cleanupAt-performance.now()))
    }
  },[])
  useEffect(()=>{game.current?.toggle(paused)},[paused])
  return <div ref={root} className="cd-play">
    <canvas/>
    <div className="cd-stats"><b className="cd-hp"/><b className="cd-score"/><b className="cd-fever"/></div>
    <progress max={1} value={0}/>
    <strong className="cd-combo"/><strong className="cd-call"/><strong className="cd-prompt"/>
    {loading&&<span className="cd-loading">초롱이가 무대에 오르는 중…</span>}
    <div className="cd-pads"><div className="cd-air">공중 ↑<small>D　F</small></div><div className="cd-ground">지상 ↓<small>J　K</small></div></div>
  </div>
}
