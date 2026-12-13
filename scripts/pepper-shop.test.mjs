import {test} from 'node:test'
import assert from 'node:assert/strict'
import {closet,orderFor,purchase,spent,bare,price} from '../src/arcade/closet.ts'

test('existing bird wardrobe survives independent pepper purchases and reloads',()=>{
  const data=new Map([['chorong-closet-v1',JSON.stringify({owned:[0],look:[3]})]])
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)
  }})
  const {owned,looks}=closet()
  assert.equal(looks.bird[0],3)
  assert.deepEqual(looks.big,bare())
  looks.big[0]=4
  looks.big[2]=11
  looks.small[2]=19
  assert.deepEqual(orderFor(looks,owned),[17])
  assert.deepEqual(closet().looks.small,bare())
  assert.equal(purchase(looks,0),true)
  const saved=closet()
  assert.equal(spent(saved.owned),price(0)+price(17))
  assert.deepEqual(saved.looks,looks)
  saved.looks.big=bare()
  assert.equal(purchase(saved.looks,0),true)
  assert.equal(closet().looks.small[2],19)
  assert.equal(closet().look[0],3)
  assert.deepEqual(orderFor(looks,closet().owned),[])
  delete globalThis.localStorage
})

import {makePepper} from '../src/three/pepper.ts'
import {Box3} from 'three'
for(const big of [true,false])test((big?'big':'small')+' pepper wears all styles on animated joints',()=>{
  const dog=makePepper(big)
  for(let n=0;n<8;n++){
    dog.wardrobe.dress(bare().map((_,i)=>n*10+i))
    dog.animate(n,.45,false,{jump:.2,tilt:.4})
    const bounds=new Box3().setFromObject(dog.root)
    assert.ok(Number.isFinite(bounds.max.y)&&bounds.max.y<180)
    dog.wardrobe.dress(bare())
    dog.root.traverse(o=>assert.ok(!o.userData.accessory))
  }
  const feet=bare()
  feet[7]=0
  dog.wardrobe.dress(feet)
  const joints=new Set()
  dog.root.traverse(o=>{if(o.userData.accessory)joints.add(o.parent.parent)})
  assert.equal(joints.size,4)
})
