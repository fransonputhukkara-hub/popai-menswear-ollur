import {get,put,BlobPreconditionFailedError} from '@vercel/blob'
import {handler} from '../lib/cms.js'

const storage={
  async read(path){
    const data=await get(path,{access:'private',useCache:false})
    if(!data)return null
    return {body:await new Response(data.stream).json(),tag:data.blob.etag}
  },
  async write(path,body,tag){
    try{
      const out=await put(path,JSON.stringify(body),{access:'private',addRandomSuffix:false,contentType:'application/json',allowOverwrite:!!tag,...(tag?{ifMatch:tag}:{})})
      return out.etag
    }catch(e){
      if(e instanceof BlobPreconditionFailedError||/already exists/i.test(e.message))throw Object.assign(new Error('Another edit was saved. Reload before editing again.'),{http:409})
      throw e
    }
  },
  async upload(path,bytes){
    await put(path,bytes,{access:'private',contentType:'image/webp',addRandomSuffix:false})
  },
  async photo(path){
    const data=await get(path,{access:'private'})
    return data?.stream
  }
}
export default {fetch:handler(storage,process.env)}
