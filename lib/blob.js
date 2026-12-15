import {get,put,list,head,BlobNotFoundError,BlobPreconditionFailedError} from '@vercel/blob'


export const storage={
  async list(prefix){
    const entries=[]
    let cursor
    do{
      const result=await list({prefix,cursor,limit:1000})
      entries.push(...result.blobs.map(x=>({path:x.pathname,time:x.uploadedAt})))
      cursor=result.hasMore?result.cursor:undefined
    }while(cursor)
    return entries
  },
  async read(path,forWrite=false){
    // Get the canonical write precondition BEFORE reading the uncached document.
    // A concurrent write after head() must make the subsequent put() fail.
    let tag
    if(forWrite){
      try{
        tag=(await head(path)).etag
        if(!tag)throw new Error('Missing storage version')
      }catch(e){
        if(!(e instanceof BlobNotFoundError))throw e
      }
    }
    const data=await get(path,{access:'private',useCache:false})
    if(forWrite&&!!tag!==!!data)throw Object.assign(new Error('The document changed during the save.'),{http:409})
    if(!data)return null
    return {body:await new Response(data.stream).json(),tag:forWrite?tag:data.blob.etag}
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
