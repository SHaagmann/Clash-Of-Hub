// Treat all claims as untrusted hints for the user. Only a successful profile
// request can confirm that Supercell accepts the key. Don't retain the payload.
export type KeyInfo = {problem?:string; networks?:string[]}

function claims(part:string):Record<string,unknown>|undefined {
  try {
    const bytes=atob(part.replaceAll('-','+').replaceAll('_','/'))
    const data:unknown=JSON.parse(new TextDecoder().decode(Uint8Array.from(bytes,c=>c.charCodeAt(0))))
    if(data && typeof data==='object' && !Array.isArray(data))return data as Record<string,unknown>
  } catch { /* An incomplete paste is common while typing. */ }
}

export function inspectKey(token:string):KeyInfo {
  const parts=token.split('.')
  if(parts.length===1 && token.length<=24){
    return {problem:'Der Code ist zu kurz. Den Dorf-Token aus dem Spiel brauchst du hier nicht. Kopiere den langen API-Schlüssel aus dem Supercell-Entwicklerportal.'}
  }
  const broken='Der API-Schlüssel ist unvollständig oder fehlerhaft. Kopiere den ganzen Schlüssel aus „My Account“ im Clash-of-Clans-Entwicklerportal.'
  if(!token.startsWith('eyJ'))return {}
  if(parts.length!==3||parts.some(part=>!part))return {problem:broken}
  const payload=claims(parts[1])
  if(!payload||!claims(parts[0]))return {problem:broken}
  if(typeof payload.exp==='number' && payload.exp<=Date.now()/1000){
    return {problem:'Laut Zeitstempel ist der API-Schlüssel abgelaufen. Prüfe deine Gerätezeit und erstelle bei Bedarf einen neuen Schlüssel.'}
  }
  if(Array.isArray(payload.scopes)&&!payload.scopes.includes('clash')&&
    payload.scopes.some(s=>s==='clashroyale'||s==='brawlstars')){
    return {problem:'Dieser API-Schlüssel gehört zu einem anderen Spiel. Erstelle ihn im Entwicklerportal für Clash of Clans.'}
  }
  const networks:string[]=[]
  if(Array.isArray(payload.limits)){
    for(const limit of payload.limits){
      if(limit?.type!=='client'||!Array.isArray(limit.cidrs))continue
      for(const rule of limit.cidrs){
        if(typeof rule!=='string')return {}
        networks.push(rule)
      }
    }
  }
  return networks.length?{networks}:{}
}

function ipv4(value:string) {
  const parts=value.split('.')
  if(parts.length!==4||!parts.every(p=>/^\d{1,3}$/.test(p)&&Number(p)<256&&String(Number(p))===p))return
  return parts.reduce((address,part)=>address*256+Number(part),0)
}

export function compareIp(ip:string,networks?:string[]):'match'|'mismatch'|'unknown'{
  const address=ipv4(ip)
  if(address===undefined||!networks?.length)return 'unknown'
  let unknown=false
  for(const entry of networks){
    const [base,width='32',...extra]=entry.trim().split('/')
    const prefix=ipv4(base)
    if(prefix===undefined||extra.length||!/^\d{1,2}$/.test(width)||Number(width)>32){
      unknown=true
      continue
    }
    const size=2**(32-Number(width))
    if(Math.floor(address/size)===Math.floor(prefix/size))return 'match'
  }
  return unknown?'unknown':'mismatch'
}
