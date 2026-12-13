import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Judge,grade} from '../src/arcade/judge.ts'
import {songs} from '../src/arcade/songs.ts'
import {approach,moveSpeed,bufferTime} from '../src/arcade/motion.ts'

test('inclusive timing boundaries in both directions',()=>{
  for(const sign of [-1,1])
    assert.deepEqual([32,32.001,62,62.001,95,95.001].map(t=>grade(t*sign)),[0,1,1,2,2,3])
})
for(const song of songs)test(song.name+' simultaneous heads and releases',()=>{
  const j=new Judge(song.notes,()=>{})
  const events=song.notes.flatMap(n=>n.end==null?[[n.time,n.lane,true]]:[[n.time,n.lane,true],[n.end,n.lane,false]])
  for(const [time,lane,down] of events.sort((a,b)=>a[0]-b[0]))j.input(lane,down,time)
  assert.equal(j.maxCombo,events.length)
  assert.equal(j.rank,'S+')
  assert.equal(j.badge,'ALL PERFECT')
  assert.equal(j.accuracy,100)
})
test('hold regrip does not rejudge head, release graded separately',()=>{
  for(const [end,g] of [[1.8,3],[1.95,1],[2.08,2],[2.096,3]]){
    const grades=[]
    const j=new Judge([{lane:2,time:1,end:2}],(_,g)=>grades.push(g))
    j.input(2,true,1)
    j.input(2,true,1.5)
    j.input(2,false,end)
    assert.deepEqual(grades,[0,g])
    assert.equal(j.badge,g===1?'FULL COMBO':'')
  }
})
test('empty hits drain life and fail',()=>{
  const j=new Judge([{lane:0,time:1}],()=>{})
  for(let i=0;i<8;i++)j.input(1,true,i*.1)
  assert.equal(j.life,0)
  assert.equal(j.rank,'F')
})
test('35 ms acceleration, snap reversal, 25 ms brake',()=>{
  let v=0
  for(let i=0;i<7;i++)v=approach(v,moveSpeed,.005)
  assert.equal(v,moveSpeed)
  v=approach(v,-moveSpeed,.005)
  assert.equal(v,-moveSpeed)
  for(let i=0;i<5;i++)v=approach(v,0,.005)
  assert.ok(Math.abs(v)<1e-8)
  assert.equal(bufferTime,.13)
})
