import {storage} from '../lib/blob.js'
import {snapshot} from '../lib/archive.js'
export default {async fetch(req){
  if(req.method!=='GET'||!process.env.CRON_SECRET||req.headers.get('authorization')!=='Bearer '+process.env.CRON_SECRET)return new Response('Unauthorized',{status:401})
  return Response.json(await snapshot(storage,true),{headers:{'Cache-Control':'private, no-store'}})
}}
