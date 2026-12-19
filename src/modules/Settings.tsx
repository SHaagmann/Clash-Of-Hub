import { PublicIp } from '../components/PublicIp'
import { WindowsDownload } from '../components/WindowsDownload'
import { desktop } from '../services/desktop'
import { StreamDeck } from '../components/StreamDeck'
import { useState } from 'react'
import { Bell, BookOpen, KeyRound, Database, Hammer, RefreshCw, ShieldCheck } from 'lucide-react'
import type { GlobalProps } from '../types'
import { plan } from '../services/planner'
import { Transfer } from './Accounts'

function SettingsSync({props}:{props:GlobalProps}){
  const {account,update,sync,syncing,syncErrors}=props
  return <section className="panel stack">
    <div className="between">
      <h2 className="row"><KeyRound size={20} className="purple"/> Synchronisierung</h2>
      <a className="btn compact" target="_blank" rel="noreferrer" href="https://github.com/SHaagmann/Clash-Of-Hub/blob/main/docs/sync.md"><BookOpen size={15}/> Anleitung</a>
    </div>
    <p className="small muted">Du kannst denselben Entwickler-Schlüssel für mehrere Dörfer verwenden. Beim Abruf sendet ClashHub Spielertag und Schlüssel direkt an Supercell. Gebäude, Mauern und laufende Upgrades kannst du <a href="#accounts?import=1" className="purple underline">aus dem Spiel importieren</a>.</p>
    <PublicIp account={account}/>
    {desktop?<p className="small gold">Windows · Lass ClashHub.exe und den Browser-Tab für den automatischen Abruf geöffnet.</p>:<WindowsDownload/>}
    <div className="between">
      <strong>{account.name}</strong>
      <span className="badge">{account.demo?'Demo':account.hasKey?'Schlüssel gespeichert':'Kein Schlüssel'}</span>
    </div>
    {account.hasKey&&<>
      <label className="account-toggle">
        <input type="checkbox" checked={account.autoSync} onChange={event=>update({autoSync:event.target.checked})}/>
        <span>Automatisch synchronisieren
          <span className="small muted">Alle 30 Minuten, solange ClashHub geöffnet ist.</span>
        </span>
      </label>
      {syncErrors[account.id]&&<p role="alert" className="small account-error">{syncErrors[account.id]}</p>}
    </>}
    <div className="row">
      <a className="btn" href={account.demo?'#accounts?new=1':'#accounts?api=1'}>
        {account.demo?'Eigenes Dorf hinzufügen':account.hasKey?'Schlüssel verwalten':'API-Schlüssel hinzufügen'}
      </a>
      {account.hasKey&&<button className="btn" disabled={syncing} onClick={()=>void sync(account)}><RefreshCw size={16}/>Jetzt synchronisieren</button>}
    </div>
    <p className="small muted">Verwende ein privates Browserprofil. Wer darin ClashHub öffnen kann, kann auch die gespeicherten Schlüssel nutzen.</p>
  </section>
}

function Notifications({ props }: { props: GlobalProps }) {
  const { state, save, toast } = props
  const available = 'Notification' in window && window.isSecureContext
  const [permission, setPermission] = useState(available ? Notification.permission : 'denied')
  return <section className="panel stack">
    <h2 className="row"><Bell size={20} className="purple"/> Mitteilungen</h2>
    <label className="account-toggle">
      <input type="checkbox" checked={state.notify && permission === 'granted'}
        disabled={!available || permission === 'denied'} onChange={async event => {
          if (!event.target.checked) return save({notify: false})
          try {
            const result = await Notification.requestPermission()
            setPermission(result)
            save({notify: result === 'granted'})
            if (result !== 'granted') toast('Keine Berechtigung für Mitteilungen.')
          } catch { toast('Mitteilungen sind in diesem Browser nicht verfügbar.') }
        }}/>
      <span>Bei fertigen Upgrades benachrichtigen
        <span className="small muted">Für laufende Timer, solange die App geöffnet und der Browser aktiv ist.</span>
      </span>
    </label>
    {!available ? <p className="small muted">Dieser Browser unterstützt hier keine Mitteilungen. Auf dem iPhone ist die Installation auf dem Home-Bildschirm erforderlich.</p>
      : permission === 'denied' && <p className="small muted">Du kannst Mitteilungen in den Website-Einstellungen deines Browsers erlauben und die Seite neu laden.</p>}
  </section>
}

export default function Settings(props: GlobalProps) {
  const { account, update } = props
  const occupied = (v: 'home' | 'builder') => plan(account, props.data, v)
    .filter(s => s.job.started && s.lane.startsWith('Bauarbeiter')).length
  const busyHome = occupied('home'), busyBase = occupied('builder')
  return <div className="stack">
    <section className="panel stack">
      <div className="between">
        <h2 className="row"><Hammer size={20} className="purple"/> Bauplanung</h2>
        <span className="badge">{account.name}</span>
      </div>
      <div className="grid3">
        <label className="field">Bauarbeiter im Heimatdorf
          <select value={account.builders} onChange={e => update({builders: Number(e.target.value)})}>
            {[1,2,3,4,5,6].map(n => <option key={n} disabled={n < busyHome}>{n}</option>)}
          </select>
        </label>
        <label className="field">Bauarbeiter in der Basis
          <select value={account.baseBuilders} onChange={e => update({baseBuilders: Number(e.target.value)})}>
            {[1,2].map(n => <option key={n} disabled={n < busyBase}>{n}</option>)}
          </select>
        </label>
        <label className="field">Gold-Pass-Rabatt
          <select value={account.pass} onChange={e => update({pass: Number(e.target.value)})}>
            {[0,10,15,20].map(n => <option key={n} value={n}>{n ? n + ' %' : 'Kein Rabatt'}</option>)}
          </select>
        </label>
      </div>
      <p className="small muted">Änderungen werden sofort für diesen Account gespeichert.</p>
    </section>
    <div className="grid2">
      <SettingsSync props={props}/>
      <div className="stack">
        <Notifications props={props}/>
        <section className="panel stack">
          <h2 className="row"><Database size={20} className="purple"/> Lokale Daten</h2>
          <p className="small muted">Das Backup enthält alle Accounts, den Verlauf und deine Pläne. API-Schlüssel und Browserberechtigungen sind ausgeschlossen.</p>
          <div className="row"><Transfer {...props}/></div>
        </section>
      </div>
    </div>
    <StreamDeck {...props}/>
    <section className="panel stack">
      <h2 className="row"><ShieldCheck size={20} className="purple"/> Quellen und Hinweise</h2>
      <p className="small muted">Spieldaten und Grafiken von <a className="gold" href="https://github.com/ClashKingInc/ClashKingAssets" target="_blank" rel="noreferrer">ClashKing</a>. Weitere Informationen zu den <a className="gold" href="https://github.com/SHaagmann/Clash-Of-Hub/blob/main/docs/sources.md" target="_blank" rel="noreferrer">Datenquellen</a> und <a className="gold" href="https://github.com/SHaagmann/Clash-Of-Hub/blob/main/docs/art.md" target="_blank" rel="noreferrer">Bildnachweisen</a>.</p>
      <p className="small muted" lang="en">This material is unofficial and is not endorsed by Supercell. For more information see Supercell’s <a className="gold" href="https://supercell.com/en/fan-content-policy/" target="_blank" rel="noreferrer">Fan Content Policy</a>.</p>
    </section>
  </div>
}
