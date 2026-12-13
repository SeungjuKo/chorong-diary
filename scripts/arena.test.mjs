import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, Vector3 as V } from 'three'
import { Arena } from '../src/arcade/arena.ts'

function setup(kind) {
  const calls={hit:0,block:0,parry:0,hurt:0,results:[]}
  const game=new Arena(new Group(),{
    hit(){calls.hit++},block(){calls.block++},parry(){calls.parry++},
    hurt(){calls.hurt++},finish(result){calls.results.push(result)},refresh(){}
  })
  if(kind)game.spawnEnemy(kind)
  return {game,calls,e:game.enemies[0]}
}

test('shield bounces frontal dash, requires rear dash or slam',()=>{
  const {game,calls,e}=setup('shield')
  const p=e.root.position.clone().add(e.dir)
  const s={p,dir:e.dir.clone().negate(),radius:1.2,id:1,kind:'dash'}
  assert.equal(game.strike(s),false)
  p.addScaledVector(e.dir,-2)
  assert.equal(game.strike(s),false)
  assert.equal(calls.block,1)
  assert.equal(game.strike({...s,id:2}),true)
  assert.equal(e.hp,0)
  game.spawnEnemy('shield')
  assert.equal(game.strike({...s,id:3,kind:'slam',p:e.root.position}),true)
})

test('rush direction freezes for 400 ms, contact parry stuns and exposes',()=>{
  const {game,calls,e}=setup('rush')
  const p=new V()
  while(e.state!=='lock')game.step(.01,p,0)
  const dir=e.dir.clone()
  for(let i=0;i<39;i++)game.step(.01,new V(1,0,1),0)
  assert.ok(e.laser.visible)
  assert.deepEqual(dir,e.dir)
  game.step(.01,p,0)
  assert.equal(e.state,'rush')
  while(e.root.position.length()>.79)game.step(.01,p,0)
  game.step(.01,p,.11)
  assert.ok(e.stun>0)
  assert.equal(calls.parry,1)
  assert.equal(game.hp,5)
  assert.ok(game.strike({p,dir:dir.negate(),kind:'peck',radius:1,id:1}))
})

test('single parry window only reflects once, at twice incoming speed',()=>{
  const {game,calls,e}=setup('gun')
  game.fire(e,0,4)
  game.fire(e,0,4)
  const p=e.root.position.clone().add(new V(0,0,.44))
  game.step(.01,p,.11)
  assert.equal(calls.parry,1)
  assert.equal(game.shots[0].v.z,-8)
  assert.equal(game.hp,5)
  game.step(.01,p,0)
  assert.equal(e.hp,0)
})

test('boss stagger, one hit per swing, victory fires once',()=>{
  const {game,calls,e}=setup('boss')
  game.wave=3
  const s={p:e.root.position,dir:new V(0,0,-1),kind:'dash',radius:1,id:0}
  for(let i=0;i<5;i++){
    s.id++
    assert.ok(game.strike(s))
    assert.equal(game.strike(s),false)
  }
  assert.equal(e.stun,3)
  game.hp=1
  game.fire(e,0,4)
  game.shots[0].mesh.position.set(0,.75,0)
  while(e.hp&&s.id<30){s.id++;game.strike(s)}
  game.step(.01,new V(),0)
  game.step(.01,new V(),0)
  assert.deepEqual(calls.results,[true])
})

test('idle defense ends after five hits',()=>{
  const {game,calls}=setup()
  for(let i=0;i<2500;i++)game.step(.01,new V(),0)
  assert.equal(game.hp,0)
  assert.equal(calls.hurt,5)
  assert.deepEqual(calls.results,[false])
})

test('basket shares HP and invulnerability with player',()=>{
  const {game,calls,e}=setup('shield')
  e.root.position.set(0,0,.9)
  game.step(.01,new V(),0)
  assert.equal(game.hp,4)
  game.hurt(new V(),'앗!')
  assert.equal(calls.hurt,1)
  assert.equal(e.hp,0)
})

test('jumping clears the bomb ring, staying grounded takes one hit',()=>{
  for(const height of [0,1]){
    const {game,e}=setup('bomb')
    const p=new V(0,height,0)
    while(e.state!=='recover')game.step(.01,p,0)
    for(let i=0;i<150;i++)game.step(.01,p,0)
    assert.equal(game.hp,height?5:4)
  }
})

test('auto aim stays inside four units and 45 degrees',()=>{
  const {game,e}=setup('gun')
  const dir=new V(0,0,1),p=new V()
  e.root.position.set(0,0,4.1)
  game.spawnEnemy('shield')
  game.enemies[1].root.position.set(1.1,0,1)
  game.aim(p,dir)
  assert.deepEqual(dir,new V(0,0,1))
  e.root.position.set(1,0,1)
  game.aim(p,dir)
  assert.deepEqual(dir,e.root.position.clone().normalize())
})

test('all waves advance to boss and finish without leftover hazards',()=>{
  const {game,calls}=setup()
  const p=new V()
  let id=0
  for(let i=0;i<7500&&!game.done;i++){
    game.step(.01,p,0)
    if(i%32===0)game.strike({p,dir:new V(0,0,-1),kind:'slam',radius:6,id:++id})
  }
  assert.deepEqual(calls.results,[true])
  assert.ok(game.time>45)
  assert.ok(game.shots.length>0)
  assert.ok(game.shots.every(shot=>!shot.mesh.visible))
})
