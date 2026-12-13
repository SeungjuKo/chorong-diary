import {useEffect,useRef,useState} from 'react'
import {saveBook,type RecordBook} from '../records'
import {addSong,deleteSong,listSongs,loadSong,readEdit} from './library'
import {tracks,chart,renderTrack} from './music'
import {Session,settings} from './session'
import {Play,type SongData} from './Play'
import {Studio} from './Studio'
import {Tuning} from './Tuning'
import type {Match} from './match'
import './dash.css'

const builtins=tracks.map((track,index)=>({...track,id:'builtin-'+index}))
type Result={m:Match,seeds:number,saved:boolean}
export default function Dash({book,exit}:{book:RecordBook,exit:()=>void}){
  const [tune]=useState(settings)
  const [audio,setAudio]=useState<Session>()
  const [custom,replace]=useState<Awaited<ReturnType<typeof listSongs>>>([])
  const [id,pick]=useState(builtins[0].id)
  const [level,setLevel]=useState(0)
  const [busy,wait]=useState('')
  const [message,say]=useState('')
  const [mode,show]=useState<'list'|'studio'|'play'|'result'>('list')
  const [panel,toggle]=useState(false)
  const [result,report]=useState<Result>()
  const data=useRef<SongData|undefined>(undefined)
  const file=useRef<HTMLInputElement>(null)
  const all=[...builtins,...custom.map(s=>({...s,genre:'MY TRACK',levels:['NORMAL','HARD','MASTER']}))]
  const index=all.findIndex(s=>s.id===id),song=all[index]??all[0]
  const key=id+':'+level
  useEffect(()=>{
    let session:Session
    try{session=new Session(tune);setAudio(session)}catch{say('이 기기에서 Web Audio를 열 수 없어요.');return}
    listSongs().then(replace).catch(()=>say('내 음원 저장소를 열 수 없어요.'))
    return ()=>session.close(()=>{})
  },[])
  useEffect(()=>{
    function keydown(e:KeyboardEvent){
      if(e.repeat||mode==='studio'||busy)return
      if(e.code==='F2'||e.code==='Escape'){
        e.preventDefault()
        if(e.code==='Escape'&&!panel&&mode!=='play')leave()
        else toggle(v=>!v)
      }
    }
    window.addEventListener('keydown',keydown)
    return ()=>window.removeEventListener('keydown',keydown)
  })
  function leave(){if(audio)audio.close(exit);else exit()}
  function menu(){toggle(false);show('list')}
  function select(next:string){pick(next);setLevel(0);say('')}
  function finish(m:Match){
    const seeds=m.hp?Math.min(60,Math.floor(m.score/4000)+1):0
    book.seeds+=seeds
    if(m.hp)book.best[11]=Math.max(book.best[11],m.score)
    report({m,seeds,saved:saveBook(book)});show('result')
  }
  async function prepare(studio=false){
    if(!audio||busy||audio.closing)return
    wait('무대와 음악을 준비하고 있어요…');say('')
    try{
      await audio.ctx.resume()
      let d=data.current
      if(!d||d.saveKey!==key){
        const source=index<builtins.length?
          {notes:chart(index,level),buffer:await renderTrack(index,level),offset:0}:
          await loadSong(id,audio.ctx,level)
        d={...source,bpm:song.bpm,saveKey:key}
        data.current=d
      }
      const notes=await readEdit(key).catch(()=>undefined)
      if(audio.closing)return
      if(notes)d.notes=notes
      if(!studio&&!d.notes.length)throw new Error('채보에 노트를 추가하세요.')
      show(studio?'studio':'play')
    }catch(e){menu();say(e instanceof Error?e.message:'재생할 수 없어요.')}
    finally{wait('')}
  }
  async function upload(f?:File){
    if(!f||!audio||busy)return
    wait('킥과 멜로디를 분석하고 있어요…')
    try{
      const next=await addSong(f,audio.ctx)
      replace(await listSongs());select(next);say('분석 완료 · 이 브라우저에 저장했어요.')
    }catch(e){say(e instanceof Error?e.message:'저장 공간을 확인하세요.')}
    finally{wait('')}
  }
  async function remove(){
    if(!confirm('이 음원과 직접 만든 채보를 삭제할까요?'))return
    try{await deleteSong(id);replace(await listSongs());select(builtins[0].id);data.current=undefined}
    catch{say('음원을 삭제할 수 없어요.')}
  }
  const current=data.current,m=result?.m
  return <section className="cdash" aria-label="초롱 대시">
    {mode!=='studio'&&<header className="cd-row">
      <button onClick={leave}>‹ 게임방</button>
      <b>{mode==='play'?song.name:'초롱 대시!'}</b>
      <button disabled={!audio||!!busy} aria-label="타격 설정" onClick={()=>toggle(true)}>{mode==='play'?'Ⅱ 정지':'설정 F2'}</button>
    </header>}
    {mode==='list'&&<div className="cd-list">
      <div className="cd-banner"><small>2.5D　리듬 난투</small><h1>CHORONG <em>DASH!</em></h1></div>
      <div className="cd-tracks">{all.map((s,i)=>
        <button key={s.id} aria-pressed={id===s.id} onClick={()=>select(s.id)}>
          <i>{String(i+1).padStart(2,'0')}</i>
          <span>{s.name}<small>{s.genre}</small></span>
          <b>{s.bpm}<small>BPM</small></b>
        </button>)}</div>
      <div className="cd-row cd-level">{song.levels.map((l,i)=><button aria-pressed={i===level} key={l} onClick={()=>setLevel(i)}>{l}</button>)}
        {index>=3&&<button onClick={remove}>삭제</button>}</div>
      <button className="cd-upload" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void upload(e.dataTransfer.files[0])}} onClick={()=>file.current?.click()}>+ 내 MP3 음원 넣기 <small>WAV · OGG</small></button>
      <input hidden ref={file} type="file" accept=".mp3,.ogg,.wav" onChange={e=>{void upload(e.target.files?.[0]);e.target.value=''}}/>
      <p>왼쪽 D·F 공중　/　오른쪽 J·K 지상<br/>연결된 적은 동시에, 리본은 길게, 금빛 보스는 연타! 빨간 톱니는 반대편으로 피하세요.</p>
      {message&&<p role="status">{message}</p>}
      <div className="cd-row cd-actions">
        <button disabled={!audio} onClick={()=>prepare(true)}>채보 직접 찍기 / 수정</button>
        <button className="cd-go" disabled={!audio} onClick={()=>prepare()}>시작 ▶</button>
      </div>
    </div>}
    {audio&&current&&mode==='studio'&&<Studio {...current} ctx={audio.ctx} output={audio.bgm} close={menu}/>}
    {audio&&current&&mode==='play'&&<Play {...{audio,tune,finish}} data={current} paused={panel} pause={()=>toggle(true)}
      fail={()=>{menu();say('3D 무대를 열 수 없어요. 다시 시도해 주세요.')}}/>}
    {mode==='result'&&m&&result&&<div className="cd-report">
      <small>{song.name} · {song.levels[level]}</small>
      <h2>{m.hp?'STAGE CLEAR':'STAGE FAILED'}</h2>
      <strong>{m.rank}</strong><b>{m.badge}</b>
      <h2>{m.score.toLocaleString()}점</h2>
      <p>정확도 {m.accuracy.toFixed(2)}%　최대 콤보 {m.best}</p>
      <p>PERFECT {m.perfect}　GREAT {m.great}<br/>PASS {m.passes}　MISS {m.missed}</p>
      <p>황금씨앗 +{result.seeds} {result.saved?'':'· 저장 공간을 확인하세요'}</p>
      <div className="cd-row"><button onClick={menu}>선곡</button><button className="cd-go" onClick={()=>prepare()}>다시 도전</button></div>
    </div>}
    {busy&&<div className="cd-busy" role="status">{busy}</div>}
    {audio&&panel&&<Tuning audio={audio} tune={tune} back={()=>toggle(false)} quit={mode==='play'?menu:undefined}/>}
  </section>
}
