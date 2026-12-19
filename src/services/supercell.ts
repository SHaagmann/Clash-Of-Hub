import {tokenOf} from './credentials'
import {desktop, localRequest} from './desktop'

const api='https://api.clashofclans.com/v1/'
export class HiddenProfileError extends Error {}

async function request(url:string,token?:string) {
  // OPTIONS deliberately carries no credentials. It can still succeed when
  // the browser hides the status of an authenticated GET (e.g. some 403s).
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),token?15000:4500)
  try {
    return await fetch(url,{
      method:token?'GET':'OPTIONS',mode:'cors',
      headers:token?{Authorization:'Bearer '+token}:undefined,
      credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      signal:controller.signal,
    })
  } finally {clearTimeout(timer)}
}

async function connectionError(url:string,error:unknown){
  if(globalThis.navigator?.onLine===false)return new Error('Du bist offline. Verbinde dich mit dem Internet und versuche es erneut.')
  if(error instanceof Error && (error.name==='AbortError'||error.name==='TimeoutError')){
    return new Error('Zeitüberschreitung beim Profilabruf. Versuche es in einigen Minuten erneut.')
  }
  const check=await request(url).catch(()=>null)
  if(check?.ok){
    return new HiddenProfileError('Supercell ist erreichbar. Der Browser kann die Profilantwort nicht lesen. Ob Supercell den Schlüssel akzeptiert hat, bleibt offen.')
  }
  if(check?.status===503)return new Error('Supercell führt Wartungsarbeiten durch. Versuche es später erneut.')
  return new Error('Auch der Verbindungstest ohne Schlüssel ist fehlgeschlagen. Prüfe deine Internetverbindung, VPN und Inhaltsblocker für api.clashofclans.com.')
}

async function rejection(response:Response) {
  const prefix=desktop?'HTTP '+response.status+' · ':''
  if(desktop&&[502,504].includes(response.status)){
    return prefix+'ClashHub konnte Supercell nicht erreichen oder hat keine gültige Antwort erhalten. Prüfe Internetverbindung, VPN und Firewall.'
  }
  if(response.status===403){
    const detail=await response.json().catch(()=>null)
    // Only map known reasons to local messages. Never display server strings.
    if(detail?.reason==='accessDenied.invalidIp'){
      return prefix+'Supercell hat deine IP-Adresse abgelehnt. Vergleiche die angezeigte IP mit der Freigabe des Schlüssels.'
    }
    if(detail?.reason==='localRequestDenied')return prefix+'Das lokale Programm hat die Anfrage abgelehnt. Starte ClashHub.exe erneut.'
    if(detail?.reason==='invalidAuthorization')return prefix+'Supercell hat die Anmeldung abgelehnt. Kopiere den vollständigen aktiven Schlüssel aus dem Entwicklerportal.'
  }
  const errors:Record<number,string>={
    400:'Supercell hat die Anfrage abgelehnt. Prüfe den Spielertag.',
    401:'Ungültiger API-Schlüssel. Bitte ersetze ihn für dieses Dorf.',
    403:'Zugriff gesperrt. Prüfe den API-Schlüssel und die öffentliche IP-Adresse im Supercell-Entwicklerportal.',
    404:'Spieler nicht gefunden. Bitte prüfe den Tag.',
    429:'Zu viele Anfragen. Bitte versuche es später erneut.',
    503:'Supercell führt Wartungsarbeiten durch. Versuche es später erneut.',
  }
  return prefix+(errors[response.status] || 'Supercell meldet einen Fehler ('+response.status+').')
}

async function windowsRequest(path:string,token:string) {
  try{return await localRequest(path,AbortSignal.timeout(16000),token)}
  catch{throw new Error('Keine Verbindung zur lokalen Windows-App. Starte ClashHub.exe und lasse das Fenster geöffnet.')}
}

export async function getPlayerProfile(tag:string,token:string):Promise<unknown>{
  const url=api+'players/'+encodeURIComponent(tag)
  const response=desktop?await windowsRequest('players/'+tag.slice(1),token)
    :await request(url,token).catch(async e=>{throw await connectionError(url,e)})
  if(!response.ok)throw new Error(await rejection(response))
  try{return await response.json()}
  catch{throw new Error('Ungültige Antwort von Supercell.')}
}

// Independent, user-initiated test of a protected resource without a player
// tag. An OPTIONS response alone does not demonstrate a working credential.
export async function testSupercellKey(value:string){
  const token=tokenOf(value)
  const response=desktop?await windowsRequest('locations',token):await request(api+'locations?limit=1',token).catch(()=>null)
  if(response&&!response.ok)throw new Error(await rejection(response))
  const body=await response?.json().catch(()=>null)
  if(!Array.isArray(body?.items)||!Number.isInteger(body.items[0]?.id)){
    throw new Error('Auch der Schlüsseltest liefert keine lesbare Antwort. Eine Ablehnung oder eine Browserblockade bleibt möglich. Du kannst dein Dorf direkt aus dem Spiel importieren.')
  }
}
