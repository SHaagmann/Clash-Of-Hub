import type { Account, Item, Job, State, Village } from '../types'
import { tokenOf } from './credentials'
import { getPlayerProfile } from './supercell'
import { entries, keyFor } from '../utils/game'

export function newAccount(name: string, th: number, tag = ''): Account {
  return {
    id: crypto.randomUUID(), name, tag, th, bh: 0, trophies: 0, builderTrophies: 0,
    clan: '', donations: 0, received: 0, achievements: [], autoSync: false,
    builders: 5, baseBuilders: 1, pass: 0, strategy: 'offense',
    levels: {}, priorities: {}, jobs: [], history: [],
  }
}

export function previousHallLevels(a: Account, data: Item[]) {
  const levels = { ...a.levels }
  for (const v of ['home', 'builder'] as const) {
    const th = v === 'home' ? a.th : a.bh
    if (th < 2) continue
    for (const entry of entries(a, data, v, th - 1)) levels[entry.key] = entry.max
  }
  return levels
}

export function tagOf(value: string) {
  const tag = value.trim().toUpperCase().replace(/^#/, '').replaceAll('O', '0')
  if (!/^[0289PYLQGRJCUV]{3,15}$/.test(tag)) {
    throw new Error('Ungültiger Spielertag. Erlaubt sind 0, 2, 8, 9, P, Y, L, Q, G, R, J, C, U und V.')
  }
  return '#' + tag
}

function check(valid: unknown, reason = 'Die Datei enthält ungültige oder unvollständige Daten.'): asserts valid {
  if (!valid) throw new Error(reason)
}
function record(value: unknown): Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value))
  return value as Record<string, unknown>
}
function list(value: unknown) {
  check(Array.isArray(value))
  return value as unknown[]
}
function num(value: unknown, max = Number.MAX_SAFE_INTEGER, min = 0) {
  check(typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max)
  return value
}
function str(value: unknown, max = 256) {
  check(typeof value === 'string' && value.length <= max)
  return value
}
function achievements(input: unknown): Account['achievements'] {
  return list(input).map(v => {
    const a = record(v)
    return { name: str(a.name), stars: num(a.stars, 3), value: num(a.value), target: num(a.target) }
  })
}
export function hallMax(data: Item[], v: Village) {
  return Math.max(1, ...data.filter(item => item.village === v).map(item => item.counts.length - 1))
}

function apiName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '')
}

// API player profiles omit village buildings and timers. Keep all local records
// that aren't explicitly present in this response, including in-progress jobs.
export function fromPlayer(input: unknown, a: Account, data: Item[]): Partial<Account> {
  const p = record(input)
  const tag = tagOf(str(p.tag))
  check(!a.tag || tag === tagOf(a.tag), 'Der Spielertag passt nicht zu diesem Account.')
  const levels = { ...a.levels }
  const profile: Partial<Account> = {
    tag, name: str(p.name, 64), th: num(p.townHallLevel, hallMax(data, 'home'), 1),
    trophies: num(p.trophies), clan: p.clan ? str(record(p.clan).name) : '',
    donations: num(p.donations ?? 0), received: num(p.donationsReceived ?? 0),
    synced: Date.now(), levels,
  }
  if (p.builderHallLevel != null) profile.bh = num(p.builderHallLevel, hallMax(data, 'builder'))
  if (p.builderBaseTrophies != null) profile.builderTrophies = num(p.builderBaseTrophies)
  if (p.achievements != null) profile.achievements = achievements(p.achievements)

  function add(v: unknown) {
    const unit = record(v)
    const village = unit.village === 'builderBase' ? 'builder' : 'home'
    const name = apiName(str(unit.name))
    const item = data.find(i => i.village === village && !['buildings','walls'].includes(i.category) &&
      (unit.id === i.sourceId && i.sourceId !== undefined || apiName(i.api) === name))
    if (item) levels[keyFor(item)] = Math.min(num(unit.level), item.levels.length)
  }
  for (const hero of list(p.heroes ?? [])) {
    add(hero)
    if (!p.heroEquipment) list(record(hero).equipment ?? []).forEach(add)
  }
  for (const type of ['troops', 'spells', 'heroEquipment', 'pets', 'siegeMachines']) {
    list(p[type] ?? []).forEach(add)
  }
  return profile
}

export async function fetchPlayer(a: Account, data: Item[], value: string): Promise<Partial<Account>> {
  if (a.demo) throw new Error('Für die Demo ist keine Synchronisierung verfügbar.')
  const tag = tagOf(a.tag)
  const token = tokenOf(value)
  const profile = await getPlayerProfile(tag, token)
  return fromPlayer(profile, a, data)
}

// Exports bundle equal objects in "cnt" groups and do not number identical
// buildings. Match existing levels first, especially when a timer is active.
type ExportUnit={level:number; end?:number}
type ImportOptions={timers?:boolean; name?:string}
export function fromVillage(input:unknown,a:Account,data:Item[],options:ImportOptions={}) {
  const file=record(input)
  const tag=tagOf(str(file.tag))
  check(!a.tag||tag===tagOf(a.tag),'Der Spielertag passt nicht zu diesem Account.')
  const now=Date.now()
  const exported=file.timestamp==null?undefined:num(file.timestamp,8.64e12,1)*1000
  if(exported){
    check(exported<=now+300000,'Der Export liegt in der Zukunft. Prüfe deine Gerätezeit.')
    check(!a.exported||exported>=a.exported,'Dieses Dorf wurde schon mit einem neueren Export aktualisiert. Bitte kopiere die aktuellen Dorfdaten.')
  }
  const byId=new Map(data.filter(item=>item.sourceId!==undefined).map(item=>[item.sourceId,item]))
  const groups=new Map<Item,ExportUnit[]>()
  let th=0,bh=a.bh
  for(const key of ['buildings','buildings2','traps','traps2','units','units2','siege_machines',
    'heroes','heroes2','spells','pets','equipment','guardians']){
    for(const row of list(file[key]??[])){
      const unit=record(row)
      if(unit.lvl===undefined&&unit.timer===undefined)continue
      const id=num(unit.data)
      if(id===1000001)th=num(unit.lvl,hallMax(data,'home'),1)
      if(id===1000034)bh=num(unit.lvl,hallMax(data,'builder'),1)
      const item=byId.get(id)
      if(!item)continue
      const values=groups.get(item)??[]
      const n=num(unit.cnt??1,1000)
      check(values.length+n<=1000,'Unplausible Stückzahl im Dorfexport.')
      const level=num(unit.lvl??0,item.levels.length)
      // Timers are remaining seconds at export time, not at paste time.
      // Gear-ups, supercharges and stacked groups aren't ordinary level jobs.
      const end=exported&&n===1&&unit.gear_up!==0&&!unit.supercharge&&
        typeof unit.timer==='number'&&Number.isSafeInteger(unit.timer)&&unit.timer>0&&unit.timer<=365*86400
        ?exported+unit.timer*1000:undefined
      for(let i=0;i<n;i++)values.push({level,end})
      groups.set(item,values)
    }
  }
  check(th&&groups.size,'Kein unterstützter Dorfexport mit Rathaus gefunden.')
  const levels={...a.levels}
  const ends=new Map<string,number>()
  const jobs=new Map(a.jobs.map(job=>[job.key,job]))
  for(const [item,values] of groups){
    const count=item.counts[item.village==='home'?th:bh]??0
    const keys=Array.from({length:count},(_,i)=>keyFor(item,i))
    // Re-importing the same snapshot keeps an existing running job on its slot.
    keys.sort((x,y)=>Number(!!jobs.get(y)?.started)-Number(!!jobs.get(x)?.started))
    values.sort((x,y)=>Number(!!y.end)-Number(!!x.end))
    const assign=(key:string,unit?:ExportUnit)=>{
      levels[key]=unit?.level??0
      if(unit?.end&&unit.end>now)ends.set(key,unit.end)
    }
    const free:string[]=[]
    for(const key of keys){
      const old=values.findIndex(v=>v.level===levels[key])
      if(old>=0)assign(key,values.splice(old,1)[0])
      else free.push(key)
    }
    free.forEach((key,i)=>assign(key,values[i]))
  }
  const profile={tag,th,bh,levels,exported:exported??a.exported}
  const timers:Job[]=[]
  if(exported&&ends.size){
    const updated={...a,...profile}
    for(const village of ['home','builder'] as const){
      for(const entry of entries(updated,data,village)){
        const {key,item,level}=entry
        const end=ends.get(key)
        if(!end||levels[key]!==level||item.category==='walls'||item.category==='equipment')continue
        const hall=item.id==='town-hall'||item.id==='builder-builder-hall'
        const to=Math.max(level+1,item.startLevel??1)
        if(to>(hall?item.levels.length:entry.max)||!item.levels[to-1]?.seconds)continue
        const previous=jobs.get(key)
        const same=previous?.to===to&&previous.started&&previous.started<=exported
        timers.push({id:same?previous.id:crypto.randomUUID(),key,to,magic:'none',
          started:same?previous.started:exported,end})
      }
    }
  }
  if(options.timers)for(const job of timers)jobs.set(job.key,job)
  return {...profile,jobs:[...jobs.values()],timers}
}

export const MAX_BACKUP_SIZE = 25 * 1024 * 1024
export function backup(state: State) {
  // Connection metadata, credentials and browser permissions are device-local.
  return JSON.stringify({
    format: 'ClashHub', version: 1, exportedAt: new Date().toISOString(),
    active: state.active, village: state.village,
    accounts: state.accounts.map(({hasKey, ...a}) => ({...a, autoSync: false})),
  }, null, 2)
}

function oneOf<T extends string | number>(v: unknown, options: readonly T[]): T {
  check(options.includes(v as T))
  return v as T
}
function restoreAccount(input: unknown, data: Item[]): Account {
  const a = record(input)
  const id = str(a.id, 128), name = str(a.name, 64), tag = str(a.tag, 32)
  check(id && name.trim())
  if (tag && !a.demo) check(tag === tagOf(tag))
  const items = new Map(data.map(item => [item.id, item]))
  function findItem(key: string) {
    const parts = /^([a-z0-9-]+):(\d+)$/.exec(key)
    const item = parts && items.get(parts[1])
    check(item && Number(parts[2]) < Math.max(...item.counts), 'Das Backup enthält unbekannte Spielobjekte.')
    return item
  }
  const account: Account = {
    ...newAccount(name, num(a.th, hallMax(data, 'home'), 1), tag),
    id, demo: a.demo === true, bh: num(a.bh, hallMax(data, 'builder')),
    trophies: num(a.trophies), builderTrophies: num(a.builderTrophies),
    clan: str(a.clan), donations: num(a.donations), received: num(a.received),
    achievements: achievements(a.achievements),
    exported: a.exported === undefined ? undefined : num(a.exported, 8.64e15),
    synced: a.synced === undefined ? undefined : num(a.synced, 8.64e15),
    builders: num(a.builders, 6, 1), baseBuilders: num(a.baseBuilders, 2, 1),
    pass: oneOf(a.pass, [0, 10, 15, 20]),
    strategy: oneOf(a.strategy, ['offense', 'defense', 'economy', 'max', 'rush', 'war'] as const),
    history: list(a.history).map(raw => {
      const s = record(raw)
      const village = oneOf(s.village, ['home', 'builder'] as const)
      check(typeof s.percent === 'number' && s.percent >= 0 && s.percent <= 100)
      return {
        at: num(s.at, 8.64e15), village, percent: s.percent, trophies: num(s.trophies),
        th: num(s.th, hallMax(data, village)), open: num(s.open), changes: list(s.changes).map(c => str(c, 1024)),
      }
    }),
    jobs: list(a.jobs).map(raw => {
      const j = record(raw), key = str(j.key)
      const job = {
        id: str(j.id, 128), key, to: num(j.to, findItem(key).levels.length, 1),
        magic: oneOf(j.magic, ['none', 'book', 'hammer'] as const),
      }
      if (j.started === undefined && j.end === undefined) return job
      const started = num(j.started, 8.64e15)
      return { ...job, started, end: num(j.end, 8.64e15, started) }
    }),
  }
  check(new Set(account.jobs.map(j => j.id)).size === account.jobs.length)
  check(new Set(account.jobs.map(j => j.key)).size === account.jobs.length)
  for (const [key, level] of Object.entries(record(a.levels))) {
    account.levels[key] = num(level, findItem(key).levels.length)
  }
  for (const [key, priority] of Object.entries(record(a.priorities))) {
    if (!items.has(key)) findItem(key)
    account.priorities[key] = num(priority, 1, -1)
  }
  return account
}

export function readImport(input: unknown, state: State, data: Item[], options: ImportOptions = {}) {
  const file = record(input)
  if (file.format === 'ClashHub') {
    check(file.version === 1, 'Dieses Backup hat eine nicht unterstützte Version.')
    const accounts = list(file.accounts).map(a => restoreAccount(a, data))
    check(new Set(accounts.map(a => a.id)).size === accounts.length)
    const active = str(file.active)
    check(accounts.some(a => a.id === active))
    const village = oneOf(file.village, ['home', 'builder'] as const)
    return { patch: { accounts, active, village }, type: 'backup' as const }
  }
  check(file.tag, 'Bitte wähle ein ClashHub-Backup, einen Dorfexport oder ein Spielerprofil der CoC-API.')
  const tag = tagOf(str(file.tag))
  const current = state.accounts.find(a => !a.demo && a.tag === tag)
  const account = current ?? newAccount(tag, 1, tag)
  const village = Array.isArray(file.buildings)
  let timers:Job[]=[]
  let updated:Account
  if(village){
    const {timers:active,...profile}=fromVillage(file,account,data,options)
    timers=active
    updated={...account,...profile,name:options.name?.trim().slice(0,64)||account.name}
  }else updated={...account,...fromPlayer(file,account,data)}
  const accounts = current
    ? state.accounts.map(a => a === current ? updated : a)
    : [...state.accounts, updated]
  return {
    patch: { accounts, active: updated.id, village: state.village },
    type: village ? 'village' as const : 'api' as const,
    account: updated, overwrite: !!current, timers,
  }
}
