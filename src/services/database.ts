import Dexie, {type Table} from 'dexie'
import type {State, Item} from '../types'
import {demo} from './state'

interface Row {state:State; revision:number}
const db=new Dexie('ClashHub')
db.version(1).stores({profiles:'',notices:''})
const profiles:Table<Row,string>=db.table('profiles')
let revision=0
let pending:State|undefined
let outstanding=0
const draftKey='ClashHub:pending'

// Only keep a short-lived recovery copy if a reload races an IndexedDB commit.
// It belongs to this tab and cannot supersede a newer revision in another tab.
if(typeof window!=='undefined')window.addEventListener('pagehide',()=>{
  if(pending){
    try{
      sessionStorage.setItem(draftKey,JSON.stringify({state:pending,revision,through:revision+outstanding}))
    }catch{ /* Storage may be disabled or full. The write is still in flight. */ }
  }
})

export async function load(data:Item[]):Promise<State> {
  let draft:(Row & {through:number})|undefined
  try{
    draft=JSON.parse(sessionStorage.getItem(draftKey)??'null')
  }catch{ /* IndexedDB is independent of session storage. */ }
  const row=await db.transaction('rw',profiles,async()=>{
    const current=await profiles.get('local')
    if(current){
      if(draft && current.revision===draft.revision && draft.through>current.revision){
        const recovered={state:draft.state,revision:current.revision+1}
        await profiles.put(recovered,'local')
        return recovered
      }
      return current
    }
    const initial={state:demo(data),revision:0}
    await profiles.put(initial,'local')
    return initial
  })
  if(draft)sessionStorage.removeItem(draftKey)
  revision=row.revision
  return row.state
}

export function store(state:State) {
  pending=state
  outstanding++
  return db.transaction('rw',profiles,async()=>{
    const row=await profiles.get('local')
    if(row?.revision!==revision)throw Error('Daten in anderem Tab geändert. Zum Fortfahren bitte neu laden.')
    await profiles.put({state,revision:revision+1},'local')
  }).then(()=>{
    revision++
  }).finally(()=>{
    outstanding--
    if(pending===state)pending=undefined
  })
}

export async function checkNotifications(state:State,data:Item[]){
  if(!state.notify||!('Notification' in window)||Notification.permission!=='granted')return
  for(const a of state.accounts){
    for(const job of a.jobs){
      if(!job.end||job.end>Date.now())continue
      const tag=job.id+'-'+job.end
      const table=db.table('notices')
      const first=await db.transaction('rw',table,async()=>{
        if(await table.get(tag))return false
        await table.add(true,tag)
        return true
      })
      if(!first)continue
      const item=data.find(i=>i.id===job.key.split(':')[0])
      const options={tag,body:(item?.name??'Upgrade')+' auf Level '+job.to+' ist fertig.',icon:'./icon-192.png'}
      const title='ClashHub · '+a.name
      const sw=await navigator.serviceWorker?.getRegistration()
      if(sw)await sw.showNotification(title,options)
      else new Notification(title,options)
    }
  }
}
