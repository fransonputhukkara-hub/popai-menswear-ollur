import {homeContent,photoKeys} from './home.js'
import {check,visible} from './validate.js'
import {seed} from './seed.js'

export const content='store/content-v1.json'
export async function readState(store,forWrite=false){
  const doc=await store.read(content,forWrite)
  if(!doc)return {body:{live:seed},tag:undefined}
  const body={...doc.body}
  for(const key of ['live','draft','previous'])if(body[key])body[key]=homeContent(body[key])
  return {body,tag:doc.tag}
}
export function images(data){
  return new Set([data.home.hero,data.home.banner,...photoKeys.map(key=>data.home[key]),data.contact.photo,...data.groups.map(g=>g.src),
    ...data.products.flatMap(p=>[p.src,...(p.gallery||[])])].filter(Boolean))
}
export async function media(store,doc){
  const paths=await store.list('media/')
  const live=images(visible(doc.live)),draft=images(doc.draft||doc.live)
  const all=new Set([...paths.filter(p=>/^media\/[a-f0-9-]{36}\.webp$/.test(p.path)).sort((a,b)=>Date.parse(b.time)-Date.parse(a.time)).map(p=>'/api/cms?image='+p.path.slice(6)),...live,...draft,...images(doc.live),...images(seed)])
  return [...all].map(src=>({src,live:live.has(src),draft:draft.has(src)}))
}
export async function snapshot(store,daily=false,date=new Date()){
  const day=Math.floor((date.getTime()+19800000)/86400000)
  const name=daily?'day-'+day%30:'manual'
  const path='snapshots/'+name+'.json'
  const [{body},old]=await Promise.all([readState(store),store.read(path)])
  if(daily&&old?.body.day===day)return {ok:true,duplicate:true}
  const copy={day,at:date.toISOString(),live:body.live,draft:body.draft||null}
  await store.write(path,copy,old?.tag)
  return {ok:true,at:copy.at}
}
export async function backups(store){
  return (await store.list('snapshots/')).map(x=>({name:x.path.slice(10,-5),at:x.time})).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))
}
export async function recover(store,name,part){
  check(/^(manual|day-\d{1,2})$/.test(name)&&['draft','live'].includes(part),'Choose a backup.')
  const saved=await store.read('snapshots/'+name+'.json')
  check(saved?.body[part],'This backup has no saved '+part+' version.')
  return saved.body[part]
}
