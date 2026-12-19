import { test } from 'node:test'
import assert from 'node:assert/strict'
import { moveLevels, previousDeficit, progressGroups, visibleGoal } from '../src/modules/progressModel'
import type { Account, Item } from '../src/types'
import { entries } from '../src/utils/game'

const item: Item = {
  id: 'cannon', name: 'Kanone', api: 'Cannon', category: 'buildings', kind: 'defense', village: 'home',
  counts: [0, 2, 3, 1], levels: [1,1,2,3].map(th => ({th, seconds: 60, cost: {gold: 1}}))
}
const account = { th: 2, levels: {'cannon:0': 0, 'cannon:1': 1, 'cannon:2': 2} } as unknown as Account
const list = entries(account, [item], 'home')
test('Rushing ignores one newly unlocked copy, regardless of instance order', () => {
  assert.equal(previousDeficit(list, 2), 1)
  assert.equal(previousDeficit(list.map(e => e.index === 1 ? {...e, level: 2} : e), 2), 0)
  assert.equal(previousDeficit(list, 1), 0)
})
test('Maximum comparison handles merged buildings and does not change editable limits', () => {
  const [group] = progressGroups(account, [item], 'home', 3)
  assert.deepEqual(group.current, list)
  assert.deepEqual(group.goal.map(e => [e.level, e.max]), [[2,4]])
  assert.equal(visibleGoal(group, 'behind').length, 1)
  assert.equal(visibleGoal(group, 'complete').length, 0)
  assert.equal(visibleGoal(group, 'open').length, 1)
})
test('Status filters include individual finished buildings alongside open copies', () => {
  const [group] = progressGroups(account, [item], 'home', 2)
  group.goal[0].level = group.goal[0].max
  assert.equal(visibleGoal(group, 'complete').length, 1)
  assert.equal(visibleGoal(group, 'open').length, 2)
  assert.equal(visibleGoal(group, 'all').length, 3)
})
test('Bulk capture respects counts, selected level, limits and existing jobs', () => {
  const busy = new Set(['cannon:0'])
  assert.deepEqual(moveLevels(list, busy, 'all', 3, 2), {'cannon:1': 3, 'cannon:2': 3})
  assert.deepEqual(moveLevels(list, busy, 0, 1, 1), {'cannon:0': 1})
  assert.throws(() => moveLevels(list, busy, 0, 1, 2), RangeError)
  assert.throws(() => moveLevels(list, busy, 'all', 4, 1), RangeError)
  assert.throws(() => moveLevels(list, busy, 'all', 2, -1), RangeError)
  assert.equal(list[0].level, 0)
})
test('A partial wall cap applies across all instances, even when changing a specific source level', () => {
  const walls = list.map((e,i) => ({...e, max: i === 0 ? 20 : 19, level: i === 1 ? 19 : 18}))
  assert.deepEqual(moveLevels(walls, new Set(), 19, 20, 1), {'cannon:1': 20})
  assert.throws(() => moveLevels(walls, new Set(), 'all', 20, 2), RangeError)
  walls[0].level = 20
  assert.throws(() => moveLevels(walls, new Set(), 19, 20, 1), RangeError)
  assert.deepEqual(moveLevels(walls, new Set(), 'all', 19, 2), {'cannon:2': 19, 'cannon:0': 19})
})
