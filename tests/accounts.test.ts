import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { backup, fetchPlayer, fromPlayer, fromVillage, newAccount, previousHallLevels, readImport, tagOf } from '../src/services/accounts'
import { demo, mergeState } from '../src/services/state'
import type { Item } from '../src/types'

const data: Item[] = JSON.parse(readFileSync('public/gamedata/v1.json', 'utf8'))
const player = {
  tag: '#2PPYQ8G', name: 'Stern', townHallLevel: 15, builderHallLevel: 9, trophies: 3000,
  builderBaseTrophies: 2900, donations: 7, donationsReceived: 6, clan: { name: 'Mond' },
  achievements: [{name: 'Sieg', stars: 2, value: 30, target: 100}],
  heroes: [{ name: 'Archer Queen', level: 85 }],
  troops: [
    { name: 'Baby Dragon', level: 7, village: 'home' },
    { name: 'Baby Dragon', level: 17, village: 'builderBase' },
    { name: 'Wall Wrecker', level: 4 }, { name: 'Unicorn', level: 10 },
    { name: 'Unknown', level: 10 },
  ],
  spells: [{ name: 'Rage Spell', level: 5 }],
  heroEquipment: [{ name: 'Giant Gauntlet', level: 21 }],
}
test('player import preserves manual levels and maps both villages', () => {
  const account = newAccount('A', 15, player.tag)
  account.levels['wall:0'] = 12
  const result = fromPlayer(player, account, data)
  assert.deepEqual(result.levels, {
    'wall:0': 12, 'archer-queen:0': 85, 'baby-dragon:0': 7, 'builder-baby-dragon:0': 17,
    'wall-wrecker:0': 4, 'unicorn:0': 10, 'rage-spell:0': 5, 'giant-gauntlet:0': 21,
  })
  assert.equal(result.clan, 'Mond')
  assert.equal(result.builderTrophies, 2900)
  assert.equal(result.received, 6)
  assert.deepEqual(result.achievements, player.achievements)
  assert.throws(() => fromPlayer({...player, tag:'#2PP'}, account, data))
  assert.throws(() => fromPlayer({...player, townHallLevel: 999}, account, data))
  assert.deepEqual(account.levels, {'wall:0': 12})
})

test('in-game JSON imports known groups, preserving existing matching indices', () => {
  const account = newAccount('Stern', 15, player.tag)
  account.levels['wall:1'] = 10
  const file = {
    tag: player.tag,
    buildings: [{data:1000001, lvl:15}, {data:1000010, lvl:11, cnt:2}, {data:1000010, lvl:10}, {data:9999999, lvl:1}],
    buildings2: [{data:1000034, lvl:9}],
    units2: [{data:4000036, lvl:17}],
  }
  const {levels, th, bh} = fromVillage(file, account, data)
  assert.equal(th, 15)
  assert.equal(bh, 9)
  assert.equal(levels['builder-power-pekka:0'], 17)
  assert.deepEqual([levels['wall:0'],levels['wall:1'],levels['wall:2']], [11,10,11])
  assert.throws(() => fromVillage({...file, buildings:[{data:1000010, lvl:11, cnt:1e9}]}, account, data))
})

test('backup round-trip includes history and plans without enabling any network access', () => {
  const state = demo(data)
  state.accounts[0].hasKey = true
  state.accounts[0].autoSync = true
  const json = JSON.parse(backup(state))
  const restored = readImport(json, state, data)
  assert.equal(restored.type, 'backup')
  assert.equal('hasKey' in json.accounts[0], false)
  assert.equal(restored.patch.accounts[0].autoSync, false)
  assert.deepEqual(restored.patch.accounts[0].levels, state.accounts[0].levels)
  assert.deepEqual(restored.patch.accounts[0].jobs, state.accounts[0].jobs)
  assert.deepEqual(restored.patch.accounts[0].history, state.accounts[0].history)
  json.accounts[0].levels['wall:0'] = 9999
  assert.throws(() => readImport(json, state, data))
  assert.throws(() => readImport({format:'ClashHub', version:22}, state, data))
})

test('re-import updates one account and records the differences', () => {
  let state = demo(data)
  state = mergeState(state, readImport(player, state, data).patch, data)
  const updated = {...player, heroes:[{ name:'Archer Queen', level:86 }]}
  state = mergeState(state, readImport(updated, state, data).patch, data)
  assert.equal(state.accounts.length, 2)
  assert.equal(state.accounts[1].levels['archer-queen:0'],86)
  assert.ok(state.accounts[1].history.some(s=>s.changes.some(c=>c.includes('85 → 86'))))
})

test('previous hall option and normalization', () => {
  const account = newAccount('A',15)
  const levels = previousHallLevels(account, data)
  assert.equal(levels['archer-queen:0'],data.find(i=>i.id==='archer-queen')!.levels.filter(l=>l.th<15).length)
  assert.equal(levels['builder-builder-hall:0'],undefined)
  assert.equal(tagOf(' #2pPYQ8G '),player.tag)
  assert.throws(() => tagOf('evil/url'))
})

test('direct API fetch only uses the Supercell endpoint and a bearer header', async t => {
  const account = newAccount('A', 15, player.tag)
  let result = player
  t.mock.method(globalThis, 'fetch', async (endpoint:string, init:RequestInit)=>{
    assert.equal(endpoint, 'https://api.clashofclans.com/v1/players/%232PPYQ8G')
    assert.deepEqual(init.headers,{Authorization:'Bearer abc.def.ghi'})
    assert.equal(init.credentials, 'omit')
    assert.equal(init.cache,'no-store')
    assert.equal(init.redirect,'error')
    assert.equal(init.referrerPolicy,'no-referrer')
    return Response.json(result)
  })
  const patch = await fetchPlayer(account, data, 'Bearer abc.def.ghi')
  assert.equal(patch.trophies,3000)
  result={...player, tag:'#2PP'}
  await assert.rejects(fetchPlayer(account,data,'abc.def.ghi'),/Spielertag/)
})

test('no secrets or untrusted text are disclosed by API errors', async t => {
  const account = newAccount('A',15,player.tag)
  const stub = t.mock.method(globalThis,'fetch',async()=>new Response('private response body',{status:403}))
  await assert.rejects(fetchPlayer(account,data,'abc.def.ghi'),{message:/^Zugriff gesperrt.*IP-Adresse.*portal[.]$/})
  await assert.rejects(fetchPlayer(account,data,''),/API-Schlüssel/)
  await assert.rejects(fetchPlayer({...account,demo:true},data,'secret'),/Demo/)
  await assert.rejects(fetchPlayer({...account,tag:'../wrong'},data,'secret'),/Spielertag/)
  assert.equal(stub.mock.callCount(),1)
})

test('village import places running upgrades at the original export time and keeps their IDs on repeat',()=>{
  const timestamp=Math.floor(Date.now()/1000)-60
  const file={
    tag:player.tag,timestamp,
    buildings:[{data:1000001,lvl:15},{data:1000008,lvl:16,cnt:2},{data:1000008,lvl:16,timer:3600}],
    buildings2:[{data:1000034,lvl:8,timer:7200}],
    heroes:[{data:28000001,lvl:82,timer:1200}],
    units:[{data:4000000,lvl:9,timer:4567}],
    pets:[{data:73000003,lvl:4,timer:900}],
  }
  const state=demo(data)
  const preview=readImport(file,state,data)
  assert.equal(preview.type,'village')
  assert.equal(preview.timers.length,5)
  assert.equal(preview.account.jobs.length,0)
  assert.equal(state.accounts.length,1)
  const result=readImport(file,state,data,{timers:true,name:' Nebelheim '})
  assert.equal(result.type,'village')
  const saved=mergeState(state,result.patch,data)
  const a=saved.accounts.at(-1)!
  assert.equal(a.name,'Nebelheim')
  assert.equal(a.exported,timestamp*1000)
  assert.equal(a.synced,undefined)
  assert.equal(a.autoSync,false)
  assert.equal(a.jobs.length,5)
  const cannon=a.jobs.find(j=>j.key==='cannon:0')!
  assert.equal(cannon.started,timestamp*1000)
  assert.equal(cannon.end,(timestamp+3600)*1000)
  assert.equal(cannon.to,17)
  const repeat=readImport(file,saved,data,{timers:true})
  assert.equal(repeat.type,'village')
  assert.equal(repeat.overwrite,true)
  assert.deepEqual(repeat.account.jobs,a.jobs)
  assert.equal(repeat.account.name,a.name)
  const restored=readImport(JSON.parse(backup(saved)),state,data)
  assert.equal(restored.patch.accounts.at(-1)!.exported,a.exported)
  assert.throws(()=>readImport({...file,timestamp:timestamp-10},saved,data),/neueren Export/)
  assert.throws(()=>readImport({...file,timestamp:timestamp+3600},saved,data),/Zukunft/)
})

test('timer import is optional and preserves unrelated local data, plans and API association',()=>{
  const a=newAccount('Eigenes Dorf',15,player.tag)
  a.hasKey=true
  a.autoSync=true
  a.levels['cannon:1']=16
  a.jobs=[
    {id:'running',key:'cannon:1',to:17,magic:'none',started:Date.now()-120000,end:Date.now()+10000},
    {id:'manual',key:'archer-queen:0',to:83,magic:'book'},
  ]
  const timestamp=Math.floor(Date.now()/1000)-30
  const file={tag:a.tag,timestamp,
    buildings:[{data:1000001,lvl:15},{data:1000008,lvl:16},{data:1000008,lvl:16,timer:900}],
    heroes:[{data:28000001,lvl:82,timer:5}],
  }
  const preview=fromVillage(file,a,data)
  assert.deepEqual(preview.jobs,a.jobs)
  const active=fromVillage(file,a,data,{timers:true})
  assert.equal(active.timers.length,1)
  assert.equal(active.jobs[0].id,'running')
  assert.equal(active.jobs[0].key,'cannon:1')
  assert.equal(active.jobs[0].end,(timestamp+900)*1000)
  assert.deepEqual(active.jobs[1],a.jobs[1])
  const state={...demo(data),accounts:[a],active:a.id}
  const result=readImport(file,state,data,{timers:true})
  assert.equal(result.type,'village')
  assert.equal(result.account.hasKey,true)
  assert.equal(result.account.autoSync,true)
  assert.equal(result.account.id,a.id)
  assert.equal(result.account.name,a.name)
  assert.throws(()=>fromVillage({...file,tag:'#28G'},a,data),/Spielertag/)
})

test('does not fabricate timers for gear-ups, supercharges, groups or missing timestamps',()=>{
  const a=newAccount('A',15,player.tag)
  const file={tag:a.tag,timestamp:Math.floor(Date.now()/1000),buildings:[
    {data:1000001,lvl:15},{data:1000008,lvl:16,gear_up:0,timer:150},
    {data:1000008,lvl:16,supercharge:1,timer:150},{data:1000008,lvl:16,cnt:2,timer:150},
  ]}
  assert.deepEqual(fromVillage(file,a,data,{timers:true}).jobs,[])
  const noTime={...file,timestamp:undefined,units:[{data:4000000,lvl:9,timer:3600}]}
  assert.deepEqual(fromVillage(noTime,a,data,{timers:true}).jobs,[])
})
