import {useRef, useState} from 'react'
import {Check, Copy, Globe, RefreshCw, X} from 'lucide-react'
import {fetchPublicIp} from '../services/publicIp'
import './publicIp.css'

export function PublicIp(){
  const [ip,setIp]=useState('')
  const [busy,setBusy]=useState(false)
  const [failed,setFailed]=useState(false)
  const [copy,setCopy]=useState<'ready'|'copied'|'manual'>('ready')
  const field=useRef<HTMLInputElement>(null)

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
      <p>Trage diese IPv4 im <a className="purple underline" href="https://developer.clashofclans.com/" target="_blank" rel="noreferrer">Supercell-Entwicklerportal</a> unter „Allowed IP Addresses“ ein. Prüfe sie nach einem Netzwerk- oder VPN-Wechsel erneut.</p>
    </>:failed?<p className="ip-failure" role="alert">IPv4 nicht verfügbar. Prüfe deine Verbindung oder ob dein Browser ipify blockiert.</p>
      :<p>Auf Klick ermittelt ipify deine öffentliche IPv4. Spielertag und Schlüssel werden dabei nicht übertragen.</p>}
  </div>
}
