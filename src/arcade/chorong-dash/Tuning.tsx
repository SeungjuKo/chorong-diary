import {useEffect,useRef,useState} from 'react'
import {settingsKey,type Session,type Tune} from './session'
const sliders=[
  ['offset','싱크 보정',-150,150,1,'ms'],['speed','노트 배속',1,2.8,.1,'×'],
  ['music','음악',0,100,1,'%'],['sfx','타격음',0,100,1,'%'],
  ['stop','타격 정지',0,80,1,'ms'],['shake','화면 진동',0,150,1,'%'],['hang','공중 체공',300,600,1,'ms']
] as const
export function Tuning({audio,tune,back,quit}:{audio:Session,tune:Tune,back:()=>void,quit?:()=>void}){
  const [values,set]=useState({...tune})
  const [message,say]=useState('네 번의 소리에 맞춰 아무 레인 키나 탭하세요.')
  const calibration=useRef<{start:number,samples:number[]}|null>(null)
  function edit(patch:Partial<Tune>){
    Object.assign(tune,patch);set({...tune});audio.adjust(tune)
    try{localStorage.setItem(settingsKey,JSON.stringify(tune))}catch{say('이 기기에서는 설정을 저장할 수 없어요.')}
  }
  function start(){
    void audio.ctx.resume()
    const start=audio.ctx.currentTime+.8
    calibration.current={start,samples:[]}
    for(let i=0;i<4;i++)audio.tone(i?880:1320,880,.12,.34,start+i*.6)
    say('첫 소리에 맞춰 탭 · 0 / 4')
  }
  function tap(){
    const c=calibration.current
    if(!c)return
    const diff=audio.ctx.currentTime-c.start-c.samples.length*.6
    if(diff<-.25)return
    if(diff>.3){say('박자를 놓쳤어요. 다시 시작하세요.');calibration.current=null;return}
    c.samples.push(diff*1000);say('탭 · '+c.samples.length+' / 4')
    if(c.samples.length===4){
      const [,a,b]=c.samples.sort((a,b)=>a-b)
      const offset=Math.round(Math.max(-150,Math.min(150,(a+b)/2)))
      edit({offset});say(offset+'ms 적용 완료');calibration.current=null
    }
  }
  useEffect(()=>{
    function press(e:KeyboardEvent){
      if(!e.repeat&&['KeyD','KeyF','KeyJ','KeyK','Space'].includes(e.code)){
        e.preventDefault();tap()
      }
    }
    window.addEventListener('keydown',press)
    return ()=>window.removeEventListener('keydown',press)
  },[])
  return <div role="dialog" aria-label="타격 설정" className="cd-tuning">
    <div className="cd-row"><b>타격 설정 · F2</b><button onClick={back}>{quit?'계속하기':'닫기'}</button></div>
    {sliders.map(([key,label,min,max,step,unit])=><label key={key}>{label}
      <input aria-label={label} type="range" {...{min,max,step}} value={values[key]} onChange={e=>edit({[key]:+e.target.value})}/>
      <b>{values[key]}{unit}</b></label>)}
    <label>FAST / LATE 오차 표시<input type="checkbox" checked={values.detail} onChange={e=>edit({detail:e.target.checked})}/></label>
    <div className="cd-row"><button onClick={start}>4박자 자동 보정</button><button className="cd-go" onPointerDown={tap}>탭!</button></div>
    <p>{message}</p>
    {quit&&<button onClick={quit}>선곡으로</button>}
  </div>
}
