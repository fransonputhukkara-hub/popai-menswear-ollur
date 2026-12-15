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
    async list(prefix){return [...records.keys(),...files.keys()].filter(k=>k.startsWith(prefix)).map(path=>({path,time:new Date().toISOString()}))},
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
    return {published:res.headers.get('X-Popai-Published'),data,status:res.status,cookie:res.headers.get('set-cookie')?.split(';')[0]}
  }
  const setup=async()=>(await send('setup',{password,code})).cookie
  return {send,setup,code,password,store}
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
import {snapshot} from '../lib/archive.js'
import {totp} from '../lib/security.js'
test('Variants, gallery and offer prices survive publication while stock levels stay private',async()=>{
  const {send,setup}=harness(),c=await setup()
  const doc=(await send('edit',undefined,c)).data
  const p=doc.data.products[0]
  Object.assign(p,{offer:'800',price:'999',sku:'A1',newArrival:true,featured:true,variants:[{size:'XL',color:'Ink',stock:3},{size:'S',color:'Ink',stock:0}]})
  const photo=(await send('upload',readFileSync('assets/campaign.webp'),c)).data.src
  p.gallery=[photo]
  assert.ok((await send('media',undefined,c)).data.some(x=>x.src===photo))
  doc.data.home.announcement='Store test'
  const saved=await send('draft',doc,c)
  assert.equal(saved.status,200)
  assert.equal((await send(photo.split('?')[1])).status,404)
  assert.equal((await send('publish',saved.data,c)).status,200)
  const live=(await send('live')).data
  assert.equal(live.home.announcement,'Store test')
  assert.equal(live.products[0].offer,'800')
  assert.equal(live.products[0].gallery[0],photo)
  assert.equal((await send(photo.split('?')[1])).status,200)
  assert.deepEqual(live.products[0].variants.map(v=>v.available),[true,false])
  assert.equal(live.products[0].variants[0].stock,undefined)
  assert.equal(live.products[0].sizes,'XL')
  p.variants[0].stock=0
  doc.version=(await send('edit',undefined,c)).data.version
  await send('draft',doc,c)
  assert.equal((await send('preview',undefined,c)).data.products[0].status,'sold')
  p.variants[0].stock=-1
  assert.throws(()=>validate(doc.data))
  p.variants[0].stock=1
  doc.data.products[1].sku='a1'
  assert.throws(()=>validate(doc.data))
  delete doc.data.products[1].sku
  p.offer='999'
  assert.throws(()=>validate(doc.data))
})
test('Staff can draft catalogue edits only. Disabled credentials and logout revoke access.',async()=>{
  const {send,setup,password}=harness(),owner=await setup(),pw=random()
  assert.equal((await send('staff',{current:password,staff:true,password:pw},owner)).status,200)
  const c=(await send('login',{staff:true,password:pw})).cookie
  const doc=(await send('edit',undefined,c)).data
  assert.equal(doc.role,'editor')
  doc.data.products[0].price='345'
  doc.data.home.title='Changed'
  const saved=await send('draft',doc,c)
  assert.equal(saved.data.data.home.title,seed.home.title)
  assert.equal(saved.data.data.products[0].price,'345')
  for(const op of ['publish','restore','rollback','backup','staff','key','password'])assert.equal((await send(op,{},c)).status,403)
  assert.equal((await send('backups',undefined,c)).status,403)
  await send('staff',{current:password,staff:false},owner)
  assert.equal((await send('edit',undefined,c)).status,401)
  await send('logout',{},owner)
  assert.equal((await send('edit',undefined,owner)).status,401)
})
test('Daily and manual snapshots keep drafts separate, recover deleted styles and rotate',async()=>{
  const {store,send,setup}=harness(),c=await setup()
  const doc=(await send('edit',undefined,c)).data
  const first=doc.data.products.shift()
  const saved=await send('draft',doc,c)
  assert.equal(saved.data.trash[0].id,first.id)
  assert.equal((await send('backup',{},c)).status,200)
  const recovered=await send('undelete',{version:saved.data.version,id:first.id},c)
  assert.equal(recovered.data.data.products.length,9)
  const rollback=await send('rollback',{name:'manual',part:'draft',version:recovered.data.version},c)
  assert.equal(rollback.data.data.products.length,8)
  assert.equal((await send('live')).data.products.length,9)
  const date=new Date('2026-01-01T04:00:00Z')
  await snapshot(store,true,date)
  assert.ok((await snapshot(store,true,date)).duplicate)
  for(let i=1;i<=32;i++)await snapshot(store,true,new Date(+date+i*86400000))
  const backups=await send('backups',undefined,c)
  assert.equal(backups.data.length,31)
  assert.ok(backups.data.some(x=>x.name==='manual'))
  assert.equal((await send('backups')).status,401)
})
test('One-time recovery and optional authenticator protect the owner',async()=>{
  assert.equal(totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',1),'287082')
  const {send,setup,password}=harness(),c=await setup()
  const key=(await send('key',{current:password},c)).data.key
  const enrol=(await send('enrol',{current:password},c)).data
  const pin=totp(enrol.secretKey,Math.floor(Date.now()/30000))
  assert.equal((await send('enable',{...enrol,current:password,pin},c)).status,200)
  assert.equal((await send('login',{password})).status,403)
  assert.equal((await send('login',{password,pin})).status,403)
  const next=random()
  assert.equal((await send('recover',{password:next,code:key})).status,200)
  assert.equal((await send('edit',undefined,c)).status,401)
  assert.equal((await send('recover',{password:next,code:key})).status,403)
  assert.equal((await send('login',{password:next})).status,200)
})

test('The public revision follows confirmed publications only, including repeat edits',async()=>{
  const {send,setup}=harness(),owner=await setup()
  let state=(await send('edit',undefined,owner)).data
  let visibleRevision='initial'
  for(const message of ['New collection','Back in stock']){
    state.data.home.announcement=message
    const draft=await send('draft',state,owner)
    assert.equal(draft.status,200)
    const before=await send('live')
    assert.equal(before.published,visibleRevision)
    assert.notEqual(before.data.home.announcement,message)
    const pub=await send('publish',{version:draft.data.version},owner)
    assert.equal(pub.status,200)
    state=pub.data
    const live=await send('live')
    assert.equal(live.published,state.published)
    assert.equal(live.data.home.announcement,message)
    assert.equal(live.data.draft,undefined)
    assert.equal((await send('publish',{version:draft.data.version},owner)).status,409)
    visibleRevision=state.published
  }
})

import {runInNewContext} from 'node:vm'
const {saveWithRecovery}=runInNewContext(readFileSync('admin/drafts.js','utf8')+'\n;({saveWithRecovery})',{structuredClone})
async function editors(){
  const {send,setup,store}=harness(),owner=await setup()
  const request=async(op,payload)=>{
    const {status,data}=await send(op,payload,owner)
    if(status!==200)throw Object.assign(Error(data.error),{status})
    return data
  }
  const base=await request('edit')
  const change=structuredClone(base.data)
  change.home.season='Christmas collection'
  return {base,change,request,store}
}
test('Homepage caption survives another tab saving an announcement and price. Publication waits for review',async()=>{
  const {base,change,request}=await editors()
  const other=structuredClone(base)
  other.data.home.announcement='Open on Sunday'
  other.data.products[0].price='899'
  await request('draft',other)
  const result=await saveWithRecovery(base,change,request,()=>assert.fail('unrelated edits'))
  assert.equal(result.review,true)
  const draft=await request('edit')
  assert.equal(draft.data.home.season,'Christmas collection')
  assert.equal(draft.data.home.announcement,'Open on Sunday')
  assert.equal(draft.data.products[0].price,'899')
  assert.equal((await request('live')).home.season,seed.home.season)
  await request('publish',{version:draft.version})
  assert.equal((await request('live')).home.season,'Christmas collection')
})
test('Two changes to the same caption require a decision. Cancel preserves both edits',async()=>{
  const {base,change,request}=await editors()
  const other=structuredClone(base)
  other.data.home.season='New Year'
  await request('draft',other)
  const result=await saveWithRecovery(base,change,request,({key,mine,saved})=>{
    assert.equal(key,'season');assert.equal(saved,'New Year');assert.equal(mine,'Christmas collection')
    return false
  })
  assert.equal(result,null)
  assert.equal((await request('edit')).data.home.season,'New Year')
  assert.equal(change.home.season,'Christmas collection')
  const accepted=await saveWithRecovery(base,change,request,()=>true)
  assert.equal(accepted.review,true)
  assert.equal((await request('edit')).data.home.season,'Christmas collection')
})
test('A third editor racing confirmation never gets overwritten',async()=>{
  const {base,change,request}=await editors()
  const other=structuredClone(base)
  other.data.home.season='Weekend'
  const newer=await request('draft',other)
  await assert.rejects(saveWithRecovery(base,change,request,async()=>{
    newer.data.home.season='Festival'
    await request('draft',newer)
    return true
  }),/Draft not saved/)
  assert.equal((await request('edit')).data.home.season,'Festival')
})
test('Saving then publishing does not depend on upload and download ETags having identical formatting',async()=>{
  const {base,change,request,store}=await editors()
  const original=store.write
  store.write=async(...args)=>'W/"'+await original(...args)+'"'
  const saved=await request('draft',{version:base.version,data:change})
  assert.equal(saved.version,(await request('edit')).version)
  const pub=await request('publish',{version:saved.version})
  assert.equal(pub.version,(await request('edit')).version)
  await assert.rejects(request('draft',{version:saved.version,data:base.data}),{status:409})
})
test('An invalid price is returned as validation feedback, with no conflict retry',async()=>{
  const {base,change,request}=await editors()
  change.products[0].price='-5'
  let count=0
  await assert.rejects(saveWithRecovery(base,change,(...args)=>{count++;return request(...args)}),{status:400})
  assert.equal(count,1)
})
