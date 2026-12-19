import test from 'node:test'
import assert from 'node:assert/strict'
import {testSupercellKey,HiddenProfileError} from '../src/services/supercell'
import {keyInfoFor,tokenOf} from '../src/services/credentials'
import {compareIp} from '../src/services/keyInfo'
import {fetchPlayer,newAccount} from '../src/services/accounts'

function sample(payload:object){
  const encode=(part:object)=>Buffer.from(JSON.stringify(part)).toString('base64url')
  return encode({typ:'JWT'})+'.'+encode(payload)+'.fake'
}
const account=newAccount('Demo',1,'#2PP')
const token=sample({
  scopes:['clash'],sub:'private',limits:[{type:'client',cidrs:['203.0.113.64/26','192.0.2.87/32','198.51.100.3']}],
})

test('in-game, incomplete, expired and wrong-game tokens get local feedback before network access',async t=>{
  const stub=t.mock.method(globalThis,'fetch',async()=>{throw new Error('unexpected request')})
  await assert.rejects(fetchPlayer(account,[],'ABC12345'),/Dorf-Token/)
  assert.throws(()=>tokenOf('eyJabc.broken.'),/unvollständig/)
  assert.throws(()=>tokenOf(sample({exp:1})),/abgelaufen/)
  assert.throws(()=>tokenOf(sample({scopes:['clashroyale']})),/anderen Spiel/)
  assert.equal(tokenOf('Bearer '+token),token)
  assert.equal(stub.mock.callCount(),0)
})

test('only IP rules are kept as hints and exact addresses and prefixes are compared locally',()=>{
  const info=keyInfoFor('Bearer '+token)
  assert.deepEqual(info,{networks:['203.0.113.64/26','192.0.2.87/32','198.51.100.3']})
  for(const ip of ['203.0.113.64','203.0.113.127','192.0.2.87','198.51.100.3']){
    assert.equal(compareIp(ip,info.networks),'match')
  }
  for(const ip of ['203.0.113.63','203.0.113.128','192.0.2.88']){
    assert.equal(compareIp(ip,info.networks),'mismatch')
  }
  assert.equal(compareIp('203.0.113.99',['0.0.0.0/0']),'match')
  assert.equal(compareIp('203.0.113.99',keyInfoFor(sample({})).networks),'unknown')
  for(const rule of ['invalid','192.0.2.1/33','192.0.2.1/-1','2001:db8::1','192.0.2.256']){
    assert.equal(compareIp('203.0.113.99',[rule]),'unknown')
  }
})

test('when the browser hides a response the reachability test omits credentials',async t=>{
  const stub=t.mock.method(globalThis,'fetch',async(url:string,options:RequestInit)=>{
    assert.equal(url,'https://api.clashofclans.com/v1/players/%232PP')
    if(options.method==='GET')throw new TypeError('Failed to fetch')
    assert.equal(options.method,'OPTIONS')
    assert.equal(options.credentials,'omit')
    assert.equal(options.headers,undefined)
    assert.equal(options.body,undefined)
    assert.equal(options.redirect,'error')
    return new Response(null,{status:200})
  })
  await assert.rejects(fetchPlayer(account,[],token),e=>e instanceof HiddenProfileError&&e.message.includes('Supercell ist erreichbar'))
  assert.equal(stub.mock.callCount(),2)
})

test('no extra requests after timeouts or visible HTTP errors, and raw replies stay private',async t=>{
  const stub=t.mock.method(globalThis,'fetch',async():Promise<Response>=>{throw new DOMException('timeout','AbortError')})
  await assert.rejects(fetchPlayer(account,[],token),/Zeitüberschreitung/)
  stub.mock.mockImplementation(async()=>Response.json({reason:'accessDenied.invalidIp',message:'private'},{status:403}))
  await assert.rejects(fetchPlayer(account,[],token),e=>e instanceof Error&&e.message.includes('IP-Adresse abgelehnt')&&!e.message.includes('private'))
  stub.mock.mockImplementation(async()=>new Response(null,{status:429}))
  await assert.rejects(fetchPlayer(account,[],token),/Zu viele/)
  assert.equal(stub.mock.callCount(),3)
})

test('a failed connection check does not claim that a key is invalid',async t=>{
  t.mock.method(globalThis,'fetch',async()=>{throw new TypeError('Failed to fetch')})
  await assert.rejects(fetchPlayer(account,[],token),/Verbindungstest ohne Schlüssel/)
})

test('separate location check uses only Supercell and never sends the village tag',async t=>{
  const stub=t.mock.method(globalThis,'fetch',async(url:string,options:RequestInit)=>{
    assert.equal(url,'https://api.clashofclans.com/v1/locations?limit=1')
    assert.equal(options.method,'GET')
    assert.deepEqual(options.headers,{Authorization:'Bearer '+token})
    assert.equal(options.credentials,'omit')
    assert.equal(options.redirect,'error')
    assert.equal(options.referrerPolicy,'no-referrer')
    assert.equal(options.cache,'no-store')
    return Response.json({items:[{id:32000000}]})
  })
  await testSupercellKey('Bearer '+token)
  assert.equal(stub.mock.callCount(),1)
  stub.mock.mockImplementation(async()=>Response.json({message:'private content'},{status:403}))
  await assert.rejects(testSupercellKey(token),/Zugriff gesperrt/)
  stub.mock.mockImplementation(async()=>Response.json({items:[]}))
  await assert.rejects(testSupercellKey(token),/keine lesbare Antwort/)
  stub.mock.mockImplementation(async()=>{throw new TypeError('network')})
  await assert.rejects(testSupercellKey(token),/keine lesbare Antwort/)
  await assert.rejects(testSupercellKey('ABC12345'),/Dorf-Token/)
  assert.equal(stub.mock.callCount(),4)
})
