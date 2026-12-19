import type { Snapshot, Village } from '../types'

export const intervals = { day: 'Täglich', week: 'Wöchentlich', month: 'Monatlich' }
export type Interval = keyof typeof intervals
export type Point = { from: number; sample?: Snapshot }

// Calendar boundaries are local. Adding 24 hours would skip/repeat days around DST.
function periodStart(at: number, interval: Interval, offset = 0) {
  const d = new Date(at)
  d.setHours(0, 0, 0, 0)
  if (interval === 'month') d.setMonth(d.getMonth() + offset, 1)
  if (interval === 'week') d.setDate(d.getDate() - (d.getDay() + 6) % 7 + offset * 7)
  if (interval === 'day') d.setDate(d.getDate() + offset)
  return d.getTime()
}

export function activity(history: Snapshot[], village: Village, interval: Interval, now = Date.now()) {
  const log = history.filter(s => s.village === village && s.at <= now).sort((a, b) => b.at - a.at)
  const length = interval === 'day' ? 14 : 12
  const series: Point[] = Array.from({ length }, (_, i) => ({
    from: periodStart(now, interval, i + 1 - length),
  }))
  const current = series[length - 1].from
  let cursor = 0
  for (let i = length - 1; i >= 0; i--) {
    const point = series[i]
    if (log[cursor]?.at >= point.from) point.sample = log[cursor]
    while (log[cursor]?.at >= point.from) cursor++
  }

  // Changes are relative to the last known state before this day/week/month.
  // For a new account the first observation is the earliest valid reference.
  const baseline = log[0]?.at >= current && log.length > 1
    ? log.find(s => s.at < current) ?? log[log.length - 1]
    : undefined
  return { log, series, baseline }
}
