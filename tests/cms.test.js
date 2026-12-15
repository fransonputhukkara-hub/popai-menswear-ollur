import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {handler} from '../lib/cms.js'
import {seed} from '../lib/seed.js'
import {validate} from '../lib/validate.js'
const random=()=>randomBytes(20).toString('hex')
function harness(){
  const records=new Map(),files=new Map(),code=random(),password=random()
  let id=0
  const store={
    async read(k){return structuredClone(records.get(k))},
    async write(k,body,tag){
      if(records.get(k)?.tag!==tag)throw Object.assign(Error('Conflict'),{http:409})
      const key=String(++id)
      records.set(k,{body:structuredClone(body),tag:key});return key
    },
    async upload(k,data){files.set(k,data)},
    async photo(k){return files.get(k)}
  }
  const app=handler(store,{POPAI_SETUP_CODE:code})
  const origin='https://popai.test'
  async function send(op,body,cookie='',from=origin){
    const payload=Buffer.isBuffer(body)?body:JSON.stringify(body)
    const res=await app(new Request(origin+'/api/cms?'+(op.startsWith('image=')?op:'op='+op),{method:body?'POST':'GET',headers:{origin:from,'x-popai':'admin',cookie},body:payload}))
    const data=res.headers.get('content-type').includes('json')?await res.json():await res.arrayBuffer()
    return {data,status:res.status,cookie:res.headers.get('set-cookie')?.split(';')[0]}
  }
  const setup=async()=>(await send('setup',{password,code})).cookie
  return {send,setup,code,password}
}
test('Seed contains all nine existing records with valid images',()=>{
  assert.deepEqual(validate(seed),seed)
  assert.equal(seed.products.length,9)
  for(const p of seed.products)assert.ok(readFileSync('.'+p.src).length)
})
test('Setup is protected and single use, sessions rotate with a password change',async()=>{
  const {send,setup,code,password}=harness()
  assert.equal((await send('setup',{code:'invalid',password})).status,403)
  assert.equal((await send('edit')).status,401)
  assert.equal((await send('preview')).status,401)
  assert.equal((await send('draft',{})).status,401)
  const c=await setup()
  assert.ok(c)
  assert.equal((await send('setup',{code,password})).status,403)
  assert.equal((await send('login',{password:random()})).status,401)
  assert.equal((await send('login',{password})).status,200)
  assert.equal((await send('password',{current:password,password:random()},c,'https://other.test')).status,403)
  const change=await send('password',{current:password,password:random()},c)
  assert.equal(change.status,200)
  assert.equal((await send('edit',undefined,c)).status,401)
  assert.equal((await send('edit',undefined,change.cookie)).status,200)
})
test('Draft visibility, hidden products, concurrent updates, publish, restore and discard',async()=>{
  const {send,setup}=harness(),c=await setup()
  const doc=(await send('edit',undefined,c)).data
  doc.data.products[0].status='hidden'
  doc.data.products[1].price='1250'
  doc.data.home.title='Test'
  const draft=await send('draft',doc,c)
  assert.equal(draft.status,200)
  assert.equal((await send('draft',doc,c)).status,409)
  assert.equal((await send('live')).data.products.length,9)
  assert.equal((await send('preview',undefined,c)).data.products.length,8)
  const pub=await send('publish',draft.data,c)
  const live=(await send('live')).data
  assert.equal(live.home.title,'Test');assert.equal(live.products[0].price,'1250')
  assert.equal(live.products.length,8)
  const older=await send('restore',pub.data,c)
  assert.equal(older.data.data.products.length,9)
  const discard=await send('discard',older.data,c)
  assert.equal(discard.data.data.products[0].status,'hidden')
})
test('Unpublished photos are visible to the editor only',async()=>{
  const {send,setup}=harness(),c=await setup()
  const bytes=readFileSync('assets/campaign.webp')
  assert.equal((await send('upload',bytes)).status,401)
  assert.equal((await send('upload',Buffer.from('invalid'),c)).status,400)
  const {src}=(await send('upload',bytes,c)).data
  const query=src.split('?')[1]
  assert.equal((await send(query)).status,404)
  assert.equal((await send(query,undefined,c)).data.byteLength,bytes.length)
  const doc=(await send('edit',undefined,c)).data
  doc.data.products[0].src=src
  const draft=await send('draft',doc,c)
  await send('publish',draft.data,c)
  assert.equal((await send(query)).data.byteLength,bytes.length)
})
test('Reject unsafe URLs and invalid references',()=>{
  for(const patch of [{price:'-4'},{group:'missing'},{url:'javascript:void(0)'},{src:'https://other.test/test.png'},{id:'bad id'}]){
    const data=structuredClone(seed)
    Object.assign(data.products[0],patch)
    assert.throws(()=>validate(data))
  }
})
