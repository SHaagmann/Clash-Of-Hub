import { test } from 'node:test'
import assert from 'node:assert/strict'
import { choices, discounted, magicOptions, nextHall, nextLevel, plan, recommend, totals } from '../src/services/planner'
import type { Account, Item, Job } from '../src/types'

function item(id:string, seconds:number, category:Item['category']='buildings', kind:Item['kind']='defense'):Item {
  return {id,name:id,api:id,category,kind,village:'home',counts:[0,1,1],
    levels:[{th:1,cost:{},seconds:0},{th:1,cost:{gold:seconds*2},seconds}]}
}
const queen=item('archer-queen',120,'heroes','offense')
const cannon=item('cannon',80)
const lab=item('laboratory',40,'buildings','offense')
const pet=item('unicorn',50,'pets','offense')
const archer=item('archer',70,'lab','offense')
archer.levels[1].requires={laboratory:2}
const barb=item('barbarian',40,'lab','offense')
const hall=item('town-hall',180)
hall.levels[1].th=2
const ore=item('gauntlet',0,'equipment','offense')
ore.levels[1].cost={shiny:50,glowy:10,starry:5}
const data=[queen,cannon,pet,lab,archer,barb,hall,ore]
const user:Account={id:'a',name:'Alex',tag:'',clan:'',donations:0,received:0,trophies:0,builderTrophies:0,achievements:[],autoSync:false,
  th:1,bh:1,builders:2,baseBuilders:1,pass:0,strategy:'offense',priorities:{},jobs:[],history:[],
  levels:Object.fromEntries(data.map(i=>[i.id+':0',1]))}
const job=(it:Item,extra?:Partial<Job>):Job=>({id:it.id,key:it.id+':0',to:2,magic:'none',...extra})

test('Strategie, individuelle Priorität, belegte und gesperrte Upgrades',()=>{
  const first=(patch:Partial<Account>)=>recommend({...user,...patch},data,'home')[0]?.item.id
  assert.equal(first({}),queen.id)
  assert.equal(first({strategy:'defense'}),cannon.id)
  assert.equal(first({priorities:{'unicorn:0':1}}),pet.id)
  assert.equal(first({jobs:[job(queen)]}),lab.id)
  assert.deepEqual(choices(user,data,'home').find(o=>o.entry.item===archer)?.missing,['laboratory 2'])
})

test('Bauarbeiter, Labor und Pets laufen parallel. Abhängige Forschung wartet auch bei vertauschter Reihenfolge.',()=>{
  const now=1000
  const jobs=[job(archer),job(lab),job(queen),job(cannon),job(pet),job(barb)]
  const slots=plan({...user,jobs},data,'home',now)
  const slot=(id:string)=>slots.find(s=>s.job.id===id)!
  assert.equal(slot('unicorn').start,now)
  assert.equal(slot('archer').start,now+40000)
  assert.equal(slot('barbarian').start,slot('archer').end)
  assert.equal(slot('archer-queen').start,now)
  assert.equal(slot('cannon').start,slot('laboratory').end)
  assert.equal(plan({...user,jobs:[job(archer)]},data,'home').length,0)
})

test('Laufende Timer reservieren Plätze vor geplanten Jobs und sind bereits bezahlt',()=>{
  const now=10000, end=now+20000
  const a={...user,builders:1,pass:20,jobs:[job(cannon),job(queen,{started:1,end})]}
  const slots=plan(a,data,'home',now)
  assert.equal(slots[1].start,end)
  assert.equal(slots[1].end,end+64000)
  const result=totals(a,[cannon,queen],'home',false,now)
  assert.equal(result.cost.gold,128)
  assert.equal(result.seconds,84)
})

test('Bücher sparen Zeit, Hämmer zusätzlich Kosten, Erze bleiben vom Pass unberührt',()=>{
  const a={...user,pass:20,jobs:[job(queen,{magic:'hammer'}),job(cannon,{magic:'book'})]}
  const result=totals(a,[queen,cannon,ore],'home')
  assert.deepEqual(result.cost,{gold:128,shiny:50,glowy:10,starry:5})
  assert.equal(result.seconds,0)
  assert.deepEqual(magicOptions(user,[queen,cannon,pet],'home',1,1).map(o=>[o.entry.item.id,o.magic]),
    [[queen.id,'hammer'],[cannon.id,'book']])
})

test('Rathaus ist optional und wird beim Wechsel genau einmal gezählt',()=>{
  const th=nextHall(user,data,'home')!
  assert.equal(nextLevel(th),2)
  assert.equal(discounted(th,10).seconds,162)
  assert.equal(totals(user,[hall],'home').seconds,0)
  assert.equal(totals(user,[hall],'home',true).cost.gold,360)
  assert.equal(nextHall({...user,th:2},data,'home'),undefined)
})

test('Bauarbeiterbasis hat eigene Warteschlangen, auch bei Einstieg über Level 1',()=>{
  const starter={...item('builder-bomber',70,'lab'),village:'builder' as const,startLevel:2}
  const a={...user,jobs:[job(starter),job(cannon)]}
  const slots=plan(a,[starter,cannon],'builder',1)
  assert.equal(slots.length,1)
  assert.equal(slots[0].end,70001)
  assert.equal(totals(a,[starter,cannon],'builder').seconds,70)
})
