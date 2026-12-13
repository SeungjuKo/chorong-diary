import {Judge} from '../src/arcade/judge.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {Sports} from '../src/arcade/sports.ts'
import {Puzzles} from '../src/arcade/puzzles.ts'
import {Comet} from '../src/arcade/comet.ts'
import {Course} from '../src/arcade/course.ts'
import {games,help,goals,readBook,trophies} from '../src/arcade/records.ts'
const V=Vector3
function setup(i){
  const stage=new Group(),p=new V(0,0,2.2),v=new V(),finished=[],points=[]
  const hooks={hit:(_p,_msg,n)=>points.push(n),hurt(){},block(){},refresh(){},parry(){},finish:r=>finished.push(r)}
  const game=i===1?new Course(stage,hooks):i===10?new Comet(stage,hooks):i<7?new Sports(i,stage,hooks):new Puzzles(i,stage,hooks)
  let id=0
  const strike=(kind='peck')=>game.strike({kind,p,id:++id,dir:new V(0,0,-1),radius:1.22})
  function play(seconds){
    for(let t=0;t<seconds&&!finished.length;t+=.005)game.step(.005,p,v)
  }
  return {game,p,v,finished,points,strike,play}
}
test('legacy highest scores, volume and rewards migrate',()=>{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>JSON.stringify({best:[0,1200,2000,3000],volume:0,seeds:87})}})
  const b=readBook()
  assert.equal(b.best.length,games.length)
  assert.deepEqual(b.best.slice(1,4),[1200,2000,3000])
  assert.equal(trophies(b).filter(Boolean).length,3)
  assert.equal(b.seeds,87);assert.equal(b.volume,0)
  assert.equal(help.length,games.length);assert.equal(goals.length,games.length)
  delete globalThis.localStorage
})
test('twelve gates lead to finish and checkpoint restores the next gate',()=>{
  const {game,p,v,finished}=setup(1)
  for(let i=0;i<12;i++){
    if(i===2){p.y=-5;game.step(.005,p,v);assert.equal(game.next,2)}
    p.copy(game.gates[i].obj.position);p.y-=.75
    game.step(.005,p,v)
  }
  assert.deepEqual(finished,[true])
})
test('hockey goal at either end, first to three',()=>{
  for(const win of [true,false]){
    const {game,play,finished}=setup(4)
    for(let i=0;i<3;i++){
      game.b.set(1.52,.26,win?-3.29:4.09);game.serve=0
      game.speed.z=win?-6:6;play(.02)
    }
    assert.deepEqual(finished,[win])
  }
})
test('golf reaches all three cups from actual tee shots',()=>{
  const {game,p,strike,play,finished}=setup(5)
  for(let i=0;i<15&&!finished.length;i++){
    p.copy(game.b);p.z+=.6
    assert.ok(strike())
    play(2)
  }
  assert.deepEqual(finished,[true])
})
test('block breaker launch removes bricks, three misses end the run',()=>{
  const {game,play,strike,finished}=setup(6)
  assert.ok(strike());play(.5)
  assert.ok(game.left<18)
  for(let i=0;i<3;i++){game.b.z=4.2;game.speed.z=1;play(.01)}
  assert.deepEqual(finished,[false])
})
test('memory pads lock during playback then accept the complete sequence',()=>{
  const {game,p,play,strike,finished,points}=setup(7)
  for(let i=0;i<5;i++){
    assert.ok(!strike())
    play(-game.time+.1)
    for(const k of game.sequence){p.copy(game.pads[k].root.position);assert.ok(strike())}
  }
  assert.equal(points.length,20);assert.deepEqual(finished,[true])
})
test('match all twelve symbols, cannot hover through a check',()=>{
  for(const win of [true,false]){
    const {game,p,play,finished}=setup(8)
    for(let i=0;i<12&&!finished.length;i++){
      p.copy(game.pads.find(t=>t.k===game.target).root.position);p.y=win?0:2
      play(game.left+.01)
    }
    assert.deepEqual(finished,[win])
  }
})
test('maze blocks walls, delivers four packages and times out',()=>{
  const {game,p,play,finished}=setup(9)
  p.set(-1.4,0,2);play(.01);p.x=-.6;play(.01);assert.ok(p.x<=-.66)
  for(let i=0;i<4;i++){
    p.copy(game.route.gift.position);play(.01)
    p.copy(game.route.mail.position);play(.01)
  }
  assert.deepEqual(finished,[true])
  const failed=setup(9);failed.play(66);assert.deepEqual(failed.finished,[false])
})
test('comet fan cooldown, two formations, boss and time limit',()=>{
  const {game,p,finished}=setup(10)
  assert.ok(game.fan(p));assert.ok(!game.fan(p))
  for(let i=0;i<15000&&!finished.length;i++){
    const e=game.enemies.find(e=>e.hp)
    p.x=e.obj.position.x
    game.evade=.1
    game.fan(p);game.step(.005,p)
  }
  assert.deepEqual(finished,[true])
  const failed=setup(10);failed.p.x=-5.5;failed.play(76);assert.deepEqual(failed.finished,[false])
})

test('maze starting point stays outside the moving spikes',()=>{
  const {p,game,play}=setup(9)
  p.set(-2.65,0,3.18)
  play(4)
  assert.ok(Math.abs(game.left-61)<.01)
})

test('missing a hold costs life once, but misses both endpoints',()=>{
  const judge=new Judge([{lane:0,time:1,end:2}],()=>{})
  judge.expire(0,1.1)
  judge.expire(0,2.1)
  assert.equal(judge.life,85)
  assert.equal(judge.counts[3],2)
  assert.equal(judge.accuracy,0)
})
