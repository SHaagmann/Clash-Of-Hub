import type {Account, Category, Entry, Item, Resource, Village} from '../types'

export const categories:Record<Category,string>={buildings:'Gebäude',walls:'Mauern',heroes:'Helden',lab:'Labor',pets:'Pets',equipment:'Ausrüstung'}
export const resources:Record<Resource,string>={gold:'Gold',elixir:'Elixier',dark:'Dunkles Elixier',shiny:'Glänzendes Erz',glowy:'Leuchtendes Erz',starry:'Sternenerz'}
export const fmt=(n:number)=>Math.round(n).toLocaleString('de-DE')
export const percent=(n:number,total:number)=>total>0?Math.min(n<total?99:100,Math.round(100*n/total)):0
export const hall=(a:Account,v:Village)=>v==='home'?a.th:a.bh
export const keyFor=(item:Item,index=0)=>item.id+':'+index
export function maxLevel(item:Item,th:number){return item.levels.filter(l=>l.th<=th).length}
export function entries(a:Account,data:Item[],v:Village,th=hall(a,v)):Entry[]{
  return data.filter(item=>item.village===v).flatMap(item=>{
    const cap=maxLevel(item,th)
    if(!cap)return []
    const count=item.counts[th]??0
    // A partial wall release applies to the most advanced existing pieces.
    const limit=item.levels[cap-1].count
    const eligible=limit&&limit<count?new Set(Array.from({length:count},(_,i)=>i)
      .sort((i,j)=>(a.levels[keyFor(item,j)]??0)-(a.levels[keyFor(item,i)]??0)).slice(0,limit)):null
    return Array.from({length:count},(_,index)=>{
      const max=eligible&&!eligible.has(index)?cap-1:cap
      const key=keyFor(item,index)
      const specific=item.instances?.[index]
      return {key,item:specific?{...item,levels:[specific]}:item,index,level:Math.min(a.levels[key]??0,max),max}
    })
  })
}
export function summary(list:Entry[]){
  const done=list.reduce((s,e)=>s+e.level,0),total=list.reduce((s,e)=>s+e.max,0)
  return {percent:percent(done,total),done,total,open:total-done}
}
export const duration=(seconds:number)=>{
  const m=Math.ceil(Math.max(seconds,0)/60),h=Math.floor(m/60),d=Math.floor(h/24)
  return d?d+' T'+(h%24?' '+h%24+' Std.':''):h?h+' Std.'+(m%60?' '+m%60+' Min.':''):m+' Min.'
}
