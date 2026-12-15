import {readState} from './archive.js'
import {review} from '../orders.js'

export function orderHandler(store){
  return async req=>{
    const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
    if(req.method!=='POST')return reply({error:'POST required.'},405)
    if(!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Use JSON.'},415)
    if(Number(req.headers.get('content-length'))>50000)return reply({error:'Bag too large.'},413)
    try{
      const raw=await req.text()
      if(raw.length>50000)return reply({error:'Bag too large.'},413)
      const lines=JSON.parse(raw)?.lines
      if(!Array.isArray(lines))return reply({error:'Check your selections.'},400)
      const {body}=await readState(store)
      const result=review(body.live,lines,new URL(req.url).origin)
      return reply(result,result.error?409:200)
    }catch(err){
      if(err instanceof SyntaxError)return reply({error:'Check your selections.'},400)
      return reply({error:'Could not check availability. Please try again.'},503)
    }
  }
}
