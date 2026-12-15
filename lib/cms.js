import {randomBytes,randomUUID,createHmac,timingSafeEqual,scrypt} from 'node:crypto'
import {promisify} from 'node:util'
import {seed} from './seed.js'
import {validate,visible,check} from './validate.js'

const derive=promisify(scrypt)
const account='private/access-v1.json',content='store/content-v1.json'
const rand=()=>randomBytes(32).toString('hex')
const eq=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b))
const hash=async (pw,salt)=>(await derive(pw,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024})).toString('hex')
const sign=(key,value)=>createHmac('sha256',key).update(value).digest('hex')
const time=()=>new Date().toISOString()
const json=(data,status=200,extra={})=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...extra}})
function cookie(key){
  const expires=Date.now()+8*3600000
  const value=key?expires+'.'+sign(key,String(expires)):''
  return {'Set-Cookie':'__Host-popai='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+(key?28800:0)}
}
function signed(req,auth){
  const parts=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-popai=(\d+)\.([a-f0-9]{64})(?:;|$)/)
  return !!(auth&&parts&&Number(parts[1])>Date.now()&&eq(parts[2],sign(auth.key,parts[1])))
}
const clean=(state,tag)=>({version:tag||'initial',data:state.draft||state.live,pending:!!state.draft,updated:state.updated||null,published:state.published||null,canRestore:!!state.previous})
function images(data){return new Set([data.home.hero,data.home.banner,data.contact.photo,...data.groups.map(g=>g.src),...data.products.map(p=>p.src)])}

export function handler(store,env){
  const attempts=new Map()
  async function state(){
    const doc=await store.read(content)
    return {body:doc?.body||{live:seed},tag:doc?.tag}
  }
  return async function handle(request){
    try{
      const url=new URL(request.url)
      const op=url.searchParams.get('op')||'live',photo=url.searchParams.get('image')
      const post=request.method==='POST'
      check(request.method==='GET'||post,'Method not allowed.',405)
      if(post){
        const origin=request.headers.get('origin')
        check(origin===url.origin&&request.headers.get('x-popai')==='admin','Use this site to submit changes.',403)
        check(Number(request.headers.get('content-length')||0)<3500000,'File too large.',413)
      }
      if(!post&&op==='live'&&!photo){
        const {body}=await state()
        return json(visible(body.live))
      }
      if(!post&&photo){
        check(/^[a-f0-9-]{36}\.webp$/.test(photo),'Photo not found.',404)
        const {body}=await state()
        const src='/api/cms?image='+photo
        const live=images(visible(body.live)).has(src)
        if(!live)check(signed(request,(await store.read(account))?.body),'Photo not found.',404)
        const bytes=await store.photo('media/'+photo)
        check(bytes,'Photo not found.',404)
        return new Response(bytes,{headers:{'Content-Type':'image/webp','X-Content-Type-Options':'nosniff','Cache-Control':live?'public, max-age=86400, immutable':'private, no-store'}})
      }
      check(!!env.POPAI_SETUP_CODE,'The editor is available on the production site only.',503)
      if(post&&op==='logout')return json({ok:true},200,cookie(null))
      const existing=await store.read(account),auth=existing?.body
      const logged=signed(request,auth)
      if(!post&&op==='session')return json({logged,setup:!auth})
      if(post&&['setup','login','password'].includes(op)){
        const ip=request.headers.get('x-vercel-forwarded-for')||request.headers.get('x-real-ip')||'unknown'
        const now=Date.now()
        if(attempts.size>2500)for(const [k,v] of attempts)if(v.reset<now)attempts.delete(k)
        const last=attempts.get(ip)
        const counter=last&&last.reset>now?last:{count:0,reset:now+300000}
        check(counter.count<8,'Too many attempts. Try again in five minutes.',429)
        attempts.set(ip,counter);counter.count++
        const {password,code,current}=await request.json()
        check(typeof password==='string'&&password.length<=180,'Check your password.')
        if(op==='login'){
          check(auth&&eq(await hash(password,auth.salt),auth.digest),'Incorrect password.',401)
          attempts.delete(ip)
          return json({ok:true},200,cookie(auth.key))
        }
        if(op==='setup'){
          check(!existing&&eq(code,env.POPAI_SETUP_CODE),'Incorrect or already used setup code.',403)
        }else{
          check(logged,'Sign in again.',401)
          check(typeof current==='string'&&current.length<=180&&eq(await hash(current,auth.salt),auth.digest),'Incorrect current password.',403)
        }
        check(password.trim().length>=12&&password!==env.POPAI_SETUP_CODE,'Choose a separate password with at least 12 characters.')
        const salt=rand(),key=rand()
        await store.write(account,{salt,key,digest:await hash(password,salt)},existing?.tag)
        attempts.delete(ip)
        return json({ok:true},200,cookie(key))
      }
      check(logged,'Sign in again.',401)
      if(post&&op==='upload'){
        const buf=Buffer.from(await request.arrayBuffer())
        check(buf.length<=3000000&&buf.length>20&&buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP','Choose a smaller photo in WebP format.')
        const name=randomUUID()+'.webp'
        await store.upload('media/'+name,buf)
        return json({src:'/api/cms?image='+name})
      }
      const {body,tag}=await state()
      if(!post&&op==='edit')return json(clean(body,tag))
      if(!post&&op==='preview')return json(visible(body.draft||body.live))
      check(post&&['draft','publish','discard','restore'].includes(op),'Unknown operation.',400)
      const input=await request.json()
      check(input.version===(tag||'initial'),'Another edit was saved. Reload before editing again.',409)
      if(op==='draft')body.draft=validate(input.data)
      if(op==='publish'){
        check(body.draft,'Save a draft before publishing.')
        body.previous=body.live
        body.live=validate(body.draft)
        body.published=time()
        delete body.draft
      }
      if(op==='restore'){
        check(body.previous,'No earlier publication.')
        body.draft=body.previous
      }
      if(op==='discard')delete body.draft
      body.updated=time()
      const newTag=await store.write(content,body,tag)
      return json(clean(body,newTag))
    }catch(e){
      if(e.http)return json({error:e.message},e.http)
      if(e instanceof SyntaxError)return json({error:'Invalid data.'},400)
      console.error('CMS operation failed',e.name,e.code||'storage')
      return json({error:'The store could not load or save changes. Please retry.'},503)
    }
  }
}
