import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,grade} from '../src/arcade/chorong-dash/match.ts'
import {tracks,chart} from '../src/arcade/chorong-dash/music.ts'
import {steerStick} from '../src/lib/stick.ts'
const note=(kind,time=1,lane=0,end)=>({kind,time,lane,end})
const make=notes=>new Match(notes,120,()=>{})
test('32/65ms edges and 75ms expiry',()=>{
  assert.deepEqual([-66,-65,-32,0,32,65,66].map(grade),['MISS','GREAT','PERFECT','PERFECT','PERFECT','GREAT','MISS'])
  const m=make([note('tap')]);m.update(1.075,420);assert.equal(m.hp,250)
  m.update(1.076,420);assert.equal(m.hp,225)
})
test('gemini uses distinct lanes within 35ms',()=>{
  for(const delta of [.035,.036]){
    const m=make([note('pair')]);m.press(0,.99,420);m.press(0,.991,420);assert.equal(m.index,0)
    m.press(1,.99+delta,420);assert.equal(m.perfect,Number(delta===.035))
  }
})
test('air snap, refresh, forced drop and both hazard directions',()=>{
  const m=make([note('saw',1,1),note('saw',1.2,0)])
  m.press(0,.58,420);assert.ok(m.y(.605,420)>1.84)
  m.press(0,.7,420);m.update(1,420);assert.ok(m.y(1.119,420)>1.84)
  m.press(1,1.13,420);assert.equal(m.y(1.13,420),-1.15)
  m.update(1.2,420);assert.equal(m.passes,2)
})
test('hold ticks survive frame stalls, early releases lose life',()=>{
  for(const end of [1.8,2.05]){
    const m=make([note('hold',1,0,2)])
    m.press(0,1,420);assert.equal(m.y(1.7,420),1.85);m.release(0,end,420)
    assert.equal(m.hp,end<2?225:250);assert.ok(m.best>=7)
  }
})
test('fever lasts 8s, zero health stops scoring',()=>{
  const m=make(Array.from({length:40},(_,i)=>note('tap',i)))
  for(let i=0;i<25;i++)m.press(0,i,420)
  assert.equal(m.feverEnd,32)
  m.update(41,420);assert.equal(m.hp,0);assert.equal(m.rank,'F');assert.equal(m.index,35)
})
for(const [i,s] of tracks.entries())for(const [j,l] of s.levels.entries()){
  test(s.name+' '+l+' can be perfected using timed inputs',()=>{
    const notes=chart(i,j),m=make(notes)
    for(const n of notes){
      const {time:t,lane:a}=n
      if(n.kind==='saw'){m.press(1-a,t-.1,420);m.update(t,420)}
      else if(n.kind==='mash'){
        for(let at=t;at<n.end;at+=.11)m.press(a,at,420)
        m.update(n.end,420)
      }else{
        m.press(a,t,420)
        if(n.kind==='pair')m.press(1-a,t+.01,420)
        if(n.kind==='hold')m.release(a,n.end,420)
      }
    }
    assert.equal(m.badge,'ALL PERFECT');assert.equal(m.accuracy,100)
  })
}
test('stick deadzone, axis, proportional travel and bounded diagonal',()=>{
  const pad={clientWidth:140,firstElementChild:{style:{},offsetWidth:68},getBoundingClientRect:()=>({left:0,top:0,width:140,height:140})}
  const stick=(x,y)=>steerStick(pad,x+70,y+70)
  assert.equal(stick(3,2).x,0);assert.equal(stick(48,3).z,0)
  assert.ok(stick(11,0).x>0&&stick(11,0).x<1)
  const {x,z}=stick(99,99);assert.ok(Math.abs(Math.hypot(x,z)-1)<1e-8)
})
