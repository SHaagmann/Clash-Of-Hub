import Dexie, {type Table} from 'dexie'
import type {Account, State, Item} from '../types'
import {demo} from './state'
import {openCredential, type LocalCredential} from './credentials'

interface Row {state:State; revision:number}
const db=new Dexie('ClashHub')
db.version(1).stores({profiles:'',notices:''})
db.version(2).stores({credentials:'[id+tag]'})
const profiles:Table<Row,string>=db.table('profiles')
const credentials:Table<LocalCredential,[string,string]>=db.table('credentials')
let revision=0
let pending:State|undefined
let outstanding=0
const draftKey='ClashHub:pending'

export async function readToken(account:Account){
  return openCredential(account,await credentials.get([account.id,account.tag]))
}

// A deleted account, a changed tag or a restored backup must never silently
// acquire a credential. Remove unused records in the same commit as the profile.
async function reconcile(state:State){
  const existing=new Map((await credentials.toCollection().primaryKeys()).map(key=>[JSON.stringify(key),key]))
  for(const a of state.accounts){
    const binding=JSON.stringify([a.id,a.tag])
    if(!a.demo && a.hasKey && a.tag && existing.has(binding)){
      existing.delete(binding)
    }else if(a.hasKey || a.autoSync){
      a.hasKey=false
      a.autoSync=false
    }
  }
  if(existing.size)await credentials.bulkDelete([...existing.values()])
}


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
  const row=await db.transaction('rw',profiles,credentials,async()=>{
    const current=await profiles.get('local')
    if(current){
      const recover=draft && current.revision===draft.revision && draft.through>current.revision
      const {accounts,active,village,notify}=recover && draft ? draft.state : current.state
      // Only carry forward local settings from v1. Retire the shared proxy.
      const state={accounts,active,village,notify}
      await reconcile(state)
      const row={state,revision:current.revision+(recover?1:0)}
      await profiles.put(row,'local')
      return row
    }
    const initial={state:demo(data),revision:0}
    await profiles.put(initial,'local')
    return initial
  })
  if(draft)sessionStorage.removeItem(draftKey)
  revision=row.revision
  return row.state
}

export function store(state:State, credential?:LocalCredential) {
  pending=state
  outstanding++
  return db.transaction('rw',profiles,credentials,async()=>{
    const row=await profiles.get('local')
    if(row?.revision!==revision)throw Error('Daten in anderem Tab geändert. Zum Fortfahren bitte neu laden.')
    if(credential)await credentials.put(credential)
    await reconcile(state)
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
