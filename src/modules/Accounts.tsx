import { useEffect, useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, Check, ChevronRight, CirclePlus, Eye, EyeOff, ExternalLink, KeyRound, ShieldCheck, GitCompare, Medal, Pencil, RefreshCw, Shield, Trash2, Trophy, Users } from 'lucide-react'
import { PublicIp } from '../components/PublicIp'
import { keyInfoFor } from '../services/credentials'
import type { KeyInfo } from '../services/keyInfo'
import { Art } from '../components/Art'
import { Modal } from '../components/Modal'
import { backup, hallMax, MAX_BACKUP_SIZE, newAccount, previousHallLevels, readImport, tagOf } from '../services/accounts'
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
            <p className="account-error">Dieses Backup ersetzt alle lokalen Accounts, Verläufe und Baupläne. Gespeicherte API-Schlüssel werden entfernt. Hinterlege sie nach dem Import erneut.</p>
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

type Editor = {mode:'manual'|'api'; account?:Account}

function AccountForm({props,editor,close}:{props:GlobalProps;editor:Editor;close:()=>void}){
  const {account:existing}=editor
  const {data,state,toast,connect,save}=props
  const [byTag,setByTag]=useState(editor.mode==='api')
  const [prefill,setPrefill]=useState(false)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [localOnly,setLocalOnly]=useState(false)
  const [auto,setAuto]=useState(existing?.hasKey?existing.autoSync:true)
  const [visible,setVisible]=useState(false)
  const [entered,setEntered]=useState<KeyInfo>()
  const [remove,setRemove]=useState(false)
  const [th,setTh]=useState(existing?.th??Math.min(15,hallMax(data,'home')))
  const [bh,setBh]=useState(existing?.bh??0)
  const [name,setName]=useState(existing?.name??'')
  const [tag,setTag]=useState(existing?.tag??'')
  const manualFields=!byTag||(!existing&&localOnly)
  const tagChanged=existing?.hasKey&&tag.trim().toUpperCase().replace(/^#/,'').replaceAll('O','0')!==existing.tag.slice(1)
  const title=existing?(byTag?'API-Schlüssel verwalten':'Account bearbeiten'):'Account hinzufügen'

  if(remove&&existing)return <Modal title="API-Schlüssel entfernen?" onClose={()=>setRemove(false)}>
    <div className="stack">
      <p>Der Schlüssel für „{existing.name}“ wird aus diesem Browser gelöscht. Deine Dorfdaten bleiben erhalten. Die automatische Synchronisierung wird ausgeschaltet.</p>
      <div className="between">
        <button className="btn" onClick={()=>setRemove(false)}>Abbrechen</button>
        <button className="btn danger" onClick={()=>{
          save({accounts:state.accounts.map(a=>a.id===existing.id?{...a,hasKey:false,autoSync:false}:a)})
          close()
          toast('API-Schlüssel entfernt.')
        }}>Schlüssel entfernen</button>
      </div>
    </div>
  </Modal>

  return <Modal title={title} onClose={()=>{if(!busy)close()}}>
    <form className="stack" autoComplete="off" onSubmit={async event=>{
      event.preventDefault()
      if(busy)return
      const form=event.currentTarget
      const fields=new FormData(form)
      setError('')
      try{
        const cleanTag=existing?.demo?existing.tag:tag.trim()||byTag?tagOf(tag):''
        if(cleanTag&&state.accounts.some(a=>a.id!==existing?.id&&!a.demo&&a.tag===cleanTag)){
          throw new Error('Diesen Spielertag hast du bereits hinzugefügt. Du kannst den Schlüssel am vorhandenen Dorf ändern.')
        }
        if(!byTag&&!name.trim())throw new Error('Bitte gib einen Namen ein.')
        const current=state.accounts.find(a=>a.id===existing?.id)
        if(existing&&current!==existing)throw new Error('Das Dorf wurde zwischenzeitlich geändert. Öffne es erneut.')
        const next:Account={...(current??newAccount(name.trim()||cleanTag,th)),tag:cleanTag}
        if(manualFields){
          next.name=name.trim()||cleanTag
          next.th=th
          next.bh=bh
          next.trophies=Number(fields.get('trophies'))
          next.builderTrophies=Number(fields.get('builderTrophies'))
        }
        if(byTag){
          setBusy(true)
          const input=form.querySelector<HTMLInputElement>('[data-api-input]')!
          next.autoSync=auto&&!localOnly
          await connect(existing,next,input.value,!localOnly,prefill)
          input.value=''
          toast(localOnly?'Dorf und Schlüssel lokal gespeichert.':'Profil geladen und Schlüssel lokal gespeichert.')
        }else{
          if(current?.tag!==cleanTag){
            next.autoSync=false
            next.hasKey=false
            next.synced=undefined
          }
          if(prefill&&!existing)next.levels={...previousHallLevels(next,data),...next.levels}
          save({accounts:existing?state.accounts.map(a=>a.id===next.id?next:a):[...state.accounts,next],active:next.id})
          toast(existing?'Account gespeichert.':'Account hinzugefügt.')
        }
        close()
      }catch(e){
        setError(errorText(e))
        setBusy(false)
      }
    }}>
      {!existing&&<div className="tabs">
        <button disabled={busy} type="button" className={byTag?'active':''} onClick={()=>{setByTag(true);setError('')}}>Per API</button>
        <button disabled={busy} type="button" className={!byTag?'active':''} onClick={()=>{setByTag(false);setError('');setVisible(false);setEntered(undefined)}}>Manuell</button>
      </div>}
      {byTag&&existing&&<div className="row">
        <Art name={'th-'+existing.th} size={48}/>
        <div><h3>{existing.name}</h3><span className="muted small">{existing.hasKey?'Schlüssel gespeichert · Zum Ersetzen neu eingeben':'Noch kein API-Schlüssel'}</span></div>
      </div>}
      {manualFields&&<label className="field">Accountname{byTag?' (optional)':''}
        <input required={!byTag} value={name} onChange={e=>setName(e.target.value)} placeholder="Mein Dorf" maxLength={64}/>
      </label>}
      {!existing?.demo&&<label className="field">Spielertag{!byTag&&' (optional)'}
        <input placeholder="#2PPYQ8G" readOnly={busy||(byTag&&!!existing?.tag)} value={tag}
          onChange={e=>setTag(e.target.value)} maxLength={16} required={byTag} spellCheck={false} autoComplete="off"/>
      </label>}
      {byTag&&<>
        <div className="field">
          <div className="between">
            <label htmlFor="village-token">{existing?.hasKey?'Neuer API-Schlüssel':'API-Schlüssel'}</label>
            <a className="purple" href="https://developer.clashofclans.com/" target="_blank" rel="noreferrer">Bei Supercell erstellen <ExternalLink size={13} className="inline"/></a>
          </div>
          <div className="account-key-input">
            <input id="village-token" data-api-input type={visible?'text':'password'} required maxLength={8192}
              aria-describedby="key-help" aria-invalid={!!entered?.problem}
              autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} readOnly={busy}
              placeholder="Entwickler-Schlüssel einfügen" onBlur={()=>setVisible(false)}
              onChange={event=>{
                const value=event.currentTarget.value
                setEntered(value.trim()?keyInfoFor(value):undefined)
                setError('')
              }}/>
            <button type="button" className="icon-btn" aria-label={visible?'Schlüssel ausblenden':'Schlüssel anzeigen'}
              onMouseDown={e=>e.preventDefault()} onClick={()=>setVisible(!visible)}>
              {visible?<EyeOff size={17}/>:<Eye size={17}/>}
            </button>
          </div>
          <p id="key-help" className={entered?.problem?'account-error':'muted'}>
            {entered?.problem??'Verwende den langen Schlüssel aus „My Account“. Den Dorf-Token aus dem Spiel brauchst du hier nicht.'}
          </p>
        </div>
        <PublicIp account={existing} entered={entered}/>
        <div className="account-key-hint small">
          <ShieldCheck size={18}/><div>
            <b>Nur in diesem Browser gespeichert</b>
            <p>Der Schlüssel geht beim Abruf direkt an Supercell und bleibt aus Backups heraus.</p>
            <details className="key-explanation">
              <summary>Warum reicht der Code aus dem Spiel nicht?</summary>
              <p>Der Spielertoken bestätigt, dass das Dorf dir gehört. ClashHub liest das Spielerprofil anhand deines Spielertags. Du kannst denselben Entwickler-Schlüssel für mehrere Dörfer eintragen.</p>
            </details>
          </div>
        </div>
        <label className="account-toggle">
          <input type="checkbox" checked={auto&&!localOnly} disabled={busy||localOnly} onChange={e=>setAuto(e.target.checked)}/>
          <span>Automatisch synchronisieren<span className="muted small">Alle 30 Minuten bei geöffneter App.</span></span>
        </label>
        <label className="account-toggle">
          <input type="checkbox" checked={localOnly} disabled={busy} onChange={e=>{setLocalOnly(e.target.checked);setError('')}}/>
          <span>Nur speichern, später abrufen</span>
        </label>
      </>}
      {manualFields&&<div className="account-fields">
        <label className="field">Rathaus
          <select value={th} onChange={e=>setTh(Number(e.target.value))}>
            {Array.from({length:hallMax(data,'home')},(_,i)=><option key={i} value={i+1}>Level {i+1}</option>)}
          </select>
        </label>
        <label className="field">Bauarbeiterhalle
          <select value={bh} onChange={e=>setBh(Number(e.target.value))}>
            <option value="0">Gesperrt</option>
            {Array.from({length:hallMax(data,'builder')},(_,i)=><option key={i} value={i+1}>Level {i+1}</option>)}
          </select>
        </label>
        <label className="field">Trophäen · Heimatdorf
          <input name="trophies" type="number" defaultValue={existing?.trophies??0} min="0" max="9999999" required/>
        </label>
        <label className="field">Trophäen · Basis
          <input name="builderTrophies" type="number" defaultValue={existing?.builderTrophies??0} min="0" max="9999999" required/>
        </label>
      </div>}
      {!existing&&<label className="account-toggle">
        <input type="checkbox" disabled={busy} checked={prefill} onChange={e=>setPrefill(e.target.checked)}/>
        <span>Vorherige Hallenstufen als maximiert übernehmen
          <span className="muted small">Gebäude und Mauern kannst du im Tracker korrigieren.</span>
        </span>
      </label>}
      {tagChanged&&<p className="account-error">Bei einem Tag-Wechsel wird der bisherige Schlüssel entfernt. Für ein anderes Dorf lege einen neuen Account an.</p>}
      {existing&&(existing.th>th||existing.bh>bh)&&<p className="account-error">Niedrigere Hallenstufen können erfasste Level und laufende Pläne zurücksetzen. Sichere dein Dorf vor dem Wechsel.</p>}
      {error&&<p className="account-error" role="alert">{error}</p>}
      <div className="between">
        <button className="btn" type="button" disabled={busy} onClick={close}>Abbrechen</button>
        <button className="btn primary" disabled={busy}>{busy?'Wird gespeichert …':byTag?(localOnly?'Lokal speichern':'Dorf laden & speichern'):existing?'Speichern':'Account anlegen'}</button>
      </div>
      {byTag&&existing?.hasKey&&<button type="button" disabled={busy} className="btn danger" onClick={()=>setRemove(true)}>
        <Trash2 size={15}/>Schlüssel entfernen
      </button>}
    </form>
  </Modal>
}

function requestedDialog(account:Account):Editor|undefined{
  const query=new URLSearchParams(location.hash.split('?')[1])
  if(query.has('new'))return {mode:'api'}
  if(query.has('edit'))return {mode:'manual',account}
  if(query.has('api'))return {mode:'api',account:account.demo?undefined:account}
}

export default function Accounts(props: GlobalProps) {
  const { account, state, data, save, sync, syncAll, syncErrors, syncing, toast, navigate, village } = props
  const [form, setForm] = useState<Editor|undefined>(()=>requestedDialog(account))
  const connected = state.accounts.filter(a=>a.hasKey&&!a.demo&&a.tag)
  const [removing, setRemoving] = useState<Account>()
  const [awards, setAwards] = useState(false)
  useEffect(() => {
    function open() {
      setForm(requestedDialog(account))
    }
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [account])
  function closeForm() {
    setForm(undefined)
    if (requestedDialog(account)) history.replaceState(null, '', '#accounts')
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
      <div className="row">
        <button className="btn primary" onClick={() => setForm({mode:'api'})}><CirclePlus size={18}/> Account hinzufügen</button>
        {connected.length>1&&<button className="btn" disabled={syncing} onClick={()=>void syncAll()}><RefreshCw size={16}/>Alle synchronisieren</button>}
      </div>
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
          {!a.demo&&<div className="account-connection">
            <div className="between">
              <button className="account-key-link" onClick={()=>setForm({mode:'api',account:a})}
                aria-label={'API-Schlüssel für '+a.name}>
                <KeyRound size={16}/>{a.hasKey?'Schlüssel verwalten':'API-Schlüssel hinzufügen'}
              </button>
              {a.hasKey&&<button className="icon-btn" title="Dorf synchronisieren" disabled={syncing} onClick={()=>void sync(a)}
                aria-label={a.name+' synchronisieren'}><RefreshCw size={16}/></button>}
            </div>
            {a.hasKey&&<p className="muted small">{a.autoSync?'Automatisch · 30 Min.':'Manuell'} · {a.synced?'Zuletzt '+new Date(a.synced).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}):'Noch kein Abruf'}</p>}
            {a.hasKey&&syncErrors[a.id]&&<p className="account-error small" role="alert">{syncErrors[a.id]}</p>}
          </div>}
          <div className="between">
            {active ? <button className="btn compact" onClick={() => navigate('dashboard')}>Dashboard <ChevronRight size={16}/></button>
              : <button className="btn compact" onClick={() => save({active: a.id})}>Auswählen</button>}
            <div className="row">
              <button className="icon-btn" aria-label={a.name + ' bearbeiten'} onClick={() => setForm({mode:'manual',account:a})}><Pencil size={16}/></button>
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
        {!account.demo&&account.hasKey&&<label className="account-toggle">
          <input type="checkbox" checked={account.autoSync} onChange={e=>props.update({autoSync:e.target.checked})}/>
          <span>Alle 30 Minuten synchronisieren</span>
        </label>}
      </div>
    </section>
    <p className="small muted">ClashHub speichert deine Daten nur in diesem Browser. Für einen Gerätewechsel oder vor dem Löschen von Websitedaten solltest du ein Backup speichern.</p>
    {form && <AccountForm props={props} editor={form} close={closeForm}/>}
    {removing && <Modal title="Account löschen?" onClose={() => setRemoving(undefined)}>
      <div className="stack">
        <p>„{removing.name}“ mit API-Schlüssel, lokalen Plänen und Verlauf dauerhaft löschen? Dein Account im Spiel bleibt bestehen.</p>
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
