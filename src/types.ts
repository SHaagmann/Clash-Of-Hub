export type Village = 'home'|'builder'
export type Category = 'buildings'|'walls'|'heroes'|'lab'|'pets'|'equipment'
export type Resource = 'gold'|'elixir'|'dark'|'shiny'|'glowy'|'starry'
export type Cost = Partial<Record<Resource,number>>
export interface Level { th:number; count?:number; merge?:{id:string;level:number;geared:boolean}[]; seconds:number; cost:Cost; requires?:Record<string,number> }
export interface Item {
  id:string; name:string; api:string; sourceId?:number; startLevel?:number; subtype?:'troops'|'spells'|'siege'; category:Category; village:Village
  kind:'offense'|'defense'|'economy'|'trap'|'other'; counts:number[]; instances?:Level[]; levels:Level[]
}
export type Strategy = 'offense'|'defense'|'economy'|'max'|'rush'|'war'
export type Magic = 'book'|'hammer'|'none'
export interface Job {
  id:string; key:string; to:number; magic:Magic
  started?:number; end?:number
}
export interface Snapshot {
  at:number; village:Village; th:number; percent:number; trophies:number; open:number
  changes:string[]
}
export interface Account {
  id:string; name:string; tag:string; demo?:boolean; th:number; bh:number; trophies:number; builderTrophies:number
  clan:string; donations:number; received:number; achievements:{name:string;stars:number;value:number;target:number}[]
  synced?:number; exported?:number; autoSync:boolean; hasKey?:boolean
  builders:number; baseBuilders:number; pass:number; strategy:Strategy
  levels:Record<string,number>; priorities:Record<string,number>; jobs:Job[]; history:Snapshot[]
}
export type Route = 'dashboard'|'progress'|'planner'|'resources'|'statistics'|'accounts'|'settings'
export interface State {
  accounts:Account[]; active:string; village:Village; notify:boolean
}
export interface Entry {key:string; item:Item; index:number; level:number; max:number}
export type UpdateAccount = (patch:Partial<Account>)=>void
export type Props = {
  account:Account; data:Item[]; village:Village; update:UpdateAccount
  navigate:(route:Route)=>void; toast:(message:string)=>void
}
export type GlobalProps = Props & {
  state:State; save:(patch:Partial<State>)=>void
  sync:(account:Account)=>Promise<boolean>; syncing:boolean
  syncAll:()=>Promise<void>; syncErrors:Record<string,string>
  connect:(previous:Account|undefined, account:Account, token:string, fetchNow:boolean, prefill:boolean)=>Promise<void>
}
