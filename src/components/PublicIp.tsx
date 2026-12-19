import {useEffect, useRef, useState} from 'react'
import {Check, Copy, Globe, RefreshCw, X} from 'lucide-react'
import {fetchPublicIp} from '../services/publicIp'
import {compareIp, type KeyInfo} from '../services/keyInfo'
import {keyInfoFor} from '../services/credentials'
import {readToken} from '../services/database'
import type {Account} from '../types'
import './publicIp.css'

export function PublicIp({account,entered}:{account?:Account;entered?:KeyInfo}){
  const [ip,setIp]=useState('')
  const [busy,setBusy]=useState(false)
  const [failed,setFailed]=useState(false)
  const [copy,setCopy]=useState<'ready'|'copied'|'manual'>('ready')
  const field=useRef<HTMLInputElement>(null)
  const [stored,setStored]=useState<KeyInfo>()
  const info=entered??stored
  const result=compareIp(ip,info?.networks)
  const canCompare=entered||account?.hasKey

  useEffect(()=>{
    setStored(undefined)
    if(!ip||entered||!account?.hasKey||account.demo)return
    let active=true
    readToken(account).then(token=>{
      if(active)setStored(keyInfoFor(token))
    }).catch(()=>{
      if(active)setStored({problem:'Gespeicherter Schlüssel nicht lesbar. Bitte gib ihn erneut ein.'})
    })
    return ()=>{active=false}
  },[ip,entered,account])

  async function lookup(){
    setBusy(true)
    setFailed(false)
    setCopy('ready')
    setIp('')
    try{setIp(await fetchPublicIp())}
    catch{setFailed(true)}
    finally{setBusy(false)}
  }

  async function copyIp(){
    try{
      await navigator.clipboard.writeText(ip)
      setCopy('copied')
    }catch{
      field.current?.focus()
      field.current?.select()
      setCopy('manual')
    }
  }

  return <div className="public-ip" aria-live="polite">
    <div className="between">
      <strong><Globe size={16}/> IP-Freigabe</strong>
      {!ip?<button type="button" className="btn compact" disabled={busy} onClick={lookup}>
        {busy?'Wird ermittelt …':failed?'Erneut versuchen':'IP-Adresse anzeigen'}
      </button>:<div className="ip-actions">
        <button type="button" aria-label="IP-Adresse aktualisieren" className="icon-btn" onClick={lookup}><RefreshCw size={15}/></button>
        <button type="button" aria-label="IP-Adresse ausblenden" className="icon-btn" onClick={()=>setIp('')}><X size={16}/></button>
      </div>}
    </div>
    {ip?<>
      <div className="ip-result">
        <input aria-label="Öffentliche IPv4-Adresse" value={ip} readOnly ref={field} onFocus={e=>e.target.select()}/>
        <button type="button" className="btn compact" onClick={copyIp}>
          {copy==='copied'?<Check size={15}/>:<Copy size={15}/>}{copy==='copied'?'Kopiert':'Kopieren'}
        </button>
      </div>
      {copy==='manual'&&<p className="gold">Bitte kopiere die markierte Adresse manuell.</p>}
      {info?.problem?(entered?null:<p className="ip-failure">{info.problem}</p>)
      :result==='match'?<p className="ip-success">Die IP passt zur Freigabe im {entered?'eingegebenen':'gespeicherten'} Schlüssel. Ob der Schlüssel aktiv ist, prüft Supercell beim Profilabruf.</p>
      :result==='mismatch'?<p className="ip-failure">Diese IP ist im {entered?'eingegebenen':'gespeicherten'} Schlüssel nicht freigegeben. Wechsle ins freigegebene Netz oder erstelle mit dieser IP einen neuen Schlüssel.</p>
      :info?<p>Keine auslesbare IPv4-Freigabe im Schlüssel. Vergleiche die Adresse im Entwicklerportal.</p>:null}
      <p>{result==='match'?'Schlüssel verwalten im ':'Trage diese IPv4 im '}<a className="purple underline" href="https://developer.clashofclans.com/" target="_blank" rel="noreferrer">Supercell-Entwicklerportal</a>{result==='match'?'.':' unter „Allowed IP Addresses“ ein.'} Nach einem Netzwerk- oder VPN-Wechsel kann sich die IP ändern.</p>
    </>:failed?<p className="ip-failure" role="alert">IPv4 nicht verfügbar. Prüfe deine Verbindung oder ob dein Browser ipify blockiert.</p>
      :<p>Auf Klick ermittelt ipify deine öffentliche IPv4. {canCompare?'ClashHub vergleicht sie lokal mit der Freigabe im Schlüssel. ':''}Spielertag und Schlüssel werden dabei nicht übertragen.</p>}
  </div>
}
