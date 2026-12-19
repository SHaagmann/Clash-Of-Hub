import test from 'node:test'
import assert from 'node:assert/strict'
import {openCredential,sealCredential,tokenOf} from '../src/services/credentials'

test('credentials are encrypted, independently bound to village ID and tag and survive structured clone',async()=>{
  const a={id:'a',tag:'#2PP'}, b={id:'b',tag:'#28G'}
  const first=structuredClone(await sealCredential(a,' Bearer one.local.key '))
  const second=structuredClone(await sealCredential(b,'two.local.key'))
  assert.equal(first.key.extractable,false)
  assert.ok(!JSON.stringify(first).includes('one.local.key'))
  assert.equal(await openCredential(a,first),'one.local.key')
  assert.equal(await openCredential(b,second),'two.local.key')
  await assert.rejects(openCredential(a,second))
  await assert.rejects(openCredential({...a,tag:b.tag},first))
  await assert.rejects(openCredential({...a,demo:true},first))
  await assert.rejects(openCredential(a,undefined))
})

test('key input supports bearer prefix and rejects invalid header content',()=>{
  assert.equal(tokenOf(' bearer  abc.def-1_GH '),'abc.def-1_GH')
  for(const key of ['','Bearer ','test\nvalue','not a key','a'.repeat(8193)])assert.throws(()=>tokenOf(key))
})
