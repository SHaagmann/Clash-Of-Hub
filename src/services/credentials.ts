import type {Account} from '../types'
import {inspectKey,type KeyInfo} from './keyInfo'

// Kept outside the account, session recovery data, backups and React props.
// A non-exportable key avoids storing the token in cleartext. Code executing
// on the same origin can still request decryption, just like this app.
export interface LocalCredential {
  id:string
  tag:string
  key:CryptoKey
  iv:Uint8Array<ArrayBuffer>
  ciphertext:ArrayBuffer
}

function cleanToken(value:string){
  const token=value.trim().replace(/^Bearer\s+/i,'')
  if(!token || token.length>8192 || !/^[a-zA-Z0-9._~+/-]+=*$/.test(token) || /^Bearer$/i.test(token)){
    throw new Error('Bitte gib einen gültigen API-Schlüssel aus dem Supercell-Entwicklerportal ein.')
  }
  return token
}

export function keyInfoFor(value:string):KeyInfo {
  try {return inspectKey(cleanToken(value))}
  catch {return {problem:'Bitte gib einen gültigen API-Schlüssel aus dem Supercell-Entwicklerportal ein.'}}
}

export function tokenOf(value:string){
  const token=cleanToken(value)
  const {problem}=inspectKey(token)
  if(problem)throw new Error(problem)
  return token
}

type Owner=Pick<Account,'id'|'tag'|'demo'>
function binding({id,tag}:Owner){
  return new TextEncoder().encode(JSON.stringify([id,tag]))
}

export async function sealCredential(owner:Owner,value:string):Promise<LocalCredential>{
  const token=tokenOf(value)
  if(!owner.tag || owner.demo)throw new Error('Ein eigener Spielertag ist erforderlich.')
  if(!crypto.subtle)throw new Error('Zum Speichern von Schlüsseln benötigt ClashHub HTTPS oder localhost.')
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:binding(owner)},key,new TextEncoder().encode(token))
  return {id:owner.id,tag:owner.tag,key,iv,ciphertext}
}

export async function openCredential(owner:Owner,row?:LocalCredential){
  if(!row||owner.demo||row.id!==owner.id||!owner.tag||row.tag!==owner.tag){
    throw new Error('Für dieses Dorf ist kein API-Schlüssel gespeichert.')
  }
  try{
    const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:row.iv,additionalData:binding(owner)},row.key,row.ciphertext)
    return new TextDecoder().decode(clear)
  }catch{
    throw new Error('Schlüssel nicht lesbar. Bitte hinterlege ihn für dieses Dorf erneut.')
  }
}
