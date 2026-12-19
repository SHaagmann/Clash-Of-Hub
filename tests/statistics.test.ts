import assert from 'node:assert/strict'
import test from 'node:test'
import type { Snapshot } from '../src/types'
import { activity } from '../src/modules/statisticsData'

function snapshot(date: string, village: Snapshot['village'] = 'home'): Snapshot {
  return { at: new Date(date).getTime(), village, th: 10, percent: 40, trophies: 300, open: 100, changes: [] }
}

test('daily series uses last observation per day and retains gaps without inventing samples', () => {
  const first = snapshot('2026-03-28T15:00')
  const yesterday = snapshot('2026-03-28T21:00')
  const latest = snapshot('2026-03-30T08:00')
  const history = [yesterday, first, latest, snapshot('2026-03-30T08:00', 'builder'), snapshot('2026-03-30T11:00')]
  const { series, baseline, log } = activity(history, 'home', 'day', latest.at)
  assert.deepEqual(log, [latest, yesterday, first])
  assert.deepEqual(series.slice(-3).map(p => p.sample), [yesterday, undefined, latest])
  assert.equal(baseline, yesterday)
  assert.equal(series.at(-2)?.from, new Date('2026-03-29T00:00').getTime())
})

test('weeks start Monday, including at a change of year', () => {
  const before = snapshot('2025-12-28T23:59')
  const after = snapshot('2025-12-29T00:00')
  const { series, baseline } = activity([before, after], 'home', 'week', new Date('2026-01-03T10:00').getTime())
  assert.equal(series.at(-1)?.from, after.at)
  assert.equal(series.at(-2)?.sample, before)
  assert.equal(baseline, before)
})

test('monthly series handles short months and compares to first known state when necessary', () => {
  const first = snapshot('2026-03-01T12:00')
  const latest = snapshot('2026-03-31T23:00')
  const { series, baseline } = activity([first, latest], 'home', 'month', latest.at)
  assert.equal(series.at(-2)?.from, new Date('2026-02-01T00:00').getTime())
  assert.equal(series.at(-1)?.sample, latest)
  assert.equal(baseline, first)
  assert.equal(activity([latest], 'home', 'month', latest.at).baseline, undefined)
  assert.equal(activity([], 'home', 'month', latest.at).baseline, undefined)
})
