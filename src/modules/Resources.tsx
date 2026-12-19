import { useMemo, useState } from 'react'
import { ArrowRight, Clock3, Plus } from 'lucide-react'
import type { Props, Resource } from '../types'
import { duration, fmt, resources } from '../utils/game'
import { builderCount, discounted, magicOptions, nextHall, nextLevel, totals } from '../services/planner'
import { Art } from '../components/Art'
import { Capacity, Price } from './Planner'
import './planner.css'

const numberOptions=Array.from({length:11},(_,n)=><option value={n} key={n}>{n}</option>)

export default function Resources(props:Props){
  const {account:a,village:v,data,update,navigate,toast}=props
  const [includeHall,setIncludeHall]=useState(false)
  const [books,setBooks]=useState(1)
  const [hammers,setHammers]=useState(1)
  const [potions,setPotions]=useState(1)
  const th=nextHall(a,data,v)
  const home=v==='home'
  const hallName=home?'Rathaus':'Bauarbeiterhalle'
  const useHall=!!th&&includeHall
  const [base,current,boosted]=useMemo(()=>{
    const now=Date.now()
    return [0,a.pass,a.pass||20].map(pass=>totals({...a,pass},data,v,useHall,now))
  },[a,data,v,useHall])
  const offers=useMemo(()=>magicOptions(a,data,v,books,hammers),[a,data,v,books,hammers])
  const potionTime=potions*9*(home?3600:1800)
  const timeSaved=offers.reduce((n,r)=>n+r.seconds,0)
  const lanes=[['Bauarbeiter',current.build],['Labor',current.lab],...(home?[['Pets',current.pets]]:[])] as [string,number][]
  return <div className="stack">
    <section className="panel stack">
      <div className="between">
        <h2>Verbleibende Kosten</h2>
        {th&&<div className="tabs">
          <button type="button" className={useHall?'':'active'} onClick={()=>setIncludeHall(false)}>Bis zum Maximum</button>
          <button type="button" className={useHall?'active':''} onClick={()=>setIncludeHall(true)}>Inkl. {hallName} {th.level+1}</button>
        </div>}
      </div>
      <div className="grid3 pl-costs">
        {(Object.keys(resources) as Resource[]).filter(k=>home||k==='gold'||k==='elixir').map(k=>{
          const total=current.cost[k]??0
          const saved=(base.cost[k]??0)-total
          return <div key={k} className="pl-cost">
            <Art name={k} size={44}/>
            <div>
              <div className="muted small">{home?resources[k]:'Bauarbeiter-'+resources[k]}</div>
              <strong>{fmt(total)}</strong>
              {saved>0&&<div className="pl-saved small">−{fmt(saved)} mit Pass</div>}
            </div>
          </div>
        })}
      </div>
      <div className="row"><Capacity {...props}/></div>
      <p className="small muted">Für alle fehlenden Level{useHall?' und den anschließenden Wechsel':''}. Bereits gestartete Upgrades und geplante Hämmer sind bezahlt. Alternative Kosten für Mauern werden nur in der angegebenen Ressource gezählt.</p>
    </section>
    <div className="grid2">
      <section className="panel stack">
        <div className="between"><h2>Geschätzte Restdauer</h2><h2 className="gold">{duration(current.seconds)}</h2></div>
        {lanes.map(([label,seconds])=><div key={label}>
          <div className="between"><span>{label}</span><b>{duration(seconds)}</b></div>
          <div className="bar pl-track"><i style={{width:100*seconds/(current.seconds||1)+'%'}}/></div>
        </div>)}
        <p className="small muted">Bei durchgehend belegten Plätzen. Ressourcenknappheit und Wartezeiten durch Abhängigkeiten können den Ausbau verlängern.</p>
      </section>
      <section className="panel stack">
        <h2>Gold-Pass-Vergleich</h2>
        <div className="between"><span>Ohne Pass</span><strong>{duration(base.seconds)}</strong></div>
        <div className="between"><span>Mit {a.pass||20} % Rabatt</span><strong>{duration(boosted.seconds)}</strong></div>
        <div className="between"><span>Zeitersparnis</span><b className="pl-saved">{duration(base.seconds-boosted.seconds)}</b></div>
        {th&&<div className="pl-hall">
          <Art name={(home?'th-':'bh-')+nextLevel(th)} size={58}/>
          <div>
            <b>{hallName} {nextLevel(th)} allein</b>
            <div className="row small"><Price cost={discounted(th,a.pass).cost}/>{duration(discounted(th,a.pass).seconds)}</div>
          </div>
        </div>}
      </section>
    </div>
    <section className="panel stack">
      <div className="between">
        <h2>Bücher &amp; Hämmer</h2>
        <div className="row">
          <label className="row small">Bücher <select value={books} onChange={e=>setBooks(+e.target.value)}>{numberOptions}</select></label>
          <label className="row small">Hämmer <select value={hammers} onChange={e=>setHammers(+e.target.value)}>{numberOptions}</select></label>
        </div>
      </div>
      <p className="muted small">Die längsten verfügbaren Upgrades sparen insgesamt <b className="gold">{duration(timeSaved)}</b> Arbeitszeit. Hämmer sind für die teuersten davon reserviert. Für den Vergleich zählt 1 Dunkles Elixier wie 100 Gold. Du benötigst jeweils den passenden Gegenstandstyp.</p>
      <div className="pl-list">
        {offers.map(({entry,magic,seconds,cost})=><div className="pl-row" key={entry.key}>
          <Art item={entry.item} size={42}/>
          <div className="pl-title"><b>{entry.item.name}{entry.index>0?' #'+(entry.index+1):''} · {entry.level} → {nextLevel(entry)}</b>
            <div className="muted small">{magic==='hammer'?'Hammer':'Buch'} · spart {duration(seconds)}</div>
          </div>
          {magic==='hammer'&&<div className="row small">Spart <Price cost={cost}/></div>}
          <button type="button" className="btn compact" onClick={()=>{
            update({jobs:[...a.jobs,{id:crypto.randomUUID(),key:entry.key,to:nextLevel(entry),magic}]})
            if(magic==='hammer')setHammers(hammers-1)
            else setBooks(books-1)
            toast('Zur Warteschlange hinzugefügt')
          }}><Plus size={16}/>Planen</button>
        </div>)}
        {!offers.length&&<p className="empty">{books+hammers?'Keine passenden Upgrades verfügbar.':'Wähle die Anzahl deiner Gegenstände.'}</p>}
      </div>
      <div><button type="button" className="btn" onClick={()=>navigate('planner')}>Zum Upgrade-Planer <ArrowRight size={16}/></button></div>
    </section>
    <section className="panel stack">
      <div className="between">
        <h2>{home?'Bauarbeitertränke':'Uhrturmtränke'}</h2>
        <label className="row small">Anzahl <select value={potions} onChange={e=>setPotions(+e.target.value)}>{numberOptions}</select></label>
      </div>
      <div className="row"><Clock3 size={20} className="gold"/>
        <b>{duration(potionTime)} pro Bauarbeiter</b><span className="muted">·</span>
        <b>{duration(potionTime*builderCount(a,v))} Bauzeit insgesamt</b>
      </div>
      <p className="small muted">Zehnfache Geschwindigkeit für {home?'eine Stunde':'30 Minuten'} pro Trank, wenn alle {builderCount(a,v)} Bauarbeiter durchgehend arbeiten.{!home?' Zusätzlich beschleunigt der Uhrturm das Sternlabor.':''}</p>
    </section>
  </div>
}
