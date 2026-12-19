import { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, ClipboardPaste, Check, ChevronRight, CirclePlus, Eye, EyeOff, ExternalLink, KeyRound, ShieldCheck, GitCompare, Medal, Pencil, RefreshCw, Shield, Trash2, Trophy, Users } from 'lucide-react'
import { PublicIp } from '../components/PublicIp'
import { desktop } from '../services/desktop'
import { WindowsDownload } from '../components/WindowsDownload'
import { HiddenProfileError, testSupercellKey } from '../services/supercell'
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

function exportFile(state:GlobalProps['state']) {
  const blob = new Blob([backup(state)], { type: 'application/json' })
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(blob)
  anchor.download = 'ClashHub-' + new Date().toISOString().slice(0, 10) + '.json'
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(anchor.href), 5000)
}

export function Transfer(props:GlobalProps) {
  const [dialog,setDialog]=useState(false)
  return <>
    <button className="btn" onClick={()=>setDialog(true)}><ArrowUpFromLine size={16}/> Importieren</button>
    <button className="btn" onClick={()=>exportFile(props.state)}><ArrowDownToLine size={16}/> Backup speichern</button>
    {dialog&&<ImportDialog props={props} close={()=>setDialog(false)}/>}
  </>
}

type ImportProps={props:GlobalProps;close:()=>void; villageOnly?:boolean; expectedTag?:string; onImported?:()=>void}
function ImportDialog({props,close,villageOnly,expectedTag,onImported}:ImportProps){
  const {state,data,save,toast}=props
  const [json,setJson]=useState('')
  const [preview,setPreview]=useState<ReturnType<typeof readImport>>()
  const [error,setError]=useState('')
  const [name,setName]=useState('')
  const [timers,setTimers]=useState(false)
  const [reading,setReading]=useState(false)
  const field=useRef<HTMLTextAreaElement>(null)

  function inspect(value:string) {
    setError('')
    try {
      if(value.length>MAX_BACKUP_SIZE)throw new Error('Der Import darf höchstens 25 MB groß sein.')
      if(!value.trimStart().startsWith('{'))throw new Error('Kopiere den gesamten JSON-Export aus dem Spiel. Schlüssel und Dorf-Token gehören nicht in dieses Feld.')
      const result=readImport(JSON.parse(value),state,data)
      if(villageOnly&&result.type!=='village')throw new Error('Bitte verwende hier den Dorfexport aus dem Spiel.')
      if(result.type==='village'){
        if(expectedTag&&result.account.tag!==tagOf(expectedTag))throw new Error('Der Export gehört zu einem anderen Dorf. Prüfe den Spielertag oder öffne „Importieren“ in der Accountübersicht.')
        setName(result.account.name===result.account.tag?'':result.account.name)
        setTimers(result.timers.length>0&&!result.overwrite)
      }
      setPreview(result)
      setJson(value)
    } catch (e) {setError(errorText(e))}
  }
  async function paste(){
    setReading(true)
    setError('')
    try{inspect(await navigator.clipboard.readText())}
    catch{
      setError('Tippe lange ins Textfeld und wähle „Einfügen“.')
      field.current?.focus()
    }finally{setReading(false)}
  }
  function apply(){
    if(!preview)return
    try {
      // Re-read against current state if a background sync completed during preview.
      const current=readImport(JSON.parse(json),state,data,{name,timers})
      if(current.type!==preview.type||
        (current.type!=='backup'&&preview.type!=='backup'&&
          (current.overwrite!==preview.overwrite||(current.overwrite&&current.account.id!==preview.account.id)))){
        return setError('Account geändert. Bitte Import erneut prüfen.')
      }
      save(current.patch)
      close()
      onImported?.()
      toast('Daten importiert.')
    }catch(e){setError(errorText(e))}
  }
  return <Modal title={villageOnly?'Dorf aus dem Spiel':'Daten importieren'} onClose={close}>
    <div className="stack">
      {!preview?<><div className="export-help">
        <h3>In Clash of Clans</h3>
        <ol>
          <li>Öffne <b>Einstellungen → Weitere Einstellungen</b>.</li>
          <li>Wähle <b>Datenexport</b> und kopiere die Dorfdaten im JSON-Format.</li>
          <li>Wechsle zurück zu ClashHub und füge sie hier ein.</li>
        </ol>
        <p className="small muted">Nur in diesem Browser · Ohne API-Schlüssel{expectedTag?' · '+expectedTag:''}</p>
      </div>
      <button className="btn primary" disabled={reading} onClick={paste}><ClipboardPaste size={17}/> Aus Zwischenablage einfügen</button>
      <label className="field">Oder JSON einfügen
        <textarea rows={3} ref={field} value={json} spellCheck={false} autoComplete="off" disabled={reading}
          onChange={e=>{setJson(e.target.value);setError('')}} maxLength={MAX_BACKUP_SIZE} placeholder={'{ "tag": "#…", … }'}/>
      </label>
      <label className="field">JSON-Datei auswählen
        <input type="file" accept=".json,application/json" disabled={reading} onChange={async event=>{
          const file=event.target.files?.[0]
          event.target.value=''
          if(!file)return
          if(file.size>MAX_BACKUP_SIZE)return setError('Bitte wähle eine Datei bis 25 MB.')
          setReading(true)
          try{inspect(await file.text())}
          catch{setError('Die Datei ließ sich nicht öffnen.')}
          finally{setReading(false)}
        }}/>
      </label>
      {!villageOnly&&<p className="small muted">Auch für ClashHub-Backups und Spielerprofile der CoC-API.</p>}
      {error&&<p className="account-error" role="alert">{error}</p>}
      <button className="btn" disabled={reading||!json.trim()} onClick={()=>inspect(json)}>Import prüfen</button>
      </>:<>
        {preview.type==='backup'?<>
          <h3>Backup mit {preview.patch.accounts.length} Accounts</h3>
          <p className="account-error">Dieses Backup ersetzt alle lokalen Accounts, Verläufe und Baupläne. Gespeicherte API-Schlüssel werden entfernt. Hinterlege sie nach dem Import erneut.</p>
          <button className="btn" onClick={()=>exportFile(state)}>Vorher lokale Daten sichern</button>
        </>:<>
          <div className="row">
            <Art name={'th-'+preview.account.th} size={64}/>
            <div><h3>{preview.account.tag}</h3>
              <span className="small muted">Rathaus {preview.account.th}{preview.account.bh?' · Bauarbeiterhalle '+preview.account.bh:''}</span>
            </div>
          </div>
          {preview.type==='village'?<>
            <label className="field">Accountname (optional)
              <input value={name} onChange={e=>setName(e.target.value)} maxLength={64} placeholder={preview.account.tag}/>
            </label>
            <div className="export-help small">
              <strong>{preview.overwrite?'Vorhandenes Dorf aktualisieren':'Neues Dorf anlegen'}</strong>
              {preview.account.exported&&<p>Export vom {new Date(preview.account.exported).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'})}</p>}
              <p>Erkannte Level für beide Dörfer werden übernommen. Trophäen, Clan und Spenden sind im Export nicht enthalten.</p>
              <p className="muted">Für neue Daten erneut exportieren. Bereits gespeicherte API-Schlüssel bleiben erhalten.</p>
            </div>
            {preview.timers.length>0&&<label className="account-toggle">
              <input type="checkbox" checked={timers} onChange={e=>setTimers(e.target.checked)}/>
              <span>{preview.timers.length===1?'1 laufendes Upgrade':preview.timers.length+' laufende Upgrades'} übernehmen
                <span className="small muted">Ersetzt die Planung für diese Objekte. Prüfe die Endzeiten bei aktiven Boosts und die Zuordnung gleicher Gebäude.</span>
              </span>
            </label>}
          </>:<p>{preview.account.name} · {preview.overwrite?'Der Account mit diesem Tag wird aktualisiert.':'Ein neuer Account wird angelegt.'} Deine Gebäude, Mauern und Timer bleiben erhalten.</p>}
        </>}
        {error&&<p role="alert" className="account-error">{error}</p>}
        <div className="between">
          <button className="btn" onClick={()=>{setPreview(undefined);setError('')}}>Zurück</button>
          <button className="btn primary" onClick={apply}>{preview.type==='backup'?'Alle Daten ersetzen':'Jetzt importieren'}</button>
        </div>
      </>}
    </div>
  </Modal>
}

type Editor = {mode:'manual'|'api'|'import'; account?:Account}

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
  const [importing,setImporting]=useState(false)
  const [hidden,setHidden]=useState(false)
  const [test,setTest]=useState<'ready'|'checking'|'success'|'failed'>('ready')
  const [testError,setTestError]=useState('')
  const keyField=useRef<HTMLInputElement>(null)
  const recovery=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    // On a phone the newly inserted actions otherwise sit below the fold.
    if(error&&hidden)recovery.current?.scrollIntoView({block:'center',behavior:'instant'})
  },[error,hidden,test])
  const [remove,setRemove]=useState(false)
  const [th,setTh]=useState(existing?.th??Math.min(15,hallMax(data,'home')))
  const [bh,setBh]=useState(existing?.bh??0)
  const [name,setName]=useState(existing?.name??'')
  const [tag,setTag]=useState(existing?.tag??'')
  const manualFields=!byTag||(!existing&&localOnly)
  const tagChanged=existing?.hasKey&&tag.trim().toUpperCase().replace(/^#/,'').replaceAll('O','0')!==existing.tag.slice(1)
  const title=existing?(byTag?'API-Schlüssel verwalten':'Account bearbeiten'):'Account hinzufügen'

  async function checkKey(){
    if(busy||!keyField.current)return
    if(desktop)setError('')
    setBusy(true)
    setTest('checking')
    try{
      await testSupercellKey(keyField.current.value)
      setTest('success')
    }catch(e){
      setTest('failed')
      setTestError(errorText(e))
    }finally{setBusy(false)}
  }
  if(editor.mode==='import')return <ImportDialog props={props} villageOnly close={close} expectedTag={existing?.tag}/>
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
      setHidden(false)
      setTest('ready')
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
          const input=keyField.current!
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
        setHidden(e instanceof HiddenProfileError)
        setBusy(false)
      }
    }}>
      {!existing&&<div className="tabs">
        <button disabled={busy} type="button" className={byTag?'active':''} onClick={()=>{setByTag(true);setError('')}}>Per API</button>
        <button disabled={busy} type="button" onClick={()=>setImporting(true)}>Aus dem Spiel</button>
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
          onChange={e=>{setTag(e.target.value);setError('')}} maxLength={16} required={byTag} spellCheck={false} autoComplete="off"/>
      </label>}
      {byTag&&<>
        <div className="field">
          <div className="between">
            <label htmlFor="village-token">{existing?.hasKey?'Neuer API-Schlüssel':'API-Schlüssel'}</label>
            <a className="purple" href="https://developer.clashofclans.com/" target="_blank" rel="noreferrer">Bei Supercell erstellen <ExternalLink size={13} className="inline"/></a>
          </div>
          <div className="account-key-input">
            <input ref={keyField} id="village-token" data-api-input type={visible?'text':'password'} required maxLength={8192}
              aria-describedby="key-help" aria-invalid={!!entered?.problem}
              autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} readOnly={busy}
              placeholder="Entwickler-Schlüssel einfügen" onBlur={()=>setVisible(false)}
              onChange={event=>{
                const value=event.currentTarget.value
                setTest('ready')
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
          {desktop&&<><button type="button" className="btn compact" disabled={busy||!entered||!!entered.problem} onClick={checkKey}>
            <KeyRound size={15}/>{test==='checking'?'Wird geprüft …':'Schlüssel bei Supercell testen'}
          </button>
          {test==='success'&&<p role="status" className="account-active">Supercell hat den Schlüssel für die Länderliste akzeptiert.</p>}
          {test==='failed'&&<p role="alert" className="account-error">{testError}</p>}</>}
        </div>
        <PublicIp account={existing} entered={entered}/>
        <div className="account-key-hint small">
          <ShieldCheck size={18}/><div>
            <b>Nur in diesem Browser gespeichert</b>
            <p>{desktop?'ClashHub.exe leitet den Schlüssel nur an Supercell weiter. Lass das Programm geöffnet.':'Der Schlüssel geht beim Abruf direkt an Supercell und bleibt aus Backups heraus.'}</p>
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
      {error&&(byTag&&hidden?<div ref={recovery} className="sync-recovery">
        <p role="alert" className={test==='success'?'confirmed':'account-error'}>{test==='success'
          ?'Supercell akzeptiert den Schlüssel für die Länderliste. Prüfe, ob du den Spielertag deines Dorfs eingegeben hast. Der Profilabruf ist fehlgeschlagen.'
          :test==='failed'?testError:error}</p>
        {test!=='success'&&<>
          <button type="button" className="btn compact" disabled={busy} onClick={checkKey}>
            <KeyRound size={15}/>{test==='checking'?'Wird geprüft …':'Schlüssel bei Supercell testen'}
          </button>
          <p className="small muted">Prüft den Zugriff auf die Länderliste ohne Spielertag.</p>
        </>}
        {!desktop&&<WindowsDownload/>}
        <button type="button" className="btn compact" disabled={busy} onClick={()=>setImporting(true)}>
          <ClipboardPaste size={16}/>Dorf aus dem Spiel importieren
        </button>
        <p className="small muted">Übernimmt auch Gebäude und Mauern. Der neue Schlüssel wird dabei nicht gespeichert.</p>
      </div>:<p className="account-error" role="alert">{error}</p>)}
      <div className="between">
        <button className="btn" type="button" disabled={busy} onClick={close}>Abbrechen</button>
        <button className="btn primary" disabled={busy}>{busy&&test!=='checking'?'Wird gespeichert …':byTag?(localOnly?'Lokal speichern':'Dorf laden & speichern'):existing?'Speichern':'Account anlegen'}</button>
      </div>
      {byTag&&existing?.hasKey&&<button type="button" disabled={busy} className="btn danger" onClick={()=>setRemove(true)}>
        <Trash2 size={15}/>Schlüssel entfernen
      </button>}
    </form>
    {importing&&<ImportDialog props={props} villageOnly expectedTag={existing?.tag||(error&&hidden?tag:undefined)}
      close={()=>setImporting(false)} onImported={close}/>}
  </Modal>
}

function requestedDialog(account:Account):Editor|undefined{
  const query=new URLSearchParams(location.hash.split('?')[1])
  if(query.has('import'))return {mode:'import'}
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
    {desktop&&<div className="account-key-hint small">
      <ShieldCheck size={18}/><div>
        <b>Windows · Lokale Verbindung</b>
        <p>Für die Synchronisierung müssen ClashHub.exe und dieser Tab geöffnet bleiben. Du kannst dein Backup von GitHub Pages importieren. Lege danach die API-Schlüssel neu an.</p>
      </div>
    </div>}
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
            {a.hasKey&&syncErrors[a.id]&&<button className="account-key-link" onClick={()=>setForm({mode:'import',account:a})}>
              <ClipboardPaste size={16}/>Dorf aus dem Spiel importieren</button>}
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
          account.exported&&account.exported>(account.synced??0)?'Dorfexport vom '+new Date(account.exported).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}) :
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
