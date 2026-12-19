import {useState} from 'react'
import {Copy, PanelsTopLeft} from 'lucide-react'
import type {GlobalProps} from '../types'

const destinations=[
  ['dashboard','Dashboard'],['planner','Upgrade-Planer'],['progress','Fortschritt'],
  ['progress/heroes','Helden'],['progress/lab','Labor'],['progress/buildings','Gebäude'],
  ['resources','Ressourcen'],['statistics','Statistiken'],['accounts','Accounts']
]

export function StreamDeck({toast}:GlobalProps) {
  const [target,setTarget]=useState('planner')
  const url=new URL('#'+target,document.baseURI).href
  return <section className="panel stack">
    <h2 className="row"><PanelsTopLeft size={20} className="purple"/> Stream Deck</h2>
    <p className="small muted">Lege in der Stream-Deck-App unter „System“ eine „Webseite“ auf eine Taste. Füge den Link ein, um die Ansicht im Standardbrowser für das zuletzt gewählte Dorf zu öffnen.</p>
    <div className="row">
      <select aria-label="Ansicht für Stream Deck" value={target} onChange={event=>setTarget(event.target.value)}>
        {destinations.map(([hash,label])=><option key={hash} value={hash}>{label}</option>)}
      </select>
      <input style={{flex:'1 1 270px'}} aria-label="Direktlink" value={url} readOnly onFocus={e=>e.target.select()}/>
      <button className="btn" onClick={async()=>{
        try{await navigator.clipboard.writeText(url);toast('Link kopiert')}
        catch{toast('Bitte den Direktlink im Textfeld kopieren.')}
      }}><Copy size={17}/> Link kopieren</button>
    </div>
  </section>
}
