import {test} from 'node:test'
import assert from 'node:assert/strict'
import {closet,orderFor,purchase,spent,bare,price} from '../src/arcade/closet.ts'

test('existing bird wardrobe survives independent pepper purchases and reloads',async()=>{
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
  assert.equal(await purchase(looks,0),true)
  const saved=closet()
  assert.equal(spent(saved.owned),price(0)+price(17))
  assert.deepEqual(saved.looks,looks)
  saved.looks.big=bare()
  assert.equal(await purchase(saved.looks,0),true)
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

test('shirts follow each dog’s chest and leave the hindquarters uncovered',()=>{
  for(const big of [true,false]){
    const dog=makePepper(big)
    const radius=big?16:13
    const span=big?20:17
    for(let i=0;i<8;i++){
      const look=bare()
      look[4]=i*10
      dog.wardrobe.dress(look)
      let box
      dog.root.traverse(o=>{
        if(!o.userData.accessory)return
        o.geometry.computeBoundingBox()
        box=o.geometry.boundingBox
      })
      assert.ok(box.max.x>=radius&&box.max.x<radius+3)
      assert.ok(box.min.z> -span-5)
      assert.ok(box.max.z>=span+(big?15:12))
    }
  }
})
