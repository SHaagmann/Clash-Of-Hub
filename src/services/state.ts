import type {Account, Item, Snapshot, State, Village} from '../types'
import { entries, hall, summary } from '../utils/game'
import { isHall, nextHall, nextLevel } from './planner'
import { newAccount } from './accounts'

const villages=['home','builder'] as const
const trophies=(a:Account,v:Village)=>v==='home'?a.trophies:a.builderTrophies

export function prepareAccount(account:Account, data:Item[], previous?:Account, now=Date.now()):Account {
  if(previous===account)return account
  const a={...account,levels:{...account.levels},history:[...account.history]}
  const possible=new Map<string,number>()
  for(const village of villages){
    const th=hall(a,village)
    if(!th)continue
    const list=entries(a,data,village)
    const changes:string[]=[]
    const walls=new Map<string,number>()
    for(const entry of list){
      const {item,key,index,max}=entry
      const first=item.levels[0]
      if(isHall(item)) entry.level=th
      else if(a.levels[key]===undefined && !first.seconds && !Object.keys(first.cost).length
        && !first.requires && item.category!=='equipment'){
        entry.level=Math.min(max,item.startLevel??1)
      }
      if(entry.level || a.levels[key]!==undefined)a.levels[key]=entry.level
      if(entry.level<max)possible.set(key,nextLevel(entry))
      const before=previous?.levels[key]??0
      if(previous&&before!==entry.level){
        const label=item.name+((item.counts[th]??0)>1?' #'+(index+1):'')
        const transition=' · '+before+' → '+entry.level
        if(item.category==='walls'){
          const row=item.name+transition
          walls.set(row,(walls.get(row)??0)+1)
        }else changes.push(label+transition)
      }
    }
    for(const [row,count] of walls)changes.push(count+' × '+row)
    const next=nextHall(a,data,village)
    if(next)possible.set(next.key,th+1)
    const {open,percent}=summary(list)
    const stats:Snapshot={village,at:now,open,percent,th,trophies:trophies(a,village),changes}
    const last=a.history.findLast(s=>s.village===village)
    if(!last||changes.length||last.open!==open||last.th!==th||last.trophies!==stats.trophies){
      a.history.push(stats)
    }
  }
  // An import can advance a level while an older upgrade is still scheduled.
  a.jobs=a.jobs.filter(job=>possible.get(job.key)===job.to)
  return a
}

export function mergeState(before:State,patch:Partial<State>,data:Item[]):State{
  const result={...before,...patch}
  if(patch.accounts){
    result.accounts=patch.accounts.map(a=>{
      const old=before.accounts.find(b=>b.id===a.id)
      // Backup restore provides its own history. Preserve it as the source of truth.
      return prepareAccount(a,data,old?.history===a.history?old:undefined)
    })
  }
  if(!result.accounts.find(a=>a.id===result.active)?.bh)result.village='home'
  return result
}

export function demo(data:Item[],now=Date.now()):State {
  const account:Account={...newAccount('ShadowKing',15),demo:true,bh:9,trophies:4285,
    builderTrophies:3080,clan:'Nightfall',donations:1260,received:780,builders:6,baseBuilders:2}
  const targets={buildings:.78,walls:.72,heroes:.84,lab:.91,pets:.71,equipment:.75}
  const fixed:Record<string,number>={
    'archer-queen':85,'barbarian-king':80,'grand-warden':60,'royal-champion':35,
    'hero-hall':9,laboratory:13,'pet-house':8,blacksmith:8,barracks:17,
    'dark-barracks':12,'clan-castle':10,'spell-factory':8,'dark-spell-factory':8,
    'inferno-tower':8,'army-camp':11,cannon:20,'x-bow':9,dragon:9
  }
  for(const v of villages){
    entries(account,data,v).forEach(({item,max,key},i)=>{
      const ratio=targets[item.category]+((i*13)%11-5)*.03
      const value=fixed[item.id]??Math.round(max*ratio)
      account.levels[key]=Math.min(max,Math.max(value,item.startLevel??1))
    })
  }
  const active=['inferno-tower:0','army-camp:0','cannon:0','x-bow:0','dragon:0']
  for(const e of entries(account,data,'home')){
    const i=active.indexOf(e.key)
    if(i<0||e.level===e.max)continue
    const ms=e.item.levels[e.level].seconds*1000
    if(ms>0)account.jobs.push({key:e.key,id:crypto.randomUUID(),to:e.level+1,
      started:now-Math.round(ms*(.85-i*.13)),end:now+Math.round(ms*(.15+i*.13)),magic:'none'})
  }
  const a=prepareAccount(account,data,undefined,now)
  const history:Snapshot[]=[]
  const totals={home:summary(entries(a,data,'home')).total,builder:summary(entries(a,data,'builder')).total}
  for(let i=84;i>0;i--){
    const diff=Math.floor(i*.38+Math.sin(i/2))
    for(const point of a.history){
      const percent=Math.max(0,point.percent-diff)
      const total=totals[point.village]
      history.push({...point,at:now-i*86400000,trophies:point.trophies-i*8+Math.round(24*Math.sin(i)),percent,
        open:Math.round(total*(1-percent/100)),changes:[]})
    }
  }
  a.history=[...history,...a.history]
  return {accounts:[a],active:a.id,village:'home',proxy:'',notify:false}
}
