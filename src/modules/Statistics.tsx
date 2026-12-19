import { useId, useState } from 'react'
import { Area, AreaChart, CartesianGrid, getNiceTickValues, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, ChartNoAxesCombined, Hammer, History, Trophy, Users } from 'lucide-react'
import type { Category, GlobalProps, Snapshot } from '../types'
import { categories, entries, fmt, hall, summary } from '../utils/game'
import { Art } from '../components/Art'
import { activity, intervals, type Interval, type Point } from './statisticsData'
import './statistics.css'

const metrics = {
  percent: { title: 'Fortschritt', icon: ChartNoAxesCombined, color: 'var(--purple)' },
  open: { title: 'Offene Upgrades', icon: Hammer, color: '#67c8ff' },
  trophies: { title: 'Trophäen', icon: Trophy, color: 'var(--gold)' },
}
type Metric = keyof typeof metrics
const dateTime = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
const day = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit' })
const month = new Intl.DateTimeFormat('de-DE', { month: 'short', year: '2-digit' })

function TrendChart({ series, interval, metric }: { series: Point[]; interval: Interval; metric: Metric }) {
  const gradient = useId()
  const { title, color } = metrics[metric]
  const points = series.map(({ from, sample }) => ({
    label: (interval === 'month' ? month : day).format(from),
    value: sample?.[metric],
    at: sample?.at,
  }))
  const values = points.flatMap(p => p.value === undefined ? [] : [p.value])
  if (!values.length) {
    return <p className="empty">Keine Einträge im gewählten Zeitraum. Sobald du Level änderst oder dein Dorf synchronisierst, erscheint hier dein Verlauf.</p>
  }
  const pad = Math.max(2, Math.ceil((Math.max(...values) - Math.min(...values)) * 0.15))
  const min = Math.max(0, Math.min(...values) - pad)
  const ceiling = metric === 'percent' ? 100 : Infinity
  const max = Math.min(ceiling, Math.max(...values) + pad)
  const ticks = getNiceTickValues([min, max], 5, false).filter(t => t >= 0 && t <= ceiling)
  const unit = metric === 'percent' ? ' %' : ''
  const tick = { fill: 'var(--muted)', fontSize: 11 }
  return <div className="stat-chart" aria-label={title + ' im Zeitverlauf'}>
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={points} margin={{ left: 0, right: 12, top: 10, bottom: 0 }}>
        <defs>
          <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.3} />
            <stop offset="100%" stopColor={color} stopOpacity={0.01} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--border)" strokeDasharray="4 5" vertical={false} />
        <XAxis dataKey="label" minTickGap={18} tick={tick} tickLine={false} axisLine={false} tickMargin={10}
          interval="preserveStartEnd" padding={{ left: 6, right: 6 }} />
        <YAxis domain={[Math.min(min, ...ticks), Math.max(max, ...ticks)]} ticks={ticks}
          width={49} tick={tick} tickLine={false} axisLine={false}
          allowDecimals={false} tickFormatter={n => fmt(n) + unit} />
        <Tooltip cursor={{ stroke: 'var(--muted)', strokeDasharray: '4 4' }}
          content={({ payload }) => {
            const point = payload?.[0]?.payload as (typeof points)[number] | undefined
            if (point?.value === undefined || point.at === undefined) return null
            return <div className="stat-tooltip small">
              <div className="muted">{dateTime.format(point.at)}</div>
              <strong style={{ color }}>{title} · {fmt(point.value)}{unit}</strong>
            </div>
          }} />
        <Area dataKey="value" name={title} type="linear" connectNulls stroke={color} strokeWidth={3}
          fill={'url(#' + gradient + ')'} dot={{ r: 3, fill: color, strokeWidth: 0 }}
          activeDot={{ r: 5, fill: color }} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  </div>
}

function AccountComparison({ state, account, village, data, navigate }: GlobalProps) {
  const [filter, setFilter] = useState<Category | 'all'>('all')
  const options = (Object.keys(categories) as Category[]).filter(key => data.some(i => i.category === key && i.village === village))
  const selected = options.find(key => key === filter) ?? 'all'
  const home = village === 'home'
  return <section className="panel stack">
    <div className="between">
      <h2>Accountvergleich</h2>
      <select value={selected} aria-label="Kategorie für den Accountvergleich"
        onChange={event => setFilter(event.target.value as typeof filter)}>
        <option value="all">Alle Kategorien</option>
        {options.map(key => <option key={key} value={key}>{categories[key]}</option>)}
      </select>
    </div>
    <div className="table-wrap">
      <table className="stat-comparison">
        <thead><tr><th>Account</th><th>Fortschritt</th><th>Offen</th><th>Trophäen</th></tr></thead>
        <tbody>
          {state.accounts.map(a => {
            const th = hall(a, village)
            const totals = summary(entries(a, data, village).filter(e => selected === 'all' || selected === e.item.category))
            return <tr key={a.id}>
              <th scope="row">
                <div className="stat-name">
                  {th > 0 && <Art className="stat-hall" name={(home ? 'th-' : 'bh-') + th} size={38} />}
                  <div>
                    <strong className={a.id === account.id ? 'gold' : ''}>{a.name}</strong>
                    <div className="muted small">{home ? 'RH' : 'BH'} {th || '–'}{a.demo && ' · Demo'}</div>
                  </div>
                </div>
              </th>
              <td>
                {totals.total > 0 ? <div className="stat-rate">
                  <div className="bar"><i style={{ width: totals.percent + '%' }} /></div>
                  <strong>{totals.percent} %</strong>
                </div> : '–'}
              </td>
              <td>{totals.total ? fmt(totals.open) : '–'}</td>
              <td>{th ? fmt(home ? a.trophies : a.builderTrophies) : '–'}</td>
            </tr>
          })}
        </tbody>
      </table>
    </div>
    <div className="between">
      <p className="small muted">Die Prozentwerte beziehen sich auf die jeweilige {home ? 'Rathausstufe' : 'Bauarbeiterhallenstufe'}.</p>
      <button className="btn compact" onClick={() => navigate('accounts')}><Users size={15} /> Accounts verwalten</button>
    </div>
  </section>
}

function ChangeLog({ log }: { log: Snapshot[] }) {
  const [limit, setLimit] = useState(6)
  return <section className="panel stack">
    <h2>Letzte Änderungen</h2>
    {!log.length && <p className="small muted">Für dieses Dorf sind noch keine Änderungen gespeichert.</p>}
    <ol className="stat-log">
      {log.slice(0, limit).map((snapshot, i) => {
        const { changes, at, percent, trophies } = snapshot
        return <li key={at + '-' + i}>
          <div className="stat-date muted small"><History size={15} /> {dateTime.format(at)}</div>
          <div>
            {changes.length ? changes.slice(0, 2).map((change, j) => <p key={j}>{change}</p>)
              : <p>{percent} % Fortschritt · {fmt(trophies)} Trophäen</p>}
            {changes.length > 2 && <details>
              <summary className="purple small">{fmt(changes.length - 2)} weitere</summary>
              {changes.slice(2).map((change, j) => <p key={j}>{change}</p>)}
            </details>}
          </div>
        </li>
      })}
    </ol>
    {log.length > limit && <button className="btn" onClick={() => setLimit(n => n + 10)}>Mehr anzeigen</button>}
  </section>
}

export default function Statistics(props: GlobalProps) {
  const { account, data, village } = props
  const [interval, chooseInterval] = useState<Interval>('day')
  const [metric, setMetric] = useState<Metric>('percent')
  const { series, baseline, log } = activity(account.history, village, interval)
  const current = {
    ...summary(entries(account, data, village)),
    trophies: village === 'home' ? account.trophies : account.builderTrophies,
  }
  const range = { day: '14 Tage', week: '12 Wochen ab Montag', month: '12 Monate' }[interval]

  return <div className="stack stat-page">
    <section className="panel stack">
      <div className="between">
        <h2>Verlauf</h2>
        <div className="tabs" role="group" aria-label="Zeitintervall">
          {(Object.keys(intervals) as Interval[]).map(key =>
            <button key={key} aria-pressed={interval === key} className={interval === key ? 'active' : ''}
              onClick={() => chooseInterval(key)}>{intervals[key]}</button>)}
        </div>
      </div>
      <div className="stat-metrics" role="group" aria-label="Messwert im Diagramm">
        {(Object.keys(metrics) as Metric[]).map(key => {
          const { icon: Icon, title, color } = metrics[key]
          const delta = baseline ? current[key] - baseline[key] : 0
          const improved = key === 'open' ? delta < 0 : delta > 0
          const Arrow = delta > 0 ? ArrowUpRight : ArrowDownRight
          return <button key={key} aria-pressed={key === metric} onClick={() => setMetric(key)}
            style={{ borderColor: key === metric ? color : undefined }}>
            <span className="stat-label"><Icon size={16} color={color} />{title}</span>
            <span className="stat-value">
              <strong>{fmt(current[key])}{key === 'percent' && ' %'}</strong>
              {baseline && <span className="small" style={{ color: delta === 0 ? 'var(--muted)' : improved ? 'var(--green)' : '#ff9797' }}>
                {delta !== 0 && <Arrow size={14} />}{delta > 0 && '+'}{fmt(delta)}{key === 'percent' && ' Pp.'}
              </span>}
            </span>
          </button>
        })}
      </div>
      <TrendChart series={series} interval={interval} metric={metric} />
      <div className="between small muted">
        <span>Letzte {range} · Jeweils letzter erfasster Stand</span>
        {baseline && <span>Änderung seit {dateTime.format(baseline.at)}</span>}
      </div>
    </section>
    <AccountComparison {...props} />
    <ChangeLog key={account.id + village} log={log} />
  </div>
}
