import test from 'node:test'
import assert from 'node:assert/strict'
import {fetchPublicIp} from '../src/services/publicIp'

test('IP lookup is opt-in and requests an IPv4 without credentials, redirects or caching',async t=>{
  let ip='203.0.113.12'
  const request=t.mock.method(globalThis,'fetch',async(url:string,options:RequestInit)=>{
    assert.equal(url,'https://api.ipify.org?format=json')
    assert.equal(options.credentials,'omit')
    assert.equal(options.headers,undefined)
    assert.equal(options.body,undefined)
    assert.equal(options.referrerPolicy,'no-referrer')
    assert.equal(options.cache,'no-store')
    assert.equal(options.redirect,'error')
    return Response.json({ip})
  })
  assert.equal(request.mock.callCount(),0)
  assert.equal(await fetchPublicIp(),ip)
  ip='203.0.113.13'
  assert.equal(await fetchPublicIp(),ip)
  assert.equal(request.mock.callCount(),2)
})

test('rejects invalid addresses and unavailable services',async t=>{
  let response:Response
  t.mock.method(globalThis,'fetch',async()=>response)
  for(const ip of [null,{},'::1','192.168.10.10','127.0.0.1','10.1.1.1','100.64.1.3','1.2.3.400','012.3.5.6','1.2.3.4/path']){
    response=Response.json({ip})
    await assert.rejects(fetchPublicIp())
  }
  response=Response.json({ip:'203.0.113.12'},{status:503})
  await assert.rejects(fetchPublicIp())
})
