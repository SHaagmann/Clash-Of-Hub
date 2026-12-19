import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import {newAccount} from '../src/services/accounts'
import {demo,prepareAccount} from '../src/services/state'
import {builderCount,choices,discounted,nextRound,plan,recommend,totals} from '../src/services/planner'
import {entries,summary} from '../src/utils/game'
import type {Item,Job} from '../src/types'

const data:Item[]=JSON.parse(readFileSync('public/gamedata/v1.json','utf8'))

test('Dorfkatalog deckt beide Dörfer und alle Ausbaustufen ab',()=>{
  const keys=new Set(data.map(item=>item.id))
  assert.equal(keys.size,data.length)
  for(const item of data){
    assert.ok(existsSync('public/assets/'+item.id+'.webp'),item.id)
    for(const level of item.levels){
      assert.ok(level.seconds>=0)
      for(const id of Object.keys(level.requires??{})) assert.ok(keys.has(id),id)
    }
  }
  for(const v of ['home','builder'] as const){
    const ceiling=v==='home'?19:10
    for(let n=1;n<=ceiling;n++){
      const a=prepareAccount({...newAccount('Test',n),bh:Math.min(10,n)},data)
      const list=entries(a,data,v)
      assert.ok(list.length)
      assert.ok(Number.isFinite(totals(a,data,v,true).seconds))
      for(const e of list)a.levels[e.key]=e.max
      assert.equal(summary(entries(a,data,v)).percent,100)
      assert.equal(totals(a,data,v).seconds,0)
      assert.equal(recommend(a,data,v).length,0)
    }
  }
})

test('Die Empfehlungen benutzen echte Kosten und die Synchronisierung entfernt erledigte Aufgaben',()=>{
  const a=demo(data).accounts[0]
  const e=recommend(a,data,'home')[0]
  assert.equal(e.item.id,'archer-queen')
  assert.equal(e.level,85)
  assert.equal(discounted(e,0).seconds,6*86400)
  assert.equal(discounted(e,0).cost.dark,215000)
  assert.equal(discounted(e,20).cost.dark,172000)
  const job:Job={key:e.key,id:'test',magic:'none',to:86}
  const before=prepareAccount({...a,jobs:[...a.jobs,job]},data,a)
  assert.ok(plan(before,data,'home').some(s=>s.job.id==='test'))
  const after=prepareAccount({...before,levels:{...before.levels,[e.key]:86}},data,before)
  assert.ok(!after.jobs.some(j=>j.id===job.id))
  assert.deepEqual(after.history.at(-1)?.changes,['Bogenschützen-Königin · 85 → 86'])
  assert.equal(summary(entries(a,data,'home')).open-summary(entries(after,data,'home')).open,1)
})

test('Die automatische Planung belegt keine Warteschlange doppelt',()=>{
  const a=demo(data).accounts[0]
  for(const v of ['home','builder'] as const){
    const slots=plan(a,data,v)
    const batch=nextRound(a,v,choices(a,data,v,slots,true),slots)
    assert.ok(batch.length>0&&batch.length<=builderCount(a,v)+(v==='home'?2:1))
    assert.equal(new Set(batch.map(e=>e.key)).size,batch.length)
    const jobs:Job[]=batch.map(e=>({id:e.key,key:e.key,magic:'none',to:e.level+1}))
    const planned=plan({...a,jobs:[...a.jobs,...jobs]},data,v)
    assert.equal(planned.length,slots.length+batch.length)
    const last=new Map<string,number>()
    for(const s of planned){
      assert.ok(s.start>=(last.get(s.lane)??0))
      last.set(s.lane,s.end)
    }
  }
})

test('Massenänderungen werden gebündelt und das Teil-Limit der Mauern wird eingehalten',()=>{
  const a=prepareAccount(newAccount('Test',19),data)
  const levels={...a.levels}
  for(let i=0;i<350;i++)levels['wall:'+i]=20
  const b=prepareAccount({...a,levels},data,a)
  const walls=entries(b,data,'home').filter(e=>e.item.category==='walls')
  assert.equal(walls.filter(e=>e.level===20).length,150)
  assert.equal(walls.filter(e=>e.level===19).length,200)
  assert.equal(b.history.at(-1)?.changes.length,2)
})
