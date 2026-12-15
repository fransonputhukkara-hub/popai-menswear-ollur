import {randomUUID,createHash} from 'node:crypto'
import {validate,visible,check} from './validate.js'
import {readState,content,images,media,backups,snapshot,recover} from './archive.js'
import {security,account,roleOf,accountInfo} from './security.js'

const time=()=>new Date().toISOString()
const json=(data,status=200,extra={})=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...extra}})
// HTTP ETags can differ between Blob download and upload responses.
// Use the document itself for editor versions. The storage write still uses If-Match.
const version=s=>s.revision||createHash('sha256').update(JSON.stringify(s)).digest('hex')
const clean=(s,access)=>({version:version(s),data:s.draft||s.live,pending:!!s.draft,updated:s.updated||null,published:s.published||null,canRestore:!!s.previous,history:s.history||[],trash:s.trash||[],...access})
const actions=['setup','login','password','logout','key','recover','staff','enrol','enable','disable']
export function handler(store,env){
  const change=security(store,env,json)
  return async function handle(request){
    try{
      const url=new URL(request.url)
      const op=url.searchParams.get('op')||'live',photo=url.searchParams.get('image')
      const post=request.method==='POST'
      check(request.method==='GET'||post,'Method not allowed.',405)
      if(post){
        check(request.headers.get('origin')===url.origin&&request.headers.get('x-popai')==='admin','Use this site to submit changes.',403)
        check(Number(request.headers.get('content-length')||0)<3500000,'File too large.',413)
      }
      if(!post&&op==='live'&&!photo){
        const {body}=await readState(store)
        return json(visible(body.live),200,{'X-Popai-Published':body.published||'initial'})
      }
      if(!post&&photo){
        check(/^[a-f0-9-]{36}\.webp$/.test(photo),'Photo not found.',404)
        const {body}=await readState(store)
        const live=images(visible(body.live)).has('/api/cms?image='+photo)
        if(!live)check(env.POPAI_SETUP_CODE&&roleOf(request,(await store.read(account))?.body),'Photo not found.',404)
        const bytes=await store.photo('media/'+photo)
        check(bytes,'Photo not found.',404)
        return new Response(bytes,{headers:{'Content-Type':'image/webp','X-Content-Type-Options':'nosniff','Cache-Control':live?'public, max-age=86400, immutable':'private, no-store'}})
      }
      check(!!env.POPAI_SETUP_CODE,'The editor is available on the production site only.',503)
      const existing=await store.read(account),auth=existing?.body
      const role=roleOf(request,auth)
      if(!post&&op==='session')return json({logged:!!role,setup:!auth})
      if(post&&actions.includes(op))return await change(request,existing,op,role)
      check(role,'Sign in again.',401)
      if(post&&op==='upload'){
        const buf=Buffer.from(await request.arrayBuffer())
        check(buf.length<=3000000&&buf.length>20&&buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP'&&buf.readUInt32LE(4)+8===buf.length&&['VP8 ','VP8L','VP8X'].includes(buf.toString('ascii',12,16)),'Choose a smaller photo in WebP format.')
        const name=randomUUID()+'.webp'
        await store.upload('media/'+name,buf)
        return json({src:'/api/cms?image='+name})
      }
      if(op==='backup'||op==='backups'){
        check(role==='owner','Owner access required.',403)
        if(post&&op==='backup')return json(await snapshot(store))
        if(!post&&op==='backups')return json(await backups(store))
        check(false,'Method not allowed.',405)
      }
      const {body,tag}=await readState(store,post),access=accountInfo(auth,role)
      if(!post&&op==='edit')return json(clean(body,access))
      if(!post&&op==='preview')return json(visible(body.draft||body.live))
      if(!post&&op==='media')return json(await media(store,body))
      check(post&&['draft','publish','discard','restore','rollback','undelete'].includes(op),'Unknown operation.')
      check(role==='owner'||op==='draft','Owner access required.',403)
      const input=await request.json()
      check(input.version===version(body),'Another edit was saved. Reload before editing again.',409)
      const before=body.draft||body.live
      if(op==='draft'){
        body.draft=validate(input.data)
        if(role==='editor'){
          body.draft.home=before.home;body.draft.contact=before.contact
        }
      }
      if(op==='publish'){
        check(body.draft,'Save a draft before publishing.')
        body.previous=body.live
        body.live=validate(body.draft)
        body.published=time()
        delete body.draft
      }
      if(op==='restore'){
        check(body.previous,'No earlier publication.')
        body.draft=validate(body.previous)
      }
      if(op==='rollback')body.draft=validate(await recover(store,input.name,input.part))
      if(op==='discard')delete body.draft
      if(op==='undelete'){
        const item=body.trash?.find(p=>p.id===input.id)
        check(item,'Deleted item not found.')
        check(before.groups.some(g=>g.name===item.group),'Recreate its original category first.')
        body.draft=validate({...before,products:[item,...before.products]})
      }
      const after=new Set((body.draft||body.live).products.map(p=>p.id))
      const removed=before.products.filter(p=>!after.has(p.id))
      body.trash=[...removed,...(body.trash||[])].filter(p=>!after.has(p.id)).slice(0,30)
      body.revision=randomUUID()
      body.updated=time()
      body.history=[{role,op,at:body.updated},...(body.history||[])].slice(0,50)
      await store.write(content,body,tag)
      return json(clean(body,access))
    }catch(e){
      if(e.http)return json({error:e.message},e.http)
      if(e instanceof SyntaxError)return json({error:'Invalid data.'},400)
      console.error('CMS operation failed',e.name,e.code||'storage')
      return json({error:'The store could not load or save changes. Please retry.'},503)
    }
  }
}
