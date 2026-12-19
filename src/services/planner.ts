import type { Account, Cost, Entry, Item, Job, Level, Resource, Strategy, Village } from '../types'
import { entries, hall, keyFor } from '../utils/game'

export const strategies:Record<Strategy, [string,string]> = {
  offense: ['Offensive','Stärkt Helden, Armeelager und Labor. Markiere häufig genutzte Truppen mit hoher Priorität.'],
  defense: ['Defensive','Bevorzugt Verteidigungsanlagen und Fallen vor der Armee.'],
  economy: ['Wirtschaft','Verbessert zuerst die Lager, dann Produktion und wichtige Freischaltungen.'],
  max: ['Maxing','Holt zuerst den größten relativen Levelrückstand auf. Bei Gleichstand zählt die kürzere Dauer.'],
  rush: ['Strategic Rushing','Zieht neue Gebäude, wichtige Freischaltungen und Lager vor, um den nächsten Wechsel vorzubereiten.'],
  war: ['Clankrieg','Priorisiert Clanburg, Helden, Zauber und Schlüsselverteidigungen.'],
}

export const builderCount = (a:Account,v:Village)=>v==='home'?a.builders:a.baseBuilders
export const isHall = (item:Item)=>item.id==='town-hall'||item.id==='builder-builder-hall'
export const nextLevel = (e:Entry)=>Math.max(e.level+1,e.item.startLevel??1)
function nextStep(e:Entry):Level {
  const instance=e.level===0&&e.item.instances?.[e.index]
  return instance||e.item.levels[nextLevel(e)-1]
}
export function nextHall(a:Account,data:Item[],v:Village):Entry|undefined {
  const level=hall(a,v)
  const item=data.find(i=>i.village===v&&isHall(i))
  if(item?.levels[level])return {key:keyFor(item), item, index:0, level, max:level+1}
}

// Season boosts affect time and standard resources, never equipment ores.
export function discounted(e:Entry,pass:number):Level {
  const base=nextStep(e)
  const factor=1-pass/100
  const cost={...base.cost}
  for(const key of ['gold','elixir','dark'] as const) {
    if(cost[key])cost[key]=Math.round(cost[key]*factor)
  }
  return {...base, seconds:Math.round(base.seconds*factor), cost}
}

function score(e:Entry,a:Account) {
  const {id,category,kind,subtype}=e.item
  const hero=category==='heroes', lab=category==='lab'
  const military=/laboratory|army-camp|clan-castle|hero-hall|barracks|spell-factory/.test(id)
  const storage=id.includes('storage')
  const attack=hero?(id==='archer-queen'?98:95):military?90:lab?80:category==='pets'?75:
    kind==='offense'||category==='equipment'?65:30
  const scores = {
    offense:attack,
    defense:kind==='defense'?98:kind==='trap'?90:attack/2,
    economy:storage?100:kind==='economy'?95:military?86:attack/2,
    max:100*(1-e.level/e.max),
    rush:!e.level&&category==='buildings'?100:military?95:storage?90:attack/1.5,
    war:/clan-castle/.test(id)?100:hero?96:subtype==='spells'?90:
      /inferno|eagle-artillery|scattershot|monolith|air-defense/.test(id)?85:attack/1.4
  }
  const priority=a.priorities[e.key]??a.priorities[id]??0
  return priority*200+scores[a.strategy]-(category==='walls'&&a.strategy!=='max'?20:0)
}

type Ready = Map<string, {level:number,time:number}[]>
function register(ready:Ready,id:string,level:number,time:number) {
  const values=ready.get(id)??[]
  values.push({level,time})
  ready.set(id,values)
}

function initialLevels(list:Entry[]):Ready{
  const ready:Ready=new Map()
  for(const e of list)register(ready,e.item.id,e.level,0)
  return ready
}

function prerequisites(e:Entry,ready:Ready) {
  const required=nextStep(e).requires??{}
  return Object.entries(required).map(([id,level])=>{
    const time=Math.min(...(ready.get(id)??[]).filter(r=>r.level>=level).map(r=>r.time))
    return {id,level,time}
  })
}

export function choices(a:Account,data:Item[],v:Village,scheduled:Slot[]=[],includeHall=false) {
  const list=entries(a,data,v).filter(e=>!isHall(e.item))
  const th=nextHall(a,data,v)
  if(includeHall&&th)list.push(th)
  const ready=initialLevels(list)
  for(const slot of scheduled)register(ready,slot.entry.item.id,slot.job.to,slot.end)
  const reserved=new Set(a.jobs.map(j=>j.key))
  const names=new Map(data.map(i=>[i.id,i.name]))
  const label=(r:{id:string,level:number})=>(names.get(r.id)??r.id)+' '+r.level
  return list.filter(e=>e.level<e.max&&!reserved.has(e.key))
    .sort((a1,b)=>score(b,a)-score(a1,a)||nextStep(a1).seconds-nextStep(b).seconds)
    .map(entry=>{
      const needs=prerequisites(entry,ready)
      return {
        entry,
        missing:needs.filter(r=>!isFinite(r.time)).map(label),
        after:needs.filter(r=>isFinite(r.time)&&r.time>0).map(label)
      }
    })
}

export function recommend(a:Account,data:Item[],v:Village):Entry[] {
  return choices(a,data,v).filter(r=>!r.missing.length).map(r=>r.entry)
}

export function group(e:Entry) {
  if(e.item.category==='lab')return 'Labor'
  if(e.item.category==='pets')return 'Pets'
  if(!nextStep(e).seconds)return 'Sofort'
  return 'Bauarbeiter'
}

export function lanes(a:Account,v:Village){
  return [...Array.from({length:builderCount(a,v)},(_,i)=>'Bauarbeiter '+(i+1)),'Labor',...(v==='home'?['Pets']:[]),'Sofort']
}

// Fill each queue with one upcoming timed upgrade. Never auto-select a hall
// switch or fusion as both can change the set of available buildings.
export function nextRound(a:Account,v:Village,options:ReturnType<typeof choices>,slots:Slot[]) {
  const capacity:Record<string,number>={Bauarbeiter:builderCount(a,v),Labor:1,Pets:v==='home'?1:0}
  for(const s of slots){
    if(!s.job.started&&s.end>s.start)capacity[group(s.entry)]--
  }
  const result:Entry[]=[]
  for(const {entry,missing} of options){
    const lane=group(entry)
    if(capacity[lane]>0&&!missing.length&&!isHall(entry.item)&&nextStep(entry).seconds&&!nextStep(entry).merge?.length){
      capacity[lane]--
      result.push(entry)
    }
  }
  return result
}

export interface Slot {job:Job; entry:Entry; start:number; end:number; lane:string; after:string[]}

/**
 * Active jobs reserve actual remaining time. Queued upgrades follow user order
 * within a lane. A prerequisite can come later in the list, but must finish
 * first. Unresolvable jobs stay in the account and are shown separately in UI.
 */
export function plan(a:Account,data:Item[],v:Village,now=Date.now()):Slot[] {
  const list=entries(a,data,v)
  const th=nextHall(a,data,v)
  if(th)list.push(th)
  const byKey=new Map(list.map(e=>[e.key,e]))
  const names=new Map(data.map(i=>[i.id,i.name]))
  const ready=initialLevels(list)
  const availability=new Map(lanes(a,v).map(lane=>[lane,now]))
  const slots:Slot[]=[]
  const pending=a.jobs.flatMap(job=>{
    const entry=byKey.get(job.key)
    return entry&&entry.level<entry.max&&job.to===nextLevel(entry)?[{entry,job}]:[]
  }).sort((x,y)=>(x.job.started??Infinity)-(y.job.started??Infinity))
  while(pending.length){
    const index=pending.findIndex(({job,entry})=>job.started||prerequisites(entry,ready).every(r=>isFinite(r.time)))
    if(index<0)break
    const [{entry,job}]=pending.splice(index,1)
    const laneType=group(entry)
    const [lane,free]=Array.from(availability).filter(([l])=>l.startsWith(laneType)).sort((x,y)=>x[1]-y[1])[0]
    const needs=prerequisites(entry,ready)
    const after=job.started?[]:needs.filter(r=>r.time>0).map(r=>(names.get(r.id)??r.id)+' '+r.level)
    const start=job.started??Math.max(free,...needs.map(r=>r.time))
    const end=job.end??start+(job.magic==='none'?discounted(entry,a.pass).seconds*1000:0)
    availability.set(lane,Math.max(free,end))
    register(ready,entry.item.id,job.to,end)
    slots.push({entry,job,start,end,lane,after})
  }
  return slots
}

/** Aggregate all outstanding levels. Active jobs have been paid already.
 * Duration estimates assume continuous activity without farming or idle gaps.
 * Independent builder chains are assigned longest-first to the first free lane.
 */
export function totals(a:Account,data:Item[],v:Village,includeHall=false,now=Date.now()){
  const list=entries(a,data,v).filter(e=>!isHall(e.item))
  const th=nextHall(a,data,v)
  if(includeHall&&th)list.push(th)
  const jobs=new Map(a.jobs.map(j=>[j.key,j]))
  const cost:Cost={}
  const builders:number[]=[]
  let lab=0,pets=0,change=0
  for(const current of list){
    let seconds=0
    const queued=jobs.get(current.key)
    const job=queued?.to===nextLevel(current)?queued:undefined
    for(let level=current.level;level<current.max;){
      const entry={...current,level}
      level=nextLevel(entry)
      const active=job?.to===level?job:undefined
      if(active?.end){
        seconds+=Math.max(0,Math.ceil((active.end-now)/1000))
        continue
      }
      const step=discounted(entry,a.pass)
      if(active?.magic!=='hammer')for(const [res,value] of Object.entries(step.cost)){
        const key=res as Resource
        cost[key]=(cost[key]??0)+value
      }
      if(!active||active.magic==='none')seconds+=step.seconds
    }
    // In the maxing scenario a new hall starts after the current upgrades.
    // An already running hall timer remains a parallel builder job.
    if(isHall(current.item)&&!job?.started)change=seconds
    else if(current.item.category==='lab')lab+=seconds
    else if(current.item.category==='pets')pets+=seconds
    else if(seconds)builders.push(seconds)
  }
  const loads=Array<number>(builderCount(a,v)).fill(0)
  for(const seconds of builders.sort((x,y)=>y-x)){
    const index=loads.indexOf(Math.min(...loads))
    loads[index]+=seconds
  }
  const build=Math.max(...loads)
  return {cost,build,lab,pets,change,seconds:Math.max(build,lab,pets)+change}
}

export function remainingSeconds(a:Account,data:Item[],v:Village):number{
  return totals(a,data,v).seconds
}

export function magicOptions(a:Account,data:Item[],v:Village,books:number,hammers:number) {
  const options=choices(a,data,v,[],true).filter(r=>!r.missing.length).map(r=>r.entry)
  const worth=(cost:Cost)=>(cost.gold??0)+(cost.elixir??0)+(cost.dark??0)*100
  // Optimize time first. Among equally useful options favor expensive upgrades;
  // assign hammers to the largest resource totals within the selected set.
  return options.map(entry=>({entry,...discounted(entry,a.pass)}))
    .filter(x=>x.entry.level>0&&x.seconds>0)
    .sort((x,y)=>y.seconds-x.seconds||worth(y.cost)-worth(x.cost))
    .slice(0,books+hammers)
    .sort((x,y)=>worth(y.cost)-worth(x.cost))
    .map((x,i)=>({...x,magic:i<hammers?'hammer' as const:'book' as const}))
}
