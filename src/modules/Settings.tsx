import { StreamDeck } from '../components/StreamDeck'
import { useState } from 'react'
import { Bell, BookOpen, Cloud, Database, Hammer, RefreshCw, ShieldCheck } from 'lucide-react'
import type { GlobalProps } from '../types'
import { plan } from '../services/planner'
import { proxyOf } from '../services/accounts'
import { Transfer } from './Accounts'

function SettingsProxy({ props }: { props: GlobalProps }) {
  const { state, save, update, account, sync, syncing, toast, navigate } = props
  const [value, setValue] = useState(state.proxy)
  const [error, setError] = useState('')
  const ready = state.proxy && value === state.proxy && account.tag && !account.demo
  return <section className="panel stack">
    <div className="between">
      <h2 className="row"><Cloud size={20} className="purple"/> Synchronisierung</h2>
      <a className="btn compact" target="_blank" rel="noreferrer" href="https://github.com/SHaagmann/Clash-Of-Hub/blob/main/docs/sync.md"><BookOpen size={15}/> Anleitung</a>
    </div>
    <p className="muted small">Nutze nur einen vertrauten Proxy. Er erhält deinen Spielertag. Der API-Schlüssel bleibt auf deinem Server. Gebäude, Mauern und Timer ergänzt du separat.</p>
    <form className="stack" onSubmit={event => {
      event.preventDefault()
      try {
        const proxy = proxyOf(value)
        if (proxy !== state.proxy) {
          save({proxy, accounts: state.accounts.map(a => ({...a, autoSync: false}))})
        }
        setValue(proxy)
        setError('')
        toast(proxy ? 'API-Proxy gespeichert.' : 'API-Proxy entfernt.')
      } catch (e) { setError(e instanceof Error ? e.message : 'Bitte Proxy-URL prüfen.') }
    }}>
      <label className="field">Basis-URL des API-Proxys
        <input type="url" placeholder="https://proxy.example.org" autoComplete="off" spellCheck={false} value={value}
          onChange={event => { setValue(event.target.value); setError('') }}/>
      </label>
      {error && <p className="account-error" role="alert">{error}</p>}
      {value !== state.proxy && state.accounts.some(a => a.autoSync) &&
        <p className="muted small">Bei einem Proxywechsel wird die Automatik für alle Accounts deaktiviert.</p>}
      <div className="row">
        <button className="btn" disabled={value === state.proxy}>{value.trim() || !state.proxy ? 'URL speichern' : 'Proxy entfernen'}</button>
        {ready && <button className="btn" type="button" disabled={syncing} onClick={() => void sync(account)}>
          <RefreshCw size={16}/> Jetzt synchronisieren
        </button>}
      </div>
    </form>
    {account.demo || !account.tag ?
      <div className="between small">
        <p className="muted">Zum Synchronisieren brauchst du einen eigenen Account mit Spielertag.</p>
        <button className="btn compact" onClick={() => navigate('accounts')}>Zu den Accounts</button>
      </div>
      : <label className="account-toggle">
        <input type="checkbox" checked={account.autoSync} disabled={!ready} onChange={e => update({autoSync: e.target.checked})}/>
        <span>Automatisch synchronisieren
          <span className="small muted">Für {account.name} alle 30 Minuten, solange ClashHub geöffnet ist.</span>
        </span>
      </label>}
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
      <SettingsProxy props={props} key={props.state.proxy}/>
      <div className="stack">
        <Notifications props={props}/>
        <section className="panel stack">
          <h2 className="row"><Database size={20} className="purple"/> Lokale Daten</h2>
          <p className="small muted">Das Backup enthält alle Accounts, den Verlauf und deine Pläne. Proxy und Browserberechtigungen bleiben auf diesem Gerät.</p>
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
