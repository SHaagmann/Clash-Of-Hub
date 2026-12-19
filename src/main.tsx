import {createRoot} from 'react-dom/client'
import './styles.css'
import {App} from './App'
import {load} from './services/database'
import type {Item} from './types'

const root=createRoot(document.getElementById('root')!)
root.render(<div className="boot"><img width="66" src="./crest.svg" alt="ClashHub"/>Dorf wird geladen …</div>)

async function start(){
  const response=await fetch(import.meta.env.BASE_URL+'gamedata/v1.json')
  if(!response.ok)throw Error('Spieldaten fehlen')
  const data:Item[]=await response.json()
  const state=await load(data)
  root.render(<App initial={state} data={data}/>)
}

start().catch(()=>{
  root.render(<div className="boot">
    <img width="66" src="./crest.svg" alt="ClashHub"/>
    <h2>Dein Dorf konnte nicht geladen werden</h2>
    <p>Prüfe deine Verbindung und erlaube die lokale Speicherung in deinem Browser.</p>
    <button className="btn primary" onClick={()=>location.reload()}>Erneut versuchen</button>
  </div>)
})
