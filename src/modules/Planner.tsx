import { useEffect, useMemo, useState } from 'react'
import { ArrowUp, Check, Clock3, Plus, Search, Trash2, WandSparkles } from 'lucide-react'
import type { Category, Cost, Entry, Job, Magic, Props, Resource, Strategy } from '../types'
import { categories, duration, fmt, resources } from '../utils/game'
import { builderCount, choices, discounted, group, isHall, lanes, nextHall, nextLevel, nextRound, plan, strategies, type Slot } from '../services/planner'
import { Art } from '../components/Art'
import { Modal } from '../components/Modal'
import './planner.css'

const day = 86_400_000
const date = (time:number)=>new Date(time).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
const nameOf = (e:Entry)=>e.item.name+(Math.max(...e.item.counts)>1?' #'+(e.index+1):'')
const target = (e:Entry)=>nameOf(e)+' · '+e.level+' → '+nextLevel(e)
const magicLabels = {book:'Buch',hammer:'Hammer',none:'Ohne Gegenstand'}

export function Price({cost}:{cost:Cost}){
  const values=Object.entries(cost).filter(([,n])=>n)
  return values.length ? <span className="pl-price">{values.map(([k,n])=>
    <span key={k} title={resources[k as Resource]}>
      <Art name={k} size={19}/>{fmt(n)}<span className="sr-only"> {resources[k as Resource]}</span>
    </span>
  )}</span> : <span className="muted small">Kostenlos</span>
}

export function Capacity({account:a,village:v,update,data}:Props){
  const max=v==='home'?6:2
  const active=plan(a,data,v).filter(s=>s.job.started&&s.lane.startsWith('Bauarbeiter')).length
  return <>
    <label className="field">Bauarbeiter
      <select value={builderCount(a,v)} onChange={e=>update({[v==='home'?'builders':'baseBuilders']:+e.target.value})}>
        {Array.from({length:max},(_,i)=><option key={i} value={i+1} disabled={i+1<active}>{i+1}</option>)}
      </select>
    </label>
    <label className="field">Gold-Pass-Rabatt
      <select value={a.pass} onChange={e=>update({pass:+e.target.value})}>
        {[0,10,15,20].map(n=><option key={n} value={n}>{n} %</option>)}
      </select>
    </label>
  </>
}

function Timeline({slots,now,rows}:{slots:Slot[],now:number,rows:string[]}){
  const [days,setDays]=useState(14)
  const ticks=days===1?6:7
  return <section className="panel stack">
    <div className="between">
      <div className="row"><h2>Upgrade-Timeline</h2>
        <span className="pl-legend small">Aktiv</span><span className="pl-legend pl-planned small">Geplant</span>
      </div>
      <div className="tabs">{[1,7,14].map(n=><button type="button" className={days===n?'active':''} key={n} onClick={()=>setDays(n)}>
        {n===1?'24 Std.':n+' Tage'}
      </button>)}</div>
    </div>
    <div className="pl-chart" tabIndex={0} role="region" aria-label="Zeitplan">
      <div>
        <div className="pl-axis small muted">
          <span>Zeitraum</span>
          <div>{Array.from({length:ticks},(_,i)=>{
            const d=new Date(now+days*day*i/ticks)
            return <span key={i}>{!i?'Jetzt':days===1?d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}):d.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'})}</span>
          })}</div>
        </div>
        {rows.filter(l=>l!=='Sofort').map(lane=>{
          const visible=slots.filter(s=>s.lane===lane&&s.end>now&&s.start<now+days*day&&s.end>s.start)
          return <div key={lane} className="pl-lane small">
            <span>{lane}</span>
            <div style={{backgroundSize:100/ticks+'% 100%'}}>
              {visible.length?visible.map(s=>{
                const left=Math.max(0,(s.start-now)/(day*days)*100)
                const width=Math.min(100,(s.end-now)/(day*days)*100)-left
                const title=target(s.entry)+' · '+date(s.start)+' – '+date(s.end)
                return <a key={s.job.id} className={s.job.started?'':'pl-planned'} href={'#slot-'+s.job.id}
                  onClick={ev=>{ev.preventDefault();document.getElementById('slot-'+s.job.id)?.focus()}}
                  style={{left:left+'%',width:width+'%'}} title={title} aria-label={title}>
                  <Art item={s.entry.item} size={23}/><span>{s.entry.item.name}</span>
                </a>
              }):<span className="muted">Frei</span>}
            </div>
          </div>
        })}
      </div>
    </div>
  </section>
}

type Edit = {entry:Entry; job?:Job; mode:'active'|'plan'}
type EditorProps = Props & {edit:Edit; close:()=>void; slots:Slot[]; now:number; missing:string[]; after:string[]}

function Editor({edit,close,account:a,update,village:v,slots,now,missing,after,toast,data}:EditorProps){
  const {entry,job}=edit
  const [mode,setMode]=useState(edit.mode)
  const [magic,setMagic]=useState<Magic>(job?.magic??'none')
  const step=discounted(entry,a.pass)
  const initial=Math.max(1,Math.ceil((job?.end?(job.end-now)/1000:step.seconds)/60))
  const [time,setTime]=useState([Math.floor(initial/1440),Math.floor(initial/60)%24,initial%60])
  const active=mode==='active'
  const seconds=time[0]*86400+time[1]*3600+time[2]*60
  const lane=group(entry)
  const full=active&&slots.filter(s=>s.job.started&&s.job.id!==job?.id&&s.lane.startsWith(lane)).length>=(lane==='Bauarbeiter'?builderCount(a,v):1)
  const canMagic=entry.level>0&&step.seconds>0
  const invalid=active?full||seconds<=0||after.length>0:!!missing.length
  return <Modal title={job?'Upgrade bearbeiten':'Upgrade eintragen'} onClose={close}>
    <form className="stack" onSubmit={ev=>{
      ev.preventDefault()
      if(invalid)return
      const start=Date.now()
      const newJob:Job={
        id:job?.id??crypto.randomUUID(),key:entry.key,to:nextLevel(entry),magic:active?'none':magic,
        ...(active?{started:job?.started??start,end:start+seconds*1000}:{})
      }
      update({jobs:job?a.jobs.map(j=>j.id===job.id?newJob:j):[...a.jobs,newJob]})
      toast(active?'Laufendes Upgrade gespeichert':'Plan gespeichert')
      close()
    }}>
      <div className="row"><Art item={entry.item} size={57}/><div>
        <h3>{target(entry)}</h3>
        <span className="small muted">{lane} · {step.seconds?duration(step.seconds):'sofort'}</span>
      </div></div>
      {isHall(entry.item)&&<p className="muted small">Prüfe vor dem Wechsel im Spiel, ob du alle Pflichtgebäude und Ausbauten hast.</p>}
      {step.merge?.length&&<p className="small gold">Für die Fusion im Spiel erforderlich · {step.merge.map(m=>
        (data.find(i=>i.id===m.id)?.name??m.id)+' '+m.level+(m.geared?' (umgerüstet)':'')
      ).join(', ')}</p>}
      {step.seconds>0&&<div className="tabs">
        <button type="button" onClick={()=>setMode('plan')} className={!active?'active':''}>Geplant</button>
        <button type="button" onClick={()=>setMode('active')} className={active?'active':''}>Läuft bereits</button>
      </div>}
      {active?<div className="stack">
        <h3>Verbleibende Zeit</h3>
        <div className="pl-inputs">{['Tage','Stunden','Minuten'].map((unit,i)=>
          <label key={unit} className="field">{unit}
            <input type="number" min="0" max={[365,23,59][i]} value={time[i]}
              onChange={e=>setTime(time.map((n,j)=>j===i?+e.target.value:n))}/>
          </label>
        )}</div>
        <p className="small muted">{full?'Alle Plätze belegt. Schließe zuerst ein laufendes Upgrade ab.':
          !seconds?'Die Restzeit muss größer als null sein.':'Fertig am '+date(now+seconds*1000)+' Uhr. Bereits bezahlte Kosten werden abgezogen.'}</p>
      </div>:<>
        {canMagic&&<label className="field">Magischer Gegenstand
          <select value={magic} onChange={e=>setMagic(e.target.value as Magic)}>
            <option value="none">Ohne Gegenstand</option><option value="book">Buch · spart Zeit</option><option value="hammer">Hammer · spart Zeit und Kosten</option>
          </select>
        </label>}
        <div className="between"><span>Offene Kosten</span><Price cost={magic==='hammer'?{}:step.cost}/></div>
      </>}
      {!!missing.length&&<p className="gold small">Voraussetzung noch nicht erfasst · {missing.join(', ')}</p>}
      {!!after.length&&<p className="gold small">Start nach Abschluss von {after.join(', ')}</p>}
      <button type="submit" className="btn primary" disabled={invalid}>{active?'Timer speichern':job?'Speichern':'Zur Planung hinzufügen'}</button>
    </form>
  </Modal>
}

export default function Planner(props:Props){
  const {account:a,village:v,update,data,toast}=props
  const [now,setNow]=useState(Date.now)
  const [query,setQuery]=useState('')
  const [category,setCategory]=useState('')
  const [limit,setLimit]=useState(8)
  const [edit,setEdit]=useState<Edit>()
  const [finish,setFinish]=useState<Slot>()
  const [locked,setLocked]=useState(false)
  const [preview,setPreview]=useState(false)
  const clock=useMemo(()=>Math.max(now,Date.now()),[a,now])
  useEffect(()=>{
    const timer=setInterval(()=>setNow(Date.now()),30_000)
    return ()=>clearInterval(timer)
  },[])
  const slots=useMemo(()=>plan(a,data,v,clock),[a,data,v,clock])
  const options=useMemo(()=>choices(a,data,v,slots,true),[a,data,v,slots])
  const batch=nextRound(a,v,options,slots)
  const th=nextHall(a,data,v)
  const keys=new Set(data.filter(i=>i.village===v).map(i=>i.id))
  const unplanned=a.jobs.filter(j=>keys.has(j.key.split(':')[0])&&!slots.some(s=>s.job.id===j.id))
  const waiting=slots.filter(s=>!s.job.started)
  const matching=options.filter(({entry,missing})=>!isHall(entry.item)&&locked===!!missing.length&&(!category||entry.item.category===category)&&
    (nameOf(entry)+' '+entry.item.api).toLowerCase().includes(query.trim().toLowerCase()))
  function remove(job:Job){
    update({jobs:a.jobs.filter(j=>j.id!==job.id)})
    toast('Eintrag aus der Planung entfernt')
  }
  function promote(job:Job) {
    update({jobs:[job,...a.jobs.filter(j=>j.id!==job.id)]})
    toast('Upgrade vorgezogen')
  }
  function complete({job,entry}:Slot){
    update({jobs:a.jobs.filter(j=>j.id!==job.id),levels:{...a.levels,[entry.key]:job.to},
      ...(isHall(entry.item)?{[v==='home'?'th':'bh']:job.to}:{})})
    setFinish(undefined)
    toast(entry.item.name+' auf Level '+job.to+' gespeichert')
  }
  const task=(s:Slot)=>{
    const {entry,job,start,end,lane}=s
    const active=!!job.started
    const instant=end===start
    const done=active&&end<=clock
    const step=discounted(entry,a.pass)
    return <div key={job.id} id={'slot-'+job.id} className="pl-row" tabIndex={-1}>
      <Art item={entry.item} size={43}/>
      <div className="pl-title"><b>{target(entry)}</b><div className="small muted">
        {lane} · {active?done?'Zeit abgelaufen':'Noch '+duration((end-clock)/1000):
          instant?(job.magic==='none'?'Sofort':magicLabels[job.magic]):date(start)+' – '+date(end)}
        {s.after.length>0&&<div className="gold">Nach {s.after.join(', ')}</div>}
      </div></div>
      {!active&&job.magic!=='hammer'&&<Price cost={step.cost}/>}
      <div className="pl-actions">
        {!active&&waiting[0]!==s&&<button type="button" className="icon-btn" title="An den Anfang setzen" aria-label={nameOf(entry)+' vorziehen'} onClick={()=>promote(job)}><ArrowUp size={16}/></button>}
        <button type="button" className="btn compact" onClick={()=>setEdit({entry,job,mode:active?'active':'plan'})}>Bearbeiten</button>
        {active||instant?<button type="button" className="btn compact" disabled={!!s.after.length} onClick={()=>setFinish(s)}><Check size={16}/>Abschließen</button>:
          <button type="button" className="btn compact" disabled={!!s.after.length} onClick={()=>setEdit({entry,job,mode:'active'})}>Starten</button>}
        <button type="button" className="icon-btn" aria-label={nameOf(entry)+' entfernen'} title="Entfernen" onClick={()=>remove(job)}><Trash2 size={16}/></button>
      </div>
    </div>
  }
  return <div className="stack">
    <section className="panel pl-controls">
      <div className="pl-inputs">
        <label className="field">Strategie
          <select value={a.strategy} onChange={e=>update({strategy:e.target.value as Strategy})}>
            {Object.entries(strategies).map(([k,[name]])=><option key={k} value={k}>{name}</option>)}
          </select>
        </label>
        <Capacity {...props}/>
      </div>
      <div className="between pl-gap">
        <p className="muted small">{strategies[a.strategy][1]}</p>
        <button type="button" className="btn primary" disabled={!batch.length} onClick={()=>setPreview(true)}>
          <WandSparkles size={16}/>Automatisch planen
        </button>
      </div>
    </section>
    <Timeline slots={slots} now={clock} rows={lanes(a,v)}/>
    <section className="panel">
      <div className="between"><h2>Warteschlange · {slots.length+unplanned.length}</h2>
        {th&&!a.jobs.some(j=>j.key===th.key)&&<button type="button" className="btn compact" onClick={()=>setEdit({entry:th,mode:'plan'})}>
          <Plus size={16}/>{v==='home'?'Rathaus':'Bauarbeiterhalle'} {th.level+1} planen
        </button>}
      </div>
      {slots.length>0&&<div className="pl-list">{slots.map(task)}</div>}
      {unplanned.map(job=><div key={job.id} className="between pl-gap">
        <span className="small gold">{data.find(i=>i.id===job.key.split(':')[0])?.name} · Level oder Voraussetzung prüfen</span>
        <button type="button" className="btn compact" onClick={()=>remove(job)}>Entfernen</button>
      </div>)}
      <p className="muted small pl-gap">{!slots.length?'Wähle unten ein Upgrade aus. ':''}Geplante Zeiten sind Schätzungen. Trage den tatsächlichen Start und Abschluss hier ein.</p>
    </section>
    <section className="panel">
      <div className="between"><h2>Upgrade-Vorschläge</h2>
        <div className="tabs">
          <button type="button" className={locked?'':'active'} onClick={()=>setLocked(false)}>Verfügbar</button>
          <button type="button" className={locked?'active':''} onClick={()=>setLocked(true)}>Gesperrt</button>
        </div>
      </div>
      <div className="row pl-gap">
        <label className="pl-search"><Search size={16}/><input aria-label="Upgrade suchen" placeholder="Upgrade suchen …" value={query} onChange={e=>{setQuery(e.target.value);setLimit(8)}}/></label>
        <select value={category} aria-label="Kategorie" onChange={e=>{setCategory(e.target.value);setLimit(8)}}>
          <option value="">Alle Kategorien</option>
          {(Object.keys(categories) as Category[]).filter(k=>data.some(i=>i.village===v&&i.category===k)).map(k=><option key={k} value={k}>{categories[k]}</option>)}
        </select>
      </div>
      <div className="pl-list">
        {matching.slice(0,limit).map(({entry:e,missing,after})=>{
          const step=discounted(e,a.pass)
          return <div className="pl-row" key={e.key}>
            <Art item={e.item} size={43}/>
            <div className="pl-title"><b>{target(e)}</b>
              <p className="muted small">{locked?'Benötigt '+missing.join(', '):group(e)+(step.seconds?' · '+duration(step.seconds):'')}</p>
              {!!after.length&&<p className="small gold">Nach {after.join(', ')}</p>}
            </div>
            <Price cost={step.cost}/>
            <div className="pl-actions">
              {step.seconds>0&&<button type="button" className="icon-btn" title="Laufendes Upgrade eintragen" aria-label={nameOf(e)+' als laufend eintragen'} onClick={()=>setEdit({entry:e,mode:'active'})}><Clock3 size={17}/></button>}
              {!locked&&<button type="button" className="btn compact" onClick={()=>setEdit({entry:e,mode:'plan'})}><Plus size={15}/>Planen</button>}
            </div>
          </div>
        })}
        {!matching.length&&<p className="empty">Keine passenden Upgrades.</p>}
      </div>
      {matching.length>limit&&<button type="button" className="btn pl-gap" onClick={()=>setLimit(n=>n+20)}>Mehr anzeigen ({matching.length-limit})</button>}
    </section>
    {preview&&<Modal title={'Vorschlag · '+strategies[a.strategy][0]} onClose={()=>setPreview(false)}>
      <div className="stack">
        <p className="small muted">Für jeden Bauarbeiter und jede Forschungswarteschlange wird ein nächstes Upgrade eingeplant. Bestehende Pläne bleiben erhalten.</p>
        <div>
          {batch.map(entry=><div key={entry.key} className="pl-row">
            <Art item={entry.item} size={34}/>
            <div className="pl-title"><b>{target(entry)}</b>
              <p className="small muted">{group(entry)} · {duration(discounted(entry,a.pass).seconds)}</p>
            </div>
          </div>)}
        </div>
        <button type="button" className="btn primary" disabled={!batch.length} onClick={()=>{
          const additions=batch.map(entry=>({id:crypto.randomUUID(),key:entry.key,to:nextLevel(entry),magic:'none' as const}))
          update({jobs:[...a.jobs,...additions]})
          setPreview(false)
          toast('Warteschlange ergänzt')
        }}>{batch.length===1?'1 Upgrade':batch.length+' Upgrades'} einplanen</button>
      </div>
    </Modal>}
    {edit&&<Editor {...props} edit={edit} close={()=>setEdit(undefined)} now={clock} slots={slots}
      after={options.find(o=>o.entry.key===edit.entry.key)?.after??slots.find(s=>s.entry.key===edit.entry.key)?.after??[]}
      missing={options.find(o=>o.entry.key===edit.entry.key)?.missing??[]}/>}
    {finish&&<Modal title="Upgrade abschließen" onClose={()=>setFinish(undefined)}>
      <div className="stack">
        <p>{target(finish.entry)} im Fortschritt übernehmen?</p>
        <div className="row"><button type="button" className="btn primary" onClick={()=>complete(finish)}>Level übernehmen</button>
          <button type="button" className="btn" onClick={()=>setFinish(undefined)}>Abbrechen</button></div>
      </div>
    </Modal>}
  </div>
}
