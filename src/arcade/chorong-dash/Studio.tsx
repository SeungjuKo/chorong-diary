import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { saveEdit } from './library'
import type { Note, Lane } from './types'
import './studio.css'

type Props = {
  buffer: AudioBuffer, notes: Note[], bpm: number, saveKey: string, offset?: number
  ctx: AudioContext, output: GainNode, close: () => void
}
const names = { tap:'일반', pair:'동시', saw:'톱니', hold:'롱', mash:'연타', curve:'곡선', heal:'회복' }
const timed = (kind: Note['kind']) => kind === 'hold' || kind === 'mash'
const order = (a: Note,b: Note) => a.time - b.time
function conflict(rows: Note[]) {
  return rows.find((n,i) => i > 0 && (n.time === rows[i-1].time || n.time < (rows[i-1].end ?? 0)))
}
function parse(raw: string, duration: number): Note[] {
  const value = JSON.parse(raw)
  const rows = Array.isArray(value) ? value : value?.notes
  if (!Array.isArray(rows)) throw new Error()
  return rows.map(({kind,time,lane,end}) => {
    if (typeof kind !== 'string' || !Object.hasOwn(names, kind) || ![0,1].includes(lane)
        || !Number.isFinite(time) || time < 0 || time >= duration) throw new Error()
    const note: Note = {kind:kind as Note['kind'], time, lane}
    if (timed(note.kind)) {
      if (!Number.isFinite(end) || end <= time || end > duration) throw new Error()
      note.end = end
    }
    return note
  }).sort(order)
}

export function Studio({buffer, notes, bpm, saveKey, offset=0, ctx, output, close}: Props) {
  const [rows, setRows] = useState(() => [...notes].sort(order))
  const [saved, setSaved] = useState(rows)
  const [time, setTime] = useState(0)
  const [mode, setMode] = useState<'stop'|'play'|'record'>('stop')
  const [kind, setKind] = useState<Note['kind']>('tap')
  const [length, setLength] = useState(4)
  const [message, setMessage] = useState('')
  const source = useRef<AudioBufferSourceNode | null>(null)
  const origin = useRef(0)
  const {duration} = buffer
  const step = 15 / bpm
  const snap = (t:number) => Math.max(0, offset + Math.round((t-offset)/step) * step)
  const current = rows.find(n => Math.abs(n.time-time) < step/2)
  const now = () => source.current ? Math.min(duration, ctx.currentTime-origin.current) : time

  function stop(at = now()) {
    source.current?.stop()
    source.current = null
    setMode('stop')
    setTime(Math.max(0,Math.min(duration,at)))
  }
  function play(record:boolean) {
    if (source.current) { stop(); return }
    void ctx.resume()
    const node = ctx.createBufferSource()
    node.buffer = buffer
    node.connect(output)
    source.current = node
    const start = time >= duration ? 0 : time
    origin.current = ctx.currentTime-start
    node.onended = () => { if (source.current === node) stop(duration) }
    node.start(0,start)
    setMode(record ? 'record' : 'play')
    setMessage('')
  }
  useEffect(() => () => {
    source.current?.stop()
    source.current = null
  }, [])
  useEffect(() => {
    if (mode === 'stop') return
    let frame: number
    function tick() {
      if (!source.current) return
      setTime(Math.min(duration,ctx.currentTime-origin.current))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  },[mode,ctx,duration])

  function add(lane: Lane, type: Note['kind']) {
    const at = snap(now())
    if (at >= duration) { setMessage('곡이 끝나기 전으로 이동해 주세요.'); return }
    const end = timed(type) ? Math.min(duration, at+length*step) : undefined
    setRows(old => {
      const note: Note = { time: at, lane, kind:type }
      if (end !== undefined) note.end = end
      const same = old.find(n => snap(n.time) === at)
      if (mode === 'record' && type === 'tap' && same?.kind === 'tap' && same.lane !== lane) note.kind = 'pair'
      return [...old.filter(n => snap(n.time) !== at), note].sort(order)
    })
    if (mode === 'stop') setTime(at)
    setMessage('')
  }
  const key = useEffectEvent((e:KeyboardEvent) => {
    if (mode !== 'record' || e.altKey || e.ctrlKey || e.metaKey) return
    if (!['KeyD','KeyF','KeyJ','KeyK','Space'].includes(e.code)) return
    e.preventDefault()
    e.stopPropagation()
    if (!e.repeat) add(['KeyD','KeyF'].includes(e.code) ? 0 : 1,e.code === 'Space' ? 'saw' : 'tap')
  })
  useEffect(() => {
    const handler = (e:KeyboardEvent) => key(e)
    window.addEventListener('keydown',handler,true)
    return () => window.removeEventListener('keydown',handler,true)
  },[])
  async function save() {
    stop()
    const overlap = conflict(rows)
    if (overlap) {
      stop(overlap.time)
      setMessage('이 위치에 노트가 겹쳐요. 노트를 삭제하거나 길이를 줄여 주세요.')
      return
    }
    try { await saveEdit(saveKey,rows); setSaved(rows); setMessage('이 기기에 저장했어요.') }
    catch { setMessage('저장 실패 · JSON으로 내보내 보관해 주세요.') }
  }
  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify({bpm,offset,notes:rows},null,2)],{type:'application/json'}))
    link.download = 'chorong-map.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href),1000)
  }
  async function importFile(file:File) {
    stop()
    try {
      const imported = parse(await file.text(),duration)
      if (conflict(imported)) { setMessage('겹치는 노트가 있는 맵은 불러올 수 없어요.'); return }
      if (rows !== saved && !confirm('편집 중인 내용을 가져온 맵으로 바꿀까요?')) return
      setRows(imported); setMessage('맵을 불러왔어요. 저장하면 적용돼요.')
    } catch { setMessage('JSON 노트 형식과 곡 길이를 확인해 주세요.') }
  }
  const before = rows.filter(n => n.time < time-.001).at(-1)
  const after = rows.find(n => n.time > time+.001)
  return <section className="cd-studio" aria-label="맵 편집기">
    <header><button onClick={() => { if (saved === rows || confirm('저장하지 않고 닫을까요?')) close() }}>닫기</button>
      <strong>맵 스튜디오{saved !== rows && ' *'}</strong><button className="hot" onClick={save}>저장</button></header>
    <div>{bpm} BPM · 1/16 박자 · 노트 {rows.length}개</div>
    <div className="cd-track" style={{backgroundPositionX: `calc(50% - ${(time-offset)/step*24}px)`}}>
      {rows.map((n,i) => Math.abs(n.time-time) < step*10 &&
        <button key={i} aria-label={`${n.time.toFixed(2)}초 ${names[n.kind]}`} style={{left:`calc(50% + ${(n.time-time)/step*24}px)`,top:n.lane*34+4}}
          onClick={() => stop(n.time)}>{names[n.kind][0]}</button>)}
    </div>
    <input aria-label="재생 위치" type="range" min={0} max={duration} step=".001" value={time} onChange={e=>stop(+e.target.value)} />
    <div><button disabled={!before} onClick={()=>stop(before!.time)}>이전</button>
      <button aria-label="한 칸 뒤로" onClick={()=>stop(snap(time)-step)}>−</button>
      <output>{time.toFixed(2)}초</output>
      <button aria-label="한 칸 앞으로" onClick={()=>stop(snap(time)+step)}>＋</button>
      <button disabled={!after} onClick={()=>stop(after!.time)}>다음</button></div>
    <div><button onClick={()=>play(false)} disabled={mode==='record'}>{mode==='play'?'Ⅱ 정지':'▶ 재생'}</button>
      <button className="hot" onClick={()=>play(true)} disabled={mode==='play'}>{mode==='record'?'■ 녹화 끝':'● 실시간 녹화'}</button></div>
    <div><select aria-label="노트 종류" value={kind} disabled={mode!=='stop'} onChange={e=>setKind(e.target.value as Note['kind'])}>
      {Object.entries(names).map(([id,name])=><option value={id} key={id}>{name}</option>)}</select>
      {timed(kind) && <select aria-label="노트 길이" value={length} onChange={e=>setLength(+e.target.value)}>
        {[2,4,8,12,16].map(n=><option key={n} value={n}>{n}칸</option>)}</select>}
      <button disabled={!current || mode!=='stop'} onClick={()=>{setRows(rows.filter(n=>n!==current)); setMessage('')}}>{current && names[current.kind]} 삭제</button></div>
    <div><button disabled={mode==='play'} onClick={()=>add(0,mode==='record'?'tap':kind)}>공중 D/F</button>
      <button disabled={mode==='play'} onClick={()=>add(1,mode==='record'?'tap':kind)}>지상 J/K</button>
      <button disabled={mode==='play'} onClick={()=>add(1,'saw')}>톱니 Space</button></div>
    <small>녹화 중 키나 버튼을 누르면 가장 가까운 칸에 기록해요. 멈춘 뒤 종류와 위치를 고르고 공중·지상을 눌러 추가하거나 바꿔요.</small>
    <div><label>JSON 불러오기<input type="file" accept=".json,application/json" onChange={e=>{
      const file=e.target.files?.[0]; if(file) void importFile(file); e.target.value=''
    }}/></label><button onClick={download}>JSON 내보내기</button></div>
    <span role="status">{message}</span>
  </section>
}
