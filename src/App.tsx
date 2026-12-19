import {lazy, Suspense, useState, useEffect, useRef, useCallback, useSyncExternalStore} from 'react'
import {LayoutDashboard,ChartNoAxesCombined,Hammer,Coins,ChartColumn,Users,Settings2,Bell,ChevronDown,Check,Plus,Menu,X,Download,RefreshCw,ShieldCheck,ArrowRight, Info} from 'lucide-react'
import type {GlobalProps,Route,State,Item,Account} from './types'
import {VillageSwitch} from './components/VillageSwitch'
import {Art} from './components/Art'
import {Modal} from './components/Modal'
import {checkNotifications,store,readToken} from './services/database'
import {mergeState} from './services/state'
import {sealCredential,type LocalCredential} from './services/credentials'
import {fetchPlayer,previousHallLevels} from './services/accounts'
import {desktop} from './services/desktop'
import {plan} from './services/planner'
import {duration} from './utils/game'
import Dashboard from './modules/Dashboard'

const routes={
  dashboard:{name:'Dashboard',Icon:LayoutDashboard,Page:Dashboard},
  progress:{name:'Fortschritt',Icon:ChartNoAxesCombined,Page:lazy(()=>import('./modules/Progress'))},
  planner:{name:'Upgrade-Planer',Icon:Hammer,Page:lazy(()=>import('./modules/Planner'))},
  resources:{name:'Ressourcen',Icon:Coins,Page:lazy(()=>import('./modules/Resources'))},
  statistics:{name:'Statistiken',Icon:ChartColumn,Page:lazy(()=>import('./modules/Statistics'))},
  accounts:{name:'Accounts',Icon:Users,Page:lazy(()=>import('./modules/Accounts'))},
  settings:{name:'Einstellungen',Icon:Settings2,Page:lazy(()=>import('./modules/Settings'))}
}

const navigate=(route:Route)=>{location.hash=route}
function subscribe(cb:()=>void){
  window.addEventListener('hashchange',cb)
  return ()=>window.removeEventListener('hashchange',cb)
}
function currentRoute(){
  const id=location.hash.slice(1).split(/[/?]/)[0]
  return Object.hasOwn(routes,id)?id as Route:'dashboard'
}

type InstallPrompt = Event & {prompt:()=>Promise<void>}
function Install(){
  const [dialog,open]=useState(false)
  const [prompt,setPrompt]=useState<InstallPrompt>()
  const [installed,done]=useState(matchMedia('(display-mode: standalone)').matches)
  useEffect(()=>{
    function before(e:Event){e.preventDefault();setPrompt(e as InstallPrompt)}
    const installed=()=>done(true)
    window.addEventListener('beforeinstallprompt',before)
    window.addEventListener('appinstalled',installed)
    return ()=>{
      window.removeEventListener('beforeinstallprompt',before)
      window.removeEventListener('appinstalled',installed)
    }
  },[])
  if(installed)return null
  return <>
    <button className="install" onClick={()=>{
      if(prompt){void prompt.prompt();setPrompt(undefined)}
      else open(true)
    }}><Download size={18}/>App installieren</button>
    {dialog&&<Modal title="ClashHub installieren" onClose={()=>open(false)}>
      <div className="stack">
        <p>Öffne ClashHub in deinem normalen Browser, um die App zum Startbildschirm hinzuzufügen.</p>
        <p><b>iPhone und iPad</b><br/>Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“.</p>
        <p><b>Android und Desktop</b><br/>Wähle im Browsermenü „App installieren“ oder „Zum Startbildschirm hinzufügen“.</p>
        <p className="muted small">Sichere deine Daten vor dem Wechsel in eine andere Browser- oder App-Umgebung unter Accounts.</p>
      </div>
    </Modal>}
  </>
}

function Header({props,route,toggle}:{props:GlobalProps;route:Route;toggle:()=>void}){
  const {account:a,state,save,data,village:v,sync,syncing}=props
  const [menu,setMenu]=useState<'account'|'bell'|'sync'|null>(null)
  const bar=useRef<HTMLDivElement>(null)
  const running=plan(a,data,v).filter(s=>s.job.started).sort((a,b)=>a.end-b.end)
  useEffect(()=>{
    const close=(e:PointerEvent)=>{if(!bar.current?.contains(e.target as Node))setMenu(null)}
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setMenu(null)}
    window.addEventListener('pointerdown',close)
    window.addEventListener('keydown',escape)
    return ()=>{
      window.removeEventListener('pointerdown',close)
      window.removeEventListener('keydown',escape)
    }
  },[])
  useEffect(()=>setMenu(null),[route,a.id,v])
  return <header className="page-header">
    <div className="frame header-row">
      <button className="mobile-toggle icon-btn" aria-label="Menü öffnen" onClick={toggle}><Menu/></button>
      <h1>{routes[route].name}{route==='dashboard'&&a.demo&&<span className="badge small-demo">Demo</span>}</h1>
      <div className="header-controls" ref={bar}>
        {route!=='dashboard'&&<VillageSwitch {...props}/>}
        <button className="btn sync-btn" aria-label="Synchronisieren" disabled={syncing} onClick={()=>{
          if(a.demo||!a.hasKey||!a.tag)setMenu(menu==='sync'?null:'sync')
          else void sync(a)
        }}><RefreshCw size={16} className={syncing?'animate-spin':''}/><span>Synchronisieren</span></button>
        <button className="bell" aria-label="Mitteilungen" aria-expanded={menu==='bell'}
          onClick={()=>setMenu(menu==='bell'?null:'bell')}><Bell size={21}/>{!!running.length&&<i/>}</button>
        <button className="profile" aria-label="Account wechseln" aria-expanded={menu==='account'} onClick={()=>setMenu(menu==='account'?null:'account')}>
          <span className="avatar"><Art name="barbarian-king-icon" size={40}/></span>
          <span className="profile-text"><strong>{a.name}</strong><span>{a.demo?'Demo-Account':a.tag||'Lokaler Account'}</span></span>
          <ChevronDown size={17} className="muted"/>
        </button>
        {menu&&<div className={'popover pop-'+menu} onClick={e=>{if((e.target as Element).closest('a'))setMenu(null)}}>
          {menu==='account'?<>
            <h3>Meine Accounts</h3>
            {state.accounts.map(b=><button key={b.id} className="pop-row" onClick={()=>{save({active:b.id});setMenu(null)}}>
              <Art name={'th-'+b.th} size={38}/>
              <div><b>{b.name}</b><p className="small muted">{b.demo?'Demo · ':''}Rathaus {b.th}</p></div>
              {a.id===b.id&&<Check size={18} className="gold"/>}
            </button>)}
            <a className="pop-row gold" href="#accounts?new=1"><Plus size={18}/>Account hinzufügen</a>
            <a className="pop-row" href="#accounts"><Users size={18}/>Accounts verwalten</a>
          </>:menu==='bell'?<>
            <h3>Upgrade-Timer</h3>
            {!running.length&&<p className="empty small">Kein Timer aktiv.</p>}
            {running.map(s=><a href="#planner" className="pop-row" key={s.job.id}>
              <Art item={s.entry.item} size={38}/><div><b>{s.entry.item.name}</b><p className="small muted">
              {s.end<=Date.now()?'Fertig · Abschluss bestätigen':'Noch '+duration((s.end-Date.now())/1000)}</p></div>
            </a>)}
            <a className="pop-row gold" href="#settings">Mitteilungen einstellen <ArrowRight size={16}/></a>
          </>:<div className="stack">
            <h3>Spielerdaten abrufen</h3>
            <p className="small muted">{a.demo?'Verknüpfe dein eigenes Dorf über Spielertag und API-Schlüssel.':'Hinterlege einen API-Schlüssel für dieses Dorf, um dein Profil direkt bei Supercell abzurufen.'}</p>
            <a className="btn primary" href={a.demo?'#accounts?new=1':'#accounts?api=1'}>{a.demo?'Dorf hinzufügen':'API-Schlüssel hinterlegen'}</a>
            <a className="btn" href="#accounts?import=1">Dorf aus dem Spiel importieren</a>
          </div>}
        </div>}
      </div>
    </div>
  </header>
}

export function App({initial,data}:{initial:State;data:Item[]}){
  const route=useSyncExternalStore(subscribe,currentRoute)
  const [state,setState]=useState(initial)
  const ref=useRef(initial)
  const [issue,setIssue]=useState('')
  const [pendingWrites,setPendingWrites]=useState(0)
  const [message,setMessage]=useState('')
  const timer=useRef(0)
  const toast=useCallback((text:string)=>{
    window.clearTimeout(timer.current)
    setMessage(text)
    timer.current=window.setTimeout(()=>setMessage(''),4000)
  },[])
  const [open,setOpen]=useState(false)
  const [syncing,setSyncing]=useState(false)
  const pending=useRef(new Set<string>())
  const [syncErrors,setSyncErrors]=useState<Record<string,string>>({})
  const report=useCallback((id:string,message='')=>{
    setSyncErrors(errors=>({...errors,[id]:message}))
  },[])
  const commit=useCallback(async(patch:Partial<State>,credential?:LocalCredential)=>{
    const before=ref.current
    const value=mergeState(before,patch,data)
    ref.current=value
    setState(value)
    setPendingWrites(n=>n+1)
    try{
      await store(value,credential)
    }catch(error){
      if(ref.current===value){
        ref.current=before
        setState(before)
      }
      const message=error instanceof Error && error.message.includes('Tab')?error.message:'Lokales Speichern fehlgeschlagen. Prüfe Speicherplatz und Browserberechtigungen.'
      setIssue(message)
      throw new Error(message)
    }finally{
      setPendingWrites(n=>n-1)
    }
  },[data])
  const save=useCallback((patch:Partial<State>)=>{
    void commit(patch).catch(()=>{/* The persistent warning is shown by commit. */})
  },[commit])
  const connect=useCallback(async(previous:Account|undefined, account:Account, token:string, fetchNow:boolean, prefill:boolean)=>{
    if(!account.tag||account.demo)throw new Error('Ein Spielertag ist erforderlich.')
    const credential=await sealCredential(account,token)
    const next={...account,hasKey:true}
    if(fetchNow)Object.assign(next,await fetchPlayer(next,data,token))
    if(prefill&&!previous)next.levels={...previousHallLevels(next,data),...next.levels}
    const accounts=ref.current.accounts
    if(accounts.some(b=>!b.demo&&b.id!==next.id&&b.tag===next.tag))throw new Error('Dieser Spielertag ist bereits vorhanden.')
    if(accounts.find(b=>b.id===next.id)!==previous)throw new Error('Dorf wurde zwischenzeitlich geändert. Öffne es erneut.')
    await commit({
      accounts:previous?accounts.map(a=>a.id===next.id?next:a):[...accounts,next],
      active:previous?ref.current.active:next.id,
    },credential)
    report(next.id)
  },[commit,data,report])
  const sync=useCallback(async(a:Account,quiet=false)=>{
    if(a.demo||!a.tag||!a.hasKey||pending.current.has(a.id)||!ref.current.accounts.includes(a))return false
    pending.current.add(a.id)
    setSyncing(true)
    report(a.id)
    try{
      const token=await readToken(a)
      if(!ref.current.accounts.includes(a))return false
      const patch=await fetchPlayer(a,data,token)
      if(!ref.current.accounts.includes(a)){
        if(!quiet)toast('Dorf wurde geändert. Bitte erneut synchronisieren.')
        return false
      }
      await commit({accounts:ref.current.accounts.map(b=>b.id===a.id?{...a,...patch}:b)})
      if(!quiet)toast((patch.name??a.name)+' synchronisiert')
      return true
    }catch(error){
      const message=error instanceof Error?error.message:'Synchronisierung fehlgeschlagen.'
      report(a.id,message)
      if(!quiet)toast(a.name+' · '+message)
      return false
    }finally{pending.current.delete(a.id);setSyncing(!!pending.current.size)}
  },[commit,toast,data,report])
  const syncAll=useCallback(async()=>{
    const targets=ref.current.accounts.filter(a=>a.hasKey&&!a.demo&&a.tag)
    const results=await Promise.all(targets.map(a=>sync(a,true)))
    const count=results.filter(Boolean).length
    toast(count+' von '+targets.length+' Dörfern synchronisiert.'+(count<targets.length?' Prüfe die Hinweise bei deinen Dörfern.':''))
  },[sync,toast])
  useEffect(()=>{
    const check=()=>void checkNotifications(ref.current,data).catch(()=>toast('Mitteilung konnte nicht angezeigt werden.'))
    const lastAttempt=new Map<string,number>()
    function periodic(){
      if(!navigator.onLine)return
      for(const a of ref.current.accounts){
        if(!a.autoSync||!a.hasKey||!a.tag||a.demo)continue
        if(Date.now()-Math.max(a.synced??0,lastAttempt.get(a.id)??0)<1800000)continue
        lastAttempt.set(a.id,Date.now())
        void sync(a)
      }
    }
    check()
    periodic()
    window.addEventListener('online',periodic)
    window.addEventListener('focus',periodic)
    const auto=window.setInterval(periodic,60000)
    const notices=window.setInterval(check,15000)
    return ()=>{
      clearInterval(auto);clearInterval(notices)
      window.removeEventListener('online',periodic)
      window.removeEventListener('focus',periodic)
    }
  },[sync,data,toast])
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)}
    document.addEventListener('keydown',key)
    return ()=>document.removeEventListener('keydown',key)
  },[])
  useEffect(()=>{
    setOpen(false)
    window.scrollTo(0,0)
    document.title=routes[route].name+' · ClashHub'
  },[route,state.active,state.village])
  const account=state.accounts.find(a=>a.id===state.active)!
  const update=(patch:Partial<Account>)=>save({accounts:ref.current.accounts.map(a=>a.id===account.id?{...a,...patch}:a)})
  const props:GlobalProps={state,save,sync,syncing,syncAll,syncErrors,connect,account,data,village:state.village,update,toast,navigate}
  const {Page}=routes[route]
  return <>
    {open&&<button aria-label="Menü schließen" className="scrim" onClick={()=>setOpen(false)}/>}
    <aside className={'sidebar'+(open?' opened':'')}>
      <a className="brand" href="#dashboard" onClick={()=>setOpen(false)}><img alt="" src="./crest.svg"/>Clash<span>Hub</span></a>
      <button className="mobile-toggle icon-btn" aria-label="Schließen" onClick={()=>setOpen(false)}><X/></button>
      <nav aria-label="Hauptmenü">
        {(Object.keys(routes) as Route[]).map(id=>{
          const {name,Icon}=routes[id]
          return <a key={id} href={'#'+id} aria-current={id===route?'page':undefined} onClick={()=>setOpen(false)}>
            <Icon size={20}/>{name}
          </a>
        })}
      </nav>
      <div className="aside-bottom">
        {desktop?<div className="local gold">Windows · Lokale Version</div>:<Install/>}
        <div className="local"><ShieldCheck size={17}/>{issue?'Speicherfehler':pendingWrites?'Wird gespeichert …':'Lokal gespeichert'}</div>
      </div>
    </aside>
    <div className="page">
      <Header props={props} route={route} toggle={()=>setOpen(!open)}/>
      <main className="frame">
        {issue&&<div className="panel row" role="alert">{issue}<a href="#accounts" className="btn">Zu den Backups</a></div>}
        <Suspense fallback={<div className="empty">Wird geladen …</div>}>
          <Page key={route==='accounts'?'accounts':account.id+state.village} {...props}/>
        </Suspense>
        <footer><span>ClashHub · Inoffizielles Fanprojekt</span><a href="#settings">Quellen und Hinweise</a></footer>
      </main>
    </div>
    {message&&<div className="toast" role="status"><Info size={18}/>{message}</div>}
  </>
}
