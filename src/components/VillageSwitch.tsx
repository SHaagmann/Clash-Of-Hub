import {House,Moon,ChevronDown} from 'lucide-react'
import type {GlobalProps} from '../types'

export function VillageSwitch({state,save,account}:GlobalProps){
  const home=state.village==='home'
  return <label className="village-switch">
    {home?<House size={16}/>:<Moon size={16}/>}
    {home?'Heimatdorf':'Bauarbeiterbasis'}
    <ChevronDown size={15}/>
    <select aria-label="Dorf wechseln" value={state.village} onChange={e=>{
      if(!account.bh&&e.target.value==='builder')location.hash='accounts?edit=1'
      else save({village:e.target.value==='builder'?'builder':'home'})
    }}>
      <option value="home">Heimatdorf</option>
      <option value="builder">Bauarbeiterbasis{!account.bh?' einrichten':''}</option>
    </select>
  </label>
}
