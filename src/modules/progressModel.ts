import type { Account, Entry, Item, Village } from '../types'
import { entries, hall, maxLevel } from '../utils/game'

export type Status = 'all' | 'open' | 'complete' | 'behind'
export type Group = { item: Item, current: Entry[], goal: Entry[], behind: number }

function byItem(list: Entry[]) {
  const map = new Map<string, Entry[]>()
  for (const entry of list) {
    const id = entry.item.id
    if (!map.has(id)) map.set(id, [])
    map.get(id)!.push(entry)
  }
  return map
}

// Newly placed buildings need not have reached the previous hall's cap.
// Match that hall's building count to the most advanced existing copies.
export function previousDeficit(current: Entry[], th: number) {
  if (th <= 1 || !current.length) return 0
  const { item } = current[0]
  const cap = maxLevel(item, th - 1)
  return current.map(e => e.level).sort((a, b) => b - a)
    .slice(0, item.counts[th - 1] ?? 0)
    .reduce((sum, level) => sum + Math.max(0, cap - level), 0)
}

export function progressGroups(account: Account, data: Item[], village: Village, target: number): Group[] {
  const th = hall(account, village)
  const current = byItem(entries(account, data, village))
  const goal = th === target ? current : byItem(entries(account, data, village, target))
  return Array.from(goal, ([id, levels]) => {
    const available = current.get(id) ?? []
    // Some buildings merge at a higher hall. Count only the best remaining
    // copies and exclude levels saved for buildings not currently unlocked.
    const best = available.map(e => e.level).sort((a,b) => b-a)
    return {
      item: levels[0].item,
      current: available,
      goal: target === th ? levels : levels.sort((a,b) => b.max - a.max)
        .map((e, i) => ({...e, level: Math.min(best[i] ?? 0, e.max)})),
      behind: previousDeficit(available, th),
    }
  })
}

export function visibleGoal(group: Group, status: Status) {
  if (status === 'behind') return group.behind > 0 ? group.goal : []
  if (status === 'all') return group.goal
  return group.goal.filter(e => (e.level === e.max) === (status === 'complete'))
}

// At RH 19 only a subset of walls can have the last level. The quota
// applies to the whole village, not to the location of each wall.
export function eligibleCopies(entries: Entry[], busy: Set<string>, from: number | 'all', to: number) {
  const capacity = entries.filter(e => e.max >= to).length - entries.filter(e => e.level >= to).length
  let free = Math.max(0, capacity)
  return entries.filter(e => (from === 'all' || e.level === from) && e.level !== to)
    .sort((a, b) => Number(busy.has(a.key)) - Number(busy.has(b.key)) || a.level - b.level)
    .filter(e => e.level > to || free-- > 0)
}

export function moveLevels(entries: Entry[], busy: Set<string>, from: number | 'all', to: number, amount: number) {
  const candidates = eligibleCopies(entries, busy, from, to)
  if (!Number.isInteger(amount) || amount < 0 || amount > candidates.length
    || !Number.isInteger(to) || to < 0) {
    throw new RangeError('Ungültige Anzahl oder ungültiges Level.')
  }
  return Object.fromEntries(candidates.slice(0, amount).map(e => [e.key, to]))
}
