const api='https://api.clashofclans.com/v1/players/'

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
  if(globalThis.navigator?.onLine===false)return 'Du bist offline. Verbinde dich mit dem Internet und versuche es erneut.'
  if(error instanceof Error && (error.name==='AbortError'||error.name==='TimeoutError')){
    return 'Zeitüberschreitung beim Profilabruf. Versuche es in einigen Minuten erneut.'
  }
  const check=await request(url).catch(()=>null)
  if(check?.ok){
    return 'Supercell ist erreichbar. Der Browser kann die Profilantwort nicht lesen. Das passiert auch bei abgelehnten Schlüsseln. Vergleiche die IP und prüfe den Schlüssel im Entwicklerportal.'
  }
  if(check?.status===503)return 'Supercell führt Wartungsarbeiten durch. Versuche es später erneut.'
  return 'Auch der Verbindungstest ohne Schlüssel ist fehlgeschlagen. Prüfe deine Internetverbindung, VPN und Inhaltsblocker für api.clashofclans.com.'
}

async function rejection(response:Response) {
  if(response.status===403){
    const detail=await response.json().catch(()=>null)
    // Only map known reasons to local messages. Never display server strings.
    if(detail?.reason==='accessDenied.invalidIp'){
      return 'Supercell hat deine IP-Adresse abgelehnt. Vergleiche die IP-Freigabe deines Schlüssels mit der aktuellen Verbindung.'
    }
  }
  const errors:Record<number,string>={
    400:'Supercell hat die Anfrage abgelehnt. Prüfe den Spielertag.',
    401:'Ungültiger API-Schlüssel. Bitte ersetze ihn für dieses Dorf.',
    403:'Zugriff gesperrt. Prüfe den API-Schlüssel und die öffentliche IP-Adresse im Supercell-Entwicklerportal.',
    404:'Spieler nicht gefunden. Bitte prüfe den Tag.',
    429:'Zu viele Anfragen. Bitte versuche es später erneut.',
    503:'Supercell führt Wartungsarbeiten durch. Versuche es später erneut.',
  }
  return errors[response.status] || 'Supercell meldet einen Fehler ('+response.status+').'
}

export async function getPlayerProfile(tag:string,token:string):Promise<unknown>{
  const url=api+encodeURIComponent(tag)
  let response:Response
  try {response=await request(url,token)}
  catch(e){throw new Error(await connectionError(url,e))}
  if(!response.ok)throw new Error(await rejection(response))
  try{return await response.json()}
  catch{throw new Error('Ungültige Antwort von Supercell.')}
}
