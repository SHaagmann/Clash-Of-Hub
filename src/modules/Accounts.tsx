import { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, Check, ChevronRight, CirclePlus, CloudDownload, GitCompare, Medal, Pencil, RefreshCw, Shield, Trash2, Trophy, Users } from 'lucide-react'
import { Art } from '../components/Art'
import { Modal } from '../components/Modal'
import { backup, fetchPlayer, hallMax, MAX_BACKUP_SIZE, newAccount, previousHallLevels, readImport, tagOf } from '../services/accounts'
import type { Account, GlobalProps } from '../types'
import { entries, fmt, summary } from '../utils/game'
import './accounts.css'

function errorText(error: unknown) {
  return error instanceof SyntaxError ? 'Der Inhalt ist kein gültiges JSON.'
    : error instanceof Error ? error.message : 'Bitte Eingaben prüfen.'
}

export function Transfer(props: GlobalProps) {
  const { state, data, toast, save } = props
  const [dialog, setDialog] = useState(false)
  const [json, setJson] = useState('')
  const [preview, setPreview] = useState<ReturnType<typeof readImport>>()
  const [error, setError] = useState('')
  function exportFile() {
    const blob = new Blob([backup(state)], { type: 'application/json' })
    const anchor = document.createElement('a')
    anchor.href = URL.createObjectURL(blob)
    anchor.download = 'ClashHub-' + new Date().toISOString().slice(0, 10) + '.json'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(anchor.href), 5000)
  }
  function inspect(value: string) {
    setError('')
    try {
      setPreview(readImport(JSON.parse(value), state, data))
      setJson(value)
    } catch (e) { setError(errorText(e)) }
  }
  function close() {
    setDialog(false)
    setJson('')
    setPreview(undefined)
    setError('')
  }

  return <>
    <button className="btn" onClick={() => setDialog(true)}><ArrowUpFromLine size={16}/> Importieren</button>
    <button className="btn" onClick={exportFile}><ArrowDownToLine size={16}/> Backup speichern</button>
    {dialog && <Modal title="Daten importieren" onClose={close}>
      <div className="stack">
        {!preview ? <>
          <p className="muted">Lade ein ClashHub-Backup, einen Dorfexport aus dem Spiel oder ein Spielerprofil der CoC-API. Die Datei bleibt auf deinem Gerät.</p>
          <label className="field">JSON-Datei auswählen
            <input type="file" accept=".json,application/json" onChange={async event => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (!file) return
              if (file.size > MAX_BACKUP_SIZE) return setError('Bitte wähle eine Datei bis 25 MB.')
              try { inspect(await file.text()) }
              catch { setError('Die Datei ließ sich nicht öffnen.') }
            }}/>
          </label>
          <label className="field">Oder JSON einfügen
            <textarea rows={5} value={json} onChange={e => setJson(e.target.value)} maxLength={MAX_BACKUP_SIZE} placeholder={'{ "tag": "#…", … }'}/>
          </label>
          {error && <p className="account-error" role="alert">{error}</p>}
          <button className="btn primary" disabled={!json.trim()} onClick={() => inspect(json)}>Import prüfen</button>
        </> : <>
          {preview.type === 'backup' ? <>
            <h3>Backup mit {preview.patch.accounts.length} Accounts</h3>
            <p className="account-error">Dieses Backup ersetzt alle lokalen Accounts, Verläufe und Baupläne. Die automatische Synchronisierung wird deaktiviert.</p>
            <button className="btn" onClick={exportFile}>Vorher lokale Daten sichern</button>
          </> : <>
            <div className="row">
              <Art name={'th-' + preview.account.th} size={64}/>
              <div><h3>{preview.account.name}</h3>
                <span className="small muted">{preview.account.tag} · Rathaus {preview.account.th}</span></div>
            </div>
            <p>{preview.overwrite ? 'Der Account mit diesem Tag wird aktualisiert.' : 'Ein neuer Account wird angelegt.'} {preview.type === 'api'
              ? 'Deine Gebäude, Mauern und Timer bleiben erhalten.'
              : 'Erkannte Gebäude und Mauern werden übernommen. Prüfe anschließend die Zuordnung gleicher Gebäude und laufende Timer im Planer.'}</p>
          </>}
          <div className="between">
            <button className="btn" onClick={close}>Abbrechen</button>
            <button className="btn primary" onClick={() => {
              try {
                // Re-read against the current accounts in case a sync just finished.
                if (preview.type === 'backup') save(preview.patch)
                else {
                  const current = readImport(JSON.parse(json), state, data)
                  if (current.type === 'backup' || current.overwrite !== preview.overwrite) {
                    close()
                    return toast('Account geändert. Bitte Import erneut prüfen.')
                  }
                  save(current.patch)
                }
                close()
                toast('Daten importiert.')
              } catch (e) { setError(errorText(e)) }
            }}>{preview.type === 'backup' ? 'Alle Daten ersetzen' : 'Jetzt importieren'}</button>
          </div>
          {error && <p role="alert" className="account-error">{error}</p>}
        </>}
      </div>
    </Modal>}
  </>
}

function AccountForm({ props, existing, close }: {
  props: GlobalProps; existing?: Account; close: () => void
}) {
  const { data, state, toast, navigate } = props
  const latest = useRef(props)
  useEffect(() => { latest.current = props }, [props])
  const [byTag, setByTag] = useState(false)
  const [prefill, setPrefill] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [th, setTh] = useState(existing?.th ?? Math.min(15, hallMax(data, 'home')))
  const [bh, setBh] = useState(existing?.bh ?? 0)
  const [name, setName] = useState(existing?.name ?? '')
  const [tag, setTag] = useState(existing?.tag ?? '')

  return <Modal title={existing ? 'Account bearbeiten' : 'Account hinzufügen'} onClose={() => { if (!busy) close() }}>
    <form className="stack" onSubmit={async event => {
      event.preventDefault()
      const fields = new FormData(event.currentTarget)
      setError('')
      try {
        const cleanTag = existing?.demo ? existing.tag : tag.trim() || byTag ? tagOf(tag) : ''
        if (cleanTag && state.accounts.some(a => a.id !== existing?.id && !a.demo && a.tag === cleanTag)) {
          throw new Error('Diesen Spielertag hast du bereits hinzugefügt.')
        }
        if (!byTag && !name.trim()) throw new Error('Bitte gib einen Namen ein.')
        const current = state.accounts.find(a => a.id === existing?.id)
        const next: Account = {
          ...(current ?? newAccount(name.trim(), th)), name: name.trim(), tag: cleanTag, th, bh,
          trophies: Number(fields.get('trophies')), builderTrophies: Number(fields.get('builderTrophies')),
          autoSync: !!current?.autoSync && current.tag === cleanTag,
        }
        if (byTag) {
          setBusy(true)
          Object.assign(next, await fetchPlayer(next, data, state.proxy))
        }
        if (prefill && !existing) {
          next.levels = { ...previousHallLevels(next, data), ...next.levels }
        }
        const accounts = latest.current.state.accounts
        latest.current.save({
          accounts: existing ? accounts.map(a => a.id === next.id ? next : a) : [...accounts, next],
          active: next.id,
        })
        toast(existing ? 'Account gespeichert.' : 'Account hinzugefügt.')
        close()
      } catch (e) {
        setError(errorText(e))
        setBusy(false)
      }
    }}>
      {!existing && <div className="tabs">
        <button type="button" className={!byTag ? 'active' : ''} onClick={() => { setByTag(false); setError('') }}>Manuell</button>
        <button type="button" className={byTag ? 'active' : ''} onClick={() => { setByTag(true); setError('') }}>Per Spielertag</button>
      </div>}
      {!byTag && <label className="field">Accountname
        <input required value={name} onChange={e => setName(e.target.value)} placeholder="Mein Dorf" maxLength={64}/>
      </label>}
      {!existing?.demo && <label className="field">Spielertag{!byTag && ' (optional)'}
        <input placeholder="#2PPYQ8G" value={tag} onChange={e => setTag(e.target.value)} maxLength={16} required={byTag} spellCheck={false} autoComplete="off"/>
      </label>}
      {byTag ? state.proxy
        ? <p className="small muted">Dein Tag wird an {new URL(state.proxy).host} gesendet. Gebäude, Mauern und laufende Timer kannst du danach ergänzen.</p>
        : <div className="stack">
          <p className="muted">Für den Abruf per Spielertag brauchst du einen eigenen API-Proxy. Ohne Proxy kannst du dein Dorf manuell anlegen oder einen Dorfexport importieren.</p>
          <button type="button" className="btn" onClick={() => { close(); navigate('settings') }}>Proxy einrichten <ChevronRight size={16}/></button>
        </div>
        : <>
          <div className="account-fields">
            <label className="field">Rathaus
              <select value={th} onChange={e => setTh(Number(e.target.value))}>
                {Array.from({ length: hallMax(data, 'home') }, (_, i) => <option key={i} value={i + 1}>Level {i + 1}</option>)}
              </select>
            </label>
            <label className="field">Bauarbeiterhalle
              <select value={bh} onChange={e => setBh(Number(e.target.value))}>
                <option value="0">Gesperrt</option>
                {Array.from({ length: hallMax(data, 'builder') }, (_, i) => <option key={i} value={i + 1}>Level {i + 1}</option>)}
              </select>
            </label>
            <label className="field">Trophäen · Heimatdorf
              <input name="trophies" type="number" defaultValue={existing?.trophies ?? 0} min="0" max="9999999" required/>
            </label>
            <label className="field">Trophäen · Basis
              <input name="builderTrophies" type="number" defaultValue={existing?.builderTrophies ?? 0} min="0" max="9999999" required/>
            </label>
          </div>
        </>}
      {!existing && <label className="account-toggle">
        <input type="checkbox" checked={prefill} onChange={e => setPrefill(e.target.checked)}/>
        <span>Vorherige Hallenstufen als maximiert übernehmen
          <span className="muted small">Du kannst alle Level im Tracker korrigieren.</span>
        </span>
      </label>}
      {existing && (existing.th > th || existing.bh > bh) && <p className="account-error">Niedrigere Hallenstufen können erfasste Level und laufende Pläne zurücksetzen. Sichere dein Dorf vor dem Wechsel.</p>}
      {error && <p className="account-error" role="alert">{error}</p>}
      <div className="between">
        <button className="btn" type="button" disabled={busy} onClick={close}>Abbrechen</button>
        <button className="btn primary" disabled={busy || (byTag && !state.proxy)}>{busy ? 'Wird geladen …' : existing ? 'Speichern' : byTag ? 'Profil laden' : 'Account anlegen'}</button>
      </div>
    </form>
  </Modal>
}

function requestedDialog() {
  const query = new URLSearchParams(location.hash.split('?')[1])
  return query.has('new') ? 'new' : query.has('edit') ? 'edit' : undefined
}

export default function Accounts(props: GlobalProps) {
  const { account, state, data, save, sync, syncing, toast, navigate, village } = props
  const [form, setForm] = useState<Account | 'new' | undefined>(() => {
    const dialog = requestedDialog()
    return dialog === 'edit' ? account : dialog
  })
  const [removing, setRemoving] = useState<Account>()
  const [awards, setAwards] = useState(false)
  useEffect(() => {
    function open() {
      const dialog = requestedDialog()
      setForm(dialog === 'edit' ? account : dialog)
    }
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [account])
  function closeForm() {
    setForm(undefined)
    if (requestedDialog()) history.replaceState(null, '', '#accounts')
  }
  function remove(a: Account) {
    const accounts = state.accounts.filter(item => item.id !== a.id)
    if (!accounts.length) accounts.push(newAccount('Mein Dorf', 1))
    save({ accounts, active: account.id === a.id ? accounts[0].id : account.id })
    setRemoving(undefined)
    toast('Account gelöscht.')
  }
  const totalStars = account.achievements.reduce((n, a) => n + a.stars, 0)
  return <div className="stack">
    <div className="between">
      <button className="btn primary" onClick={() => setForm('new')}><CirclePlus size={18}/> Account hinzufügen</button>
      <div className="row"><Transfer {...props}/></div>
    </div>
    <div className="grid2">
      {state.accounts.map(a => {
        const active = a.id === account.id
        const base = village === 'builder'
        const stats = summary(entries(a, data, village))
        return <section className={'panel stack account-card' + (active ? ' selected' : '')} key={a.id}>
          <div className="between">
            <div className="row account-profile">
              <Art name={base && a.bh ? 'bh-' + a.bh : 'th-' + a.th} size={60}/>
              <div><h3>{a.name}</h3><span className="muted small">{a.tag || 'Manueller Account'}</span></div>
            </div>
            <div className="row">
              {a.demo && <span className="badge">Demo</span>}
              {active && <span className="account-active"><Check size={14}/> Aktiv</span>}
            </div>
          </div>
          <div>
            <div className="between small">
              <span>{base ? 'Bauarbeiterhalle ' + (a.bh || 'gesperrt') : 'Rathaus ' + a.th} · {stats.percent} %</span>
              <span className="row gold"><Trophy size={15}/>{fmt(base ? a.builderTrophies : a.trophies)}</span>
            </div>
            <div className="bar account-progress"><i style={{width: stats.percent + '%'}}/></div>
          </div>
          <div className="between">
            {active ? <button className="btn compact" onClick={() => navigate('dashboard')}>Dashboard <ChevronRight size={16}/></button>
              : <button className="btn compact" onClick={() => save({active: a.id})}>Auswählen</button>}
            <div className="row">
              <button className="icon-btn" aria-label={a.name + ' bearbeiten'} onClick={() => setForm(a)}><Pencil size={16}/></button>
              <button className="icon-btn" aria-label={a.name + ' löschen'} onClick={() => setRemoving(a)}><Trash2 size={16}/></button>
            </div>
          </div>
        </section>
      })}
    </div>
    <section className="panel stack">
      <div className="between">
        <h2 className="row"><Users size={20} className="purple"/> {account.name}</h2>
        {state.accounts.length > 1 && <button className="btn compact" onClick={() => navigate('statistics')}><GitCompare size={16}/> Accounts vergleichen</button>}
      </div>
      <div className="account-stats">
        <div><span className="row muted small"><Shield size={15}/> Clan</span><strong>{account.clan || '–'}</strong></div>
        <div><span className="muted small">Gespendet</span><strong>{fmt(account.donations)}</strong></div>
        <div><span className="muted small">Erhalten</span><strong>{fmt(account.received)}</strong></div>
        <div><span className="row muted small"><Medal size={15}/> Erfolgssterne</span>
          {account.achievements.length ?
            <button className="row gold" onClick={() => setAwards(true)}><strong>{totalStars}</strong><ChevronRight size={16}/></button> : <strong>–</strong>}
        </div>
      </div>
      <div className="between">
        <p className="small muted">{account.demo ? 'Demo mit Beispieldaten.' :
          account.synced ? 'Spielerprofil abgerufen am ' + new Date(account.synced).toLocaleString('de-DE') :
          'Noch kein Spielerprofil importiert.'}</p>
        {!account.demo && (account.tag && state.proxy
          ? <button className="btn compact" disabled={syncing} onClick={() => void sync(account)}><RefreshCw size={15}/> Synchronisieren</button>
          : <button className="btn compact" onClick={() => account.tag ? navigate('settings') : setForm(account)}><CloudDownload size={15}/>{account.tag ? 'Proxy einrichten' : 'Spielertag ergänzen'}</button>)}
      </div>
    </section>
    <p className="small muted">ClashHub speichert deine Daten nur in diesem Browser. Für einen Gerätewechsel oder vor dem Löschen von Websitedaten solltest du ein Backup speichern.</p>
    {form && <AccountForm props={props} existing={form === 'new' ? undefined : form} close={closeForm}/>}
    {removing && <Modal title="Account löschen?" onClose={() => setRemoving(undefined)}>
      <div className="stack">
        <p>„{removing.name}“ mit allen lokalen Plänen und dem Verlauf dauerhaft löschen? Dein Account im Spiel bleibt bestehen.</p>
        {state.accounts.length === 1 && <p className="muted">Danach startest du mit einem leeren Dorf.</p>}
        <div className="between">
          <button className="btn" onClick={() => setRemoving(undefined)}>Abbrechen</button>
          <button className="btn danger" onClick={() => remove(removing)}>Löschen</button>
        </div>
      </div>
    </Modal>}
    {awards && <Modal title="Erfolge" onClose={() => setAwards(false)}>
      <div className="stack">
        {account.achievements.map((a, i) => <div key={i}>
          <div className="between"><b>{a.name}</b><span className="gold">{'★'.repeat(a.stars)}{'☆'.repeat(3 - a.stars)}</span></div>
          <span className="small muted">{fmt(a.value)} / {fmt(a.target)}</span>
        </div>)}
      </div>
    </Modal>}
  </div>
}
