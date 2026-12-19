import {useEffect, useMemo, useState} from 'react'
import {ArrowRight, ChevronLeft, ChevronRight, Clock3, Plus, Sparkles, Check, ArrowUp, Swords, ChartNoAxesCombined} from 'lucide-react'
import {VillageSwitch} from '../components/VillageSwitch'
import {Art, illustrations} from '../components/Art'
import {categories, duration, entries, fmt, hall, resources, summary} from '../utils/game'
import {builderCount,discounted,nextLevel,plan,recommend,remainingSeconds,strategies} from '../services/planner'
import type {Category, Entry, GlobalProps, Resource} from '../types'

function Recommendation({account:a,data,village:v,update,toast}:GlobalProps){
  const [offset,setOffset]=useState(0)
  const options=useMemo(()=>{
    const unique=new Map<string,Entry>()
    for(const entry of recommend(a,data,v))if(!unique.has(entry.item.id))unique.set(entry.item.id,entry)
    return Array.from(unique.values())
  },[a,v,data])
  const e=options[offset%options.length]
  if(!e)return <section className="panel stack">
    <h2 className="row"><Sparkles size={20} className="gold"/>Empfohlenes Upgrade</h2>
    <div className="empty">Keine weiteren Upgrades verfügbar. Prüfe deinen Bauplan und die Voraussetzungen für das nächste Level.</div>
    <a className="btn primary" href="#planner">Zum Upgrade-Planer</a>
  </section>
  const step=discounted(e,a.pass)
  const available=options.length
  const assign=()=>{
    update({jobs:[...a.jobs,{key:e.key,id:crypto.randomUUID(),to:nextLevel(e),magic:'none'}]})
    setOffset(0)
    toast(e.item.name+' im Upgrade-Plan eingetragen')
  }
  const priority=a.priorities[e.key]??a.priorities[e.item.id]??0
  return <section className="panel recommendation">
    <div className="panel-heading">
      <h2><Sparkles size={20} className="gold"/>Empfohlenes Upgrade</h2>
      {available>1&&<div className="switches">
        <button aria-label="Vorige Empfehlung" onClick={()=>setOffset((offset+available-1)%available)}><ChevronLeft size={17}/></button>
        <button aria-label="Nächste Empfehlung" onClick={()=>setOffset((offset+1)%available)}><ChevronRight size={17}/></button>
      </div>}
    </div>
    <div className="suggestion" key={e.key}>
      <div className={'suggestion-art '+e.item.category}><Art item={e.item} size={210}/></div>
      <div className="suggestion-info">
        {priority>0||(!offset&&priority>=0)
          ?<span className="prio"><ArrowUp size={14} strokeWidth={3}/>Hohe Priorität</span>
          :<span className="prio"><Swords size={14}/>{strategies[a.strategy][0]}</span>}
        <h3>{e.item.name}</h3>
        <div className="step">Level {e.level}<ArrowRight size={15}/><b>Level {nextLevel(e)}</b></div>
        <div className="suggestion-cost">
          <span><Clock3 size={16}/>{step.seconds>=86400&&!(step.seconds%86400)?step.seconds/86400+(step.seconds===86400?' Tag':' Tage'):duration(step.seconds)}</span>
          {Object.entries(step.cost).map(([res,value])=><span key={res} title={resources[res as Resource]}><Art name={res} size={20}/>{fmt(value)}</span>)}
        </div>
      </div>
    </div>
    <button className="btn primary add-plan" onClick={assign}><Plus size={19} strokeWidth={2.5}/>Zum Plan hinzufügen</button>
  </section>
}

const colors={buildings:'#a681ff',walls:'#60adff',heroes:'#ffc24e',lab:'#ec77dc',pets:'#4ed7bb',equipment:'#ff8967'}
function ProgressPanel({list,home}:{list:Entry[];home:boolean}){
  return <section className="panel progress-panel">
    <div className="panel-heading">
      <h2>{home?'Rathausfortschritt':'Basisfortschritt'}</h2>
      <a className="action-link" href="#progress">Details <ArrowRight size={16}/></a>
    </div>
    <div className="category-list">
      {(Object.keys(categories) as Category[]).map(id=>{
        const {percent,total}=summary(list.filter(e=>e.item.category===id))
        return total?<a href={'#progress/'+id} key={id} className="category-row">
          <Art name={illustrations[id]} size={34}/>
          <span>{categories[id]}</span>
          <div className="bar"><i style={{width:percent+'%',background:colors[id]}}/></div>
          <strong>{percent} %</strong>
        </a>:null
      })}
    </div>
  </section>
}

export default function Dashboard(props:GlobalProps){
  const {account:a,village:v,data}=props
  const home=v==='home'
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{
    const interval=setInterval(()=>setNow(Date.now()),30000)
    return ()=>clearInterval(interval)
  },[])
  const list=entries(a,data,v)
  const {percent,open}=summary(list)
  const slots=plan(a,data,v,now)
  const active=slots.filter(s=>s.job.started).sort((a,b)=>a.end-b.end)
  const builders=builderCount(a,v)
  const busy=active.filter(s=>s.lane.startsWith('Bauarbeiter')&&s.end>now).length
  const seconds=remainingSeconds(a,data,v)
  const days=Math.ceil(seconds/86400)
  const metrics=[
    ['Offene Upgrades',fmt(open),'#progress','Alle fehlenden Level'],
    ['Restdauer (ca.)',days>1?fmt(days)+' Tage':duration(seconds),'#resources','Bis alle Level erreicht sind'],
    ['Bauarbeiter frei',(builders-busy)+' / '+builders,'#planner','Bauarbeiter ohne laufenden Timer'],
    ['Trophäen',fmt(home?a.trophies:a.builderTrophies),'#statistics','Zum Verlauf']
  ]
  return <div className="dashboard">
    <section className={'village-hero'+(home?'':' night')}>
      <div className="castle"><img alt="" src={'./assets/'+(home?'th-':'bh-')+hall(a,v)+'.webp'}/></div>
      <div className="hero-text">
        <VillageSwitch {...props}/>
        <h2>{home?'Rathaus':'Bauarbeiterhalle'} {hall(a,v)}</h2>
        <a href="#progress" className="hero-progress">
          <div>Gesamtfortschritt<strong>{percent} %</strong></div>
          <div className="bar"><i style={{width:percent+'%'}}/></div>
        </a>
      </div>
    </section>
    <section className="metrics" aria-label="Übersicht">
      {metrics.map(([caption,value,href,tip],i)=><a key={caption} className="panel metric" href={href} title={tip}>
        <span className={'metric-icon m'+i}/>
        <div><div>{caption}</div><strong>{value}</strong></div>
      </a>)}
    </section>
    <div className="dash-columns">
      <ProgressPanel list={list} home={home}/>
      <Recommendation {...props}/>
    </div>
    <section className="panel running">
      <div className="panel-heading">
        <h2>Laufende Upgrades <span>{active.length}</span></h2>
        <a href="#planner" className="action-link">Zum Planer <ArrowRight size={16}/></a>
      </div>
      {!active.length?<p className="empty">Noch keine Timer. Trage laufende Upgrades im Planer ein.</p>:
        active.map(({job,entry,start,end,lane})=><a href="#planner" key={job.id} className="running-row">
          <Art item={entry.item} size={42}/>
          <div><strong>{entry.item.name}</strong><p className="small muted">Level {job.to} · {lane}</p></div>
          <div className="bar"><i style={{width:Math.min(100,(now-start)/Math.max(end-start,1)*100)+'%'}}/></div>
          <span>{end>now?<><Clock3 size={15}/>{duration((end-now)/1000)}</>:<><Check size={16}/>Fertig</>}</span>
          <ChevronRight className="muted" size={16}/>
        </a>)}
    </section>
    {a.demo&&<section className="panel between">
      <div className="row"><ChartNoAxesCombined className="gold" size={23}/><div>
        <h3>Dein eigenes Dorf</h3><p className="small muted">Du siehst Beispieldaten. Nutze einen eigenen Account oder importiere dein Dorf.</p>
      </div></div>
      <a href="#accounts?new=1" className="btn"><Plus size={17}/>Account hinzufügen</a>
    </section>}
  </div>
}
