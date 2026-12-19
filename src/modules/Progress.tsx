import { useMemo, useState, useSyncExternalStore } from 'react'
import { ArrowDown, ArrowUp, CheckCircle2, ChevronRight, Flag, LockKeyhole, Minus, Pencil, Plus, Search, TriangleAlert, X } from 'lucide-react'
import { Art } from '../components/Art'
import { Modal } from '../components/Modal'
import type { Account, Entry, GlobalProps, Item } from '../types'
import { categories, fmt, hall, summary } from '../utils/game'
import { eligibleCopies, moveLevels, progressGroups, visibleGoal, type Group, type Status } from './progressModel'
import './progress.css'

function subscribeToHash(callback: () => void) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}

function priorityOf(account: Account, e: Entry) {
  return account.priorities[e.key] ?? account.priorities[e.item.id] ?? 0
}

const subtypes = { troops: 'Truppen', spells: 'Zauber', siege: 'Belagerungsmaschinen' }
const priorities = [{value: 1, label: 'Hoch'}, {value: 0, label: 'Normal'}, {value: -1, label: 'Niedrig'}]
const isHall = (item: Item) => item.id === 'town-hall' || item.id === 'builder-builder-hall'
const categoryNames = { all: 'Alle', ...categories }
type Tab = keyof typeof categoryNames

export default function Progress(props: GlobalProps) {
  return <Tracker key={props.account.id + props.village + hall(props.account, props.village)} {...props}/>
}

function Tracker({ account, data, village, navigate, update, toast }: GlobalProps) {
  const [maximum, setMaximum] = useState(false)
  const [status, setStatus] = useState<Status>('all')
  const [subtype, setSubtype] = useState('')
  const [query, setQuery] = useState('')
  const [editor, setEditor] = useState('')
  const tab = useSyncExternalStore(subscribeToHash, () => location.hash.split('/')[1] as Tab)
  const th = hall(account, village)
  const ceiling = data.find(item => item.village === village && isHall(item))?.levels.length ?? th
  const hallName = village === 'home' ? 'Rathaus' : 'Bauarbeiterhalle'
  const short = village === 'home' ? 'RH' : 'BH'
  const target = maximum ? ceiling : th
  const groups = useMemo(() => progressGroups(account, data, village, target), [account, data, village, target])
  const tabs = (Object.keys(categoryNames) as Tab[]).filter(key => key === 'all' || groups.some(g => g.item.category === key))
  const category = tabs.includes(tab) ? tab : 'all'
  const totals = summary(groups.flatMap(g => g.goal))
  const categoryGroups = groups.filter(g => category === 'all' || g.item.category === category)
  const deficit = groups.reduce((s, g) => s + g.behind, 0)
  const match = query.trim().toLocaleLowerCase('de')
  const shown = categoryGroups.filter(g => (category !== 'lab' || !subtype || g.item.subtype === subtype)
    && (g.item.name + ' ' + g.item.api).toLocaleLowerCase('de').includes(match))
    .map(g => ({ ...g, goal: visibleGoal(g, status), behind: status === 'complete' ? 0 : g.behind, copies: g.goal.length }))
    .filter(g => g.goal.length)
  const filtered = shown.flatMap(g => g.goal)
  const result = status === 'complete' ? fmt(filtered.length) + ' abgeschlossen'
    : status === 'behind' ? fmt(shown.reduce((sum,g) => sum + g.behind, 0)) + ' Level nachzuholen'
    : fmt(summary(filtered).open) + ' Level offen'
  const selected = groups.find(g => g.item.id === editor)
  const reset = () => { setQuery(''); setStatus('all'); setSubtype('') }

  return <div className="stack tracker">
    <section className="panel tracker-overview">
      <div className="between">
        <div className="row">
          <Art name={(village === 'home' ? 'th-' : 'bh-') + target} size={62}/>
          <div>
            <div className="small muted">Fortschritt bis {hallName} {target}</div>
            <div className="tracker-score"><strong>{totals.percent} %</strong>
              <span>{fmt(totals.done)} von {fmt(totals.total)} Leveln</span></div>
          </div>
        </div>
        {th < ceiling && <div className="tabs" role="group" aria-label="Vergleichsziel">
          <button className={!maximum ? 'active' : ''} aria-pressed={!maximum} onClick={() => setMaximum(false)}>{short} {th}</button>
          <button className={maximum ? 'active' : ''} aria-pressed={maximum} onClick={() => setMaximum(true)}>Maximum · {short} {ceiling}</button>
        </div>}
      </div>
      <div className="bar"><i style={{width: totals.percent + '%', background:'var(--gold)'}}/></div>
      {maximum && <p className="muted small">Vergleich mit allen Freischaltungen auf {short} {ceiling}. Du kannst Level bis {short} {th} eintragen.</p>}
      {!maximum && th > 1 && (deficit
        ? <button className="tracker-warning" onClick={() => {
          reset()
          setStatus(status === 'behind' && category === 'all' ? 'all' : 'behind')
          navigate('progress')
        }}>
          <TriangleAlert size={17}/>
          <span>Rushing prüfen · {fmt(deficit)} Level aus {short} {th-1} {deficit === 1 ? 'fehlt' : 'fehlen'}</span>
          {status === 'behind' && category === 'all' ? <X size={17}/> : <ChevronRight size={17}/>}
        </button>
        : <div className="row small tracker-complete"><CheckCircle2 size={17}/>Alle Level aus {short} {th-1} erreicht</div>)}
    </section>
    <nav className="tracker-tabs" aria-label="Kategorien">
      {tabs.map(key => {
        const {percent} = key === 'all' ? totals : summary(groups.filter(g => g.item.category === key).flatMap(g => g.goal))
        return <a key={key} href={'#progress/' + key} aria-current={category === key ? 'page' : undefined}
          onClick={reset}>
          <span>{categoryNames[key]}</span>
          <strong>{percent} %</strong>
          <div className="bar"><i style={{width:percent+'%'}}/></div>
        </a>
      })}
    </nav>
    <section className="panel tracker-list">
      <div className="between tracker-list-head">
        <div><h2>{category === 'all' ? 'Alle Kategorien' : categoryNames[category]}</h2>
          <p className="muted small">{result}</p>
        </div>
        <div className="row tracker-filters">
          <label className="tracker-search"><Search size={16}/>
            <input type="search" aria-label="Suche" placeholder="Suchen …" value={query} onChange={e => setQuery(e.target.value)}/>
          </label>
          {category === 'lab' && village === 'home' && <select aria-label="Laborbereich" value={subtype} onChange={e => setSubtype(e.target.value)}>
            <option value="">Alle Bereiche</option>
            {Object.entries(subtypes).map(([v, name]) => <option key={v} value={v}>{name}</option>)}
          </select>}
          <select aria-label="Status" value={status} onChange={e => setStatus(e.target.value as Status)}>
            <option value="all">Alle</option>
            <option value="open">Offen</option>
            <option value="complete">Abgeschlossen</option>
            {th > 1 && <option value="behind">Rückstand</option>}
          </select>
        </div>
      </div>
      {status === 'behind' && <p className="muted small tracker-note">Verglichen mit dem Maximum von {short} {th-1}. Neu freigeschaltete Exemplare zählen nicht zum Rückstand. Fehlende Einträge zählen als Level 0.</p>}
      {shown.length === 0 && <div className="empty">
        <p>Keine passenden Einträge</p>
        {(query || status !== 'all' || subtype) && <button className="btn compact" onClick={reset}>Filter zurücksetzen</button>}
      </div>}
      {shown.map(group => <ProgressRow key={group.item.id} group={group} account={account} short={short}
        onEdit={() => isHall(group.item) ? location.hash = 'accounts?edit=1' : setEditor(group.item.id)}/>)}
    </section>
    {selected?.current.length ? <LevelEditor key={editor + selected.current.map(e => e.level).join(',')}
      account={account} group={selected} onClose={() => setEditor('')}
      onSave={patch => { update(patch); setEditor(''); toast('Änderungen gespeichert') }}/> : null}
  </div>
}

function ProgressRow({ group, account, short, onEdit }: {
  group: Group & {copies: number}, account: Account, short: string, onEdit: () => void
}) {
  const { item, goal, current, behind } = group
  const { done, total, open, percent } = summary(goal)
  const count = group.copies !== goal.length ? goal.length + ' von ' + group.copies + ' · ' : goal.length > 1 ? goal.length + ' × ' : ''
  const locked = !current.length
  const priority = current.some(e => priorityOf(account, e) > 0) ? 1 : current.some(e => priorityOf(account, e) < 0) ? -1 : 0
  const label = item.subtype ? subtypes[item.subtype] : categories[item.category]
  return <button className="tracker-row" disabled={locked} onClick={onEdit} aria-label={item.name + (locked ? ' gesperrt' : ' bearbeiten')}>
    <Art item={item} name={item.category === 'heroes' || item.category === 'pets' ? item.id + '-icon' : undefined} size={46}/>
    <span className="tracker-info">
      <strong>{item.name}</strong>
      <span className="muted small">
        {count}{label}
        {locked && ' · ab ' + short + ' ' + item.levels[0].th}
        {behind > 0 && <span className="gold"> · {fmt(behind)} Level im Rückstand</span>}
      </span>
    </span>
    <span className="tracker-meter">
      <span className="between small">
        <span>{fmt(done)} <span className="muted">/ {fmt(total)}</span></span>
        {!open ? <CheckCircle2 className="tracker-complete" size={16} aria-label="Abgeschlossen"/> : <span>{percent} %</span>}
      </span>
      <span className="bar"><i style={{width: percent + '%',background: open ? undefined : 'var(--green)'}}/></span>
    </span>
    <span className="tracker-actions">
      {priority > 0 && <ArrowUp className="gold" size={17} aria-label="Hohe Priorität"/>}
      {priority < 0 && <ArrowDown className="muted" size={17} aria-label="Niedrige Priorität"/>}
      <span className="icon-btn">{locked ? <LockKeyhole size={15}/> : <Pencil size={15}/>}</span>
    </span>
  </button>
}

function LevelEditor({ account, group, onClose, onSave }: {
  account: Account, group: Group, onClose: () => void, onSave: (patch: Partial<Account>) => void
}) {
  const { current, item } = group
  const { key } = current[0]
  const max = Math.max(...current.map(e => e.max))
  const quota = current.filter(e => e.max === max).length
  const single = current.length === 1
  const bulk = !single && (item.category === 'walls' || current.length > 20)
  const busy = new Set(account.jobs.map(job => job.key))
  const options = Array.from({length: max+1}, (_, i) => i).filter(i => i === 0 || i >= (item.startLevel ?? 1))
  const [levels, setLevels] = useState<Record<string, number>>({})
  const [prioritiesDraft, setPriorities] = useState<Record<string, number>>({})
  const [from, setFrom] = useState<number|'all'>('all')
  const [to, setTo] = useState<number|''>('')
  const [count, setCount] = useState<string>()
  const possible = to === '' ? current.length : eligibleCopies(current, busy, from, to).length
  const amount = count === undefined ? possible : Number(count)
  const invalid = bulk && to !== '' && (!Number.isInteger(amount) || amount < 1 || amount > possible)
  const draft = bulk && to !== '' && !invalid ? moveLevels(current, busy, from, to, amount) : levels
  const changedLevels = current.filter(e => draft[e.key] !== undefined && draft[e.key] !== e.level)
  const changedPriority = current.some(e => prioritiesDraft[e.key] !== undefined && prioritiesDraft[e.key] !== priorityOf(account, e))
  const level = levels[key] ?? current[0].level
  const index = options.indexOf(level)
  const counts = options.map(n => [n, current.filter(e => e.level === n).length]).filter(([,n]) => n)
  const levelOptions = options.map(n => <option value={n} key={n}>Level {n}</option>)

  function setForAll(n: number) {
    return Object.fromEntries(current.map(e => [e.key, n]))
  }

  function priorityPicker(entry?: Entry) {
    const value = (e: Entry) => prioritiesDraft[e.key] ?? priorityOf(account, e)
    const mixed = !entry && current.some(e => value(e) !== value(current[0]))
    return <select value={mixed ? '' : value(entry ?? current[0])}
      aria-label={'Priorität' + (entry ? ' ' + (entry.index+1) : single ? '' : ' für alle')}
      onChange={event => {
        const n = Number(event.target.value)
        setPriorities(entry ? {...prioritiesDraft, [entry.key]: n} : setForAll(n))
      }}>
        {mixed && <option value="" disabled>Gemischt</option>}
        {priorities.map(p => <option value={p.value} key={p.value}>{p.label}</option>)}
    </select>
  }

  return <Modal title={item.name} onClose={onClose}>
    <form className="stack level-editor" onSubmit={event => {
      event.preventDefault()
      if (invalid || (!changedLevels.length && !changedPriority)) return
      onSave({
        levels: {...account.levels, ...draft},
        priorities: {...account.priorities, ...prioritiesDraft}
      })
    }}>
      <div className="row">
        <Art item={item} size={56}/>
        <div><h3>{single ? 'Aktuelles Level' : current.length + ' Exemplare'}</h3>
          <p className="muted small">Aktuelles Maximum · Level {max}{quota < current.length && ' für ' + quota + ' Stück'}</p>
        </div>
      </div>
      {single ? <div className="level-stepper">
        <button type="button" className="icon-btn" disabled={index <= 0} onClick={() => setLevels({[key]: options[index-1]})} aria-label="Level verringern"><Minus size={16}/></button>
        <select aria-label="Aktuelles Level" value={level} onChange={e => setLevels({[key]: Number(e.target.value)})}>{levelOptions}</select>
        <button type="button" className="icon-btn" disabled={level === max} onClick={() => setLevels({[key]: options[index+1]})} aria-label="Level erhöhen"><Plus size={16}/></button>
        <button type="button" className="btn" disabled={level === max} onClick={() => setLevels({[key]:max})}>Max.</button>
      </div> : bulk ? <>
        <div className="level-counts">{counts.map(([n, size]) => <span className="badge" key={n}>{size} × Level {n}</span>)}</div>
        <div className="level-bulk">
          <label className="field">Von
            <select aria-label="Von Level" value={from} onChange={e => { setFrom(e.target.value === 'all' ? 'all' : Number(e.target.value)); setCount(undefined) }}>
              <option value="all">Alle</option>
              {counts.map(([n]) => <option value={n} key={n}>Level {n}</option>)}
            </select>
          </label>
          <label className="field">Auf
            <select aria-label="Auf Level" value={to} onChange={e => { setTo(e.target.value === '' ? '' : Number(e.target.value)); setCount(undefined) }}>
              <option value="">Wählen</option>{levelOptions}
            </select>
          </label>
          <label className="field">Anzahl
            <input type="number" inputMode="numeric" min={1} max={possible} disabled={to === ''}
              value={count ?? possible} onChange={e => setCount(e.target.value)}/>
          </label>
        </div>
        {invalid && <p className="gold small">{possible ? 'Gib eine Anzahl von 1 bis ' + possible + ' ein.' : 'Wähle ein anderes Ziellevel.'}</p>}
      </> : <div className="level-copies">
        <div className="level-copy"><span>Nr.</span><span>Level</span><span>Priorität</span></div>
        <div className="level-copy">
          <strong>Alle</strong>
          <select aria-label="Level für alle" value="" onChange={e => setLevels(setForAll(Number(e.target.value)))}>
            <option value="" disabled>Wählen</option>{levelOptions}
          </select>
          {priorityPicker()}
        </div>
        {current.map(e => <div className="level-copy" key={e.key}>
          <span>{e.index + 1}</span>
          <select value={levels[e.key] ?? e.level} aria-label={'Level ' + (e.index+1)} onChange={event => setLevels({...levels, [e.key]: Number(event.target.value)})}>
            {levelOptions}
          </select>
          {priorityPicker(e)}
        </div>)}
      </div>}
      {(single || bulk) && <label className="between">
        <span className="row"><Flag size={16} className="purple"/>Priorität im Planer</span>{priorityPicker()}
      </label>}
      {changedLevels.some(e => busy.has(e.key)) && <p className="gold small">Der Planer entfernt die zugehörigen Upgrades und Timer beim Speichern.</p>}
      <div className="level-footer">
        <button type="button" className="btn" onClick={onClose}>Abbrechen</button>
        <button type="submit" className="btn primary" disabled={invalid || (!changedLevels.length && !changedPriority)}>Speichern</button>
      </div>
    </form>
  </Modal>
}
