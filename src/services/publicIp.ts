// The IPv4-only endpoint returns the address seen from this browser's network.
// Keep this request separate from authenticated Supercell requests.
export async function fetchPublicIp():Promise<string>{
  const response=await fetch('https://api.ipify.org?format=json',{
    mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',
    referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000),
  })
  if(!response.ok)throw new Error('IP-Abfrage fehlgeschlagen.')
  const result:unknown=await response.json()
  const ip=result&&typeof result==='object'&&'ip' in result?result.ip:null
  if(typeof ip!=='string'||!/^([0-9]{1,3}\.){3}[0-9]{1,3}$/.test(ip)){
    throw new Error('Keine IPv4-Adresse erhalten.')
  }
  const octets=ip.split('.').map(Number)
  const [a,b]=octets
  if(octets.some(n=>n>255)||octets.join('.')!==ip||a===0||a===10||a===127||a>=224||
    (a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)){
    throw new Error('Keine öffentliche IPv4-Adresse erhalten.')
  }
  return ip
}
