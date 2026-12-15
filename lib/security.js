import {createHmac,randomBytes,timingSafeEqual,scrypt} from 'node:crypto'
import {promisify} from 'node:util'
import {check} from './validate.js'
const derive=promisify(scrypt)
const rand=()=>randomBytes(32).toString('hex')
const eq=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b))
const hash=async (pw,salt)=>(await derive(pw,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024})).toString('hex')
const sign=(key,value)=>createHmac('sha256',key).update(value).digest('hex')
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function secret(){
  return Array.from(randomBytes(32),v=>alphabet[v&31]).join('')
}
export function totp(key,step){
  const bits=Array.from(key,c=>alphabet.indexOf(c).toString(2).padStart(5,'0')).join('')
  const bytes=Buffer.from(bits.match(/.{8}/g).map(b=>parseInt(b,2)))
  const counter=Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(step))
  const digest=createHmac('sha1',bytes).update(counter).digest()
  return String((digest.readUInt32BE(digest[19]&15)&0x7fffffff)%1000000).padStart(6,'0')
}
function verify(key,pin,last=0){
  const step=Math.floor(Date.now()/30000)
  const n=[step,step-1,step+1].find(i=>i>last&&eq(totp(key,i),pin))
  check(n,'Use a fresh six-digit authenticator code.',403)
  return n
}
export const account='private/access-v1.json'
export function cookie(key){
  const msg=Date.now()+28800000+'.'+rand()
  const value=key?msg+'.'+sign(key,msg):''
  return {'Set-Cookie':'__Host-popai='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+(key?28800:0)}
}
function parse(req){
  return req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-popai=(\d+)\.([a-f0-9]{64})\.([a-f0-9]{64})(?:;|$)/)
}
export function roleOf(req,auth){
  const parts=parse(req)
  if(!auth||!parts||+parts[1]<=Date.now()||auth.revoked?.some(x=>x.id===parts[2]))return ''
  const valid=a=>a&&eq(parts[3],sign(a.key,parts[1]+'.'+parts[2]))
  return valid(auth)?'owner':valid(auth.editor)?'editor':''
}
export const accountInfo=(auth,role)=>role==='owner'?{role,staff:!!auth.editor,second:!!auth.second,recovery:!!auth.recovery}:{role}
export function security(store,env,json){
  const attempts=new Map()
  return async function change(request,existing,op,role){
    const auth=existing?.body
    const write=value=>store.write(account,value,existing?.tag)
    if(op==='logout'){
      if(role){
        const parts=parse(request)
        auth.revoked=[...(auth.revoked||[]).filter(x=>x.until>Date.now()).slice(-127),{id:parts[2],until:+parts[1]}]
        await write(auth)
      }
      return json({ok:true},200,cookie(null))
    }
    const ip=request.headers.get('x-vercel-forwarded-for')||request.headers.get('x-real-ip')||'unknown'
    const now=Date.now()
    if(attempts.size>2500)for(const [k,v] of attempts)if(v.reset<now)attempts.delete(k)
    const last=attempts.get(ip)
    const counter=last&&last.reset>now?last:{count:0,reset:now+300000}
    check(counter.count<8,'Too many attempts. Try again in five minutes.',429)
    attempts.set(ip,counter);counter.count++
    const {password,code,current,staff,pin,secretKey,ticket,until}=await request.json()
    const credentials=async()=>{
      check(typeof password==='string'&&password.length<=180&&password.trim().length>=12&&password!==env.POPAI_SETUP_CODE,'Choose a separate password with at least 12 characters.')
      const salt=rand()
      return {salt,key:rand(),digest:await hash(password,salt)}
    }
    const matches=async (pw,user)=>!!user&&typeof pw==='string'&&pw.length<=180&&eq(await hash(pw,user.salt),user.digest)
    const done=(data,key)=>{attempts.delete(ip);return json(data,200,key?cookie(key):{})}
    if(op==='setup'){
      check(!existing&&eq(code,env.POPAI_SETUP_CODE),'Incorrect or already used setup code.',403)
      const fresh=await credentials()
      await write(fresh)
      return done({ok:true},fresh.key)
    }
    check(auth,'Set up the store first.',401)
    if(op==='login'){
      const user=staff?auth.editor:auth
      check(await matches(password,user),'Incorrect password.',401)
      if(user.second){
        user.lastStep=verify(user.second,pin,user.lastStep)
        await write(auth)
      }
      return done({ok:true},user.key)
    }
    if(op==='recover'){
      check(typeof code==='string'&&auth.recovery&&eq(sign(auth.key,code),auth.recovery),'Invalid or used recovery key.',403)
      const fresh=await credentials()
      await write(fresh)
      return done({ok:true},fresh.key)
    }
    check(role,'Sign in again.',401)
    check(role==='owner','Owner access required.',403)
    check(await matches(current,auth),'Incorrect current password.',403)
    if(auth.second)auth.lastStep=verify(auth.second,pin,auth.lastStep)
    if(op==='password'){
      check(current!==password,'Choose a different password.')
      Object.assign(auth,await credentials())
      delete auth.recovery
      await write(auth)
      return done({ok:true},auth.key)
    }
    if(op==='key'){
      const key=rand()
      auth.recovery=sign(auth.key,key)
      await write(auth)
      return done({key})
    }
    if(op==='staff'){
      if(staff){
        check(current!==password,'Use a different password for staff.')
        auth.editor=await credentials()
      }else delete auth.editor
    }else if(op==='enrol'){
      check(!auth.second&&auth.recovery,'Create a recovery key first.')
      const secretKey=secret(),until=Date.now()+600000
      return done({secretKey,until,ticket:sign(auth.key,'enrol:'+secretKey+':'+until)})
    }else if(op==='enable'){
      check(!auth.second&&auth.recovery&&/^[A-Z2-7]{32}$/.test(secretKey)&&until>Date.now()&&eq(ticket,sign(auth.key,'enrol:'+secretKey+':'+until)),'Restart authenticator setup.')
      auth.lastStep=verify(secretKey,pin)
      auth.second=secretKey
    }else if(op==='disable'){
      delete auth.second;delete auth.lastStep
    }else check(false,'Unknown action.')
    await write(auth)
    return done({ok:true})
  }
}
