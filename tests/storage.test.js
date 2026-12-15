import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import test from 'node:test'

const source=readFileSync('lib/blob.js','utf8').replace(/^import [^\n]+/,'').replace('export const storage','const storage')
class BlobNotFoundError extends Error{}
class BlobPreconditionFailedError extends Error{}
function mock(){
  const db=new Map()
  let n=0
  const storage=runInNewContext(source+'\n;storage',{
    Response,BlobNotFoundError,BlobPreconditionFailedError,
    head:async path=>{
      if(!db.has(path))throw new BlobNotFoundError()
      return {etag:db.get(path).etag}
    },
    get:async(path,opts)=>{
      assert.equal(opts.useCache,false)
      if(!db.has(path))return null
      return {stream:new Response(db.get(path).body).body,blob:{etag:'W/'+db.get(path).etag}}
    },
    put:async(path,body,opts)=>{
      const old=db.get(path)
      if(old&&!opts.allowOverwrite)throw Error('Already exists')
      if(old&&old.etag!==opts.ifMatch)throw new BlobPreconditionFailedError()
      const etag='"'+(++n)+'"'
      db.set(path,{etag,body})
      return {etag}
    }
  })
  return storage
}
test('Use canonical Blob metadata for writes. Keep new and concurrent records protected',async()=>{
  const storage=mock(),key='store/content-v1.json'
  assert.equal(await storage.read(key,true),null)
  await storage.write(key,{n:1})
  await assert.rejects(storage.write(key,{n:2}),{http:409})
  const {tag}=await storage.read(key,true)
  assert.equal(tag,'"1"')
  await storage.write(key,{n:3},tag)
  await assert.rejects(storage.write(key,{n:4},tag),{http:409})
  assert.equal((await storage.read(key)).body.n,3)
})
