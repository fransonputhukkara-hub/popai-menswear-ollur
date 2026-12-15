import {homeContent,photoKeys} from './home.js'
import {extend,customerView} from './catalogue.js'
export function check(ok,message,code=400){
  if(!ok)throw Object.assign(new Error(message),{http:code})
}
function fields(source,limits,optional=[]){
  check(source && typeof source==='object','Missing content')
  const out={}
  for(const [key,max] of Object.entries(limits)){
    const value=source[key]
    check(typeof value==='string' && value.length<=max && (optional.includes(key)||value.trim()),'Check '+key+' (up to '+max+' characters).')
    out[key]=value.trim()
  }
  return out
}
function image(path){
  check(/^\/assets\/[a-z0-9-]+\.(?:jpg|webp|png)$/.test(path)||/^\/api\/cms\?image=[0-9a-f-]{36}\.webp$/.test(path),'Choose a valid photo.')
}
function link(s,domains){
  let u
  try{u=new URL(s)}catch{check(false,'Use a full HTTPS address for '+domains[0])}
  check(u.protocol==='https:'&&!u.username&&!u.password&&domains.some(d=>u.hostname===d||u.hostname.endsWith('.'+d)),'Check the link for '+domains[0]+'.')
}
function unique(list,key){
  const content=list.map(i=>i[key].toLowerCase())
  check(new Set(content).size===list.length,'Duplicate '+key+'. Choose a unique value.')
}
function id(s){check(/^[a-z0-9-]{1,50}$/.test(s)&&s!=='all','Invalid identifier.')}
export function validate(data){
  check(data && Array.isArray(data.products)&&data.products.length<=500,'Use up to 500 products.')
  check(Array.isArray(data.groups)&&data.groups.length>=1&&data.groups.length<=24,'Use 1 to 24 categories.')
  const groups=data.groups.map(g=>{
    const o=fields(g,{id:50,name:26,summary:70,src:150},['summary','src'])
    id(o.id)
    if(o.src)image(o.src)
    return o
  })
  unique(groups,'id');unique(groups,'name')
  const products=data.products.map(p=>{
    const o=fields(p,{id:50,name:85,group:26,color:60,desc:600,src:150,url:600,sizes:90,price:10,status:12},['url','sizes','price','desc','color'])
    id(o.id);image(o.src)
    if(o.url)link(o.url,['instagram.com'])
    check(['active','sold','hidden'].includes(o.status),'Invalid availability.')
    check(!o.price||/^\d{1,7}(\.\d{1,2})?$/.test(o.price)&&Number(o.price)>0,'Enter a positive price or leave it blank.')
    check(groups.some(g=>g.name===o.group),'Choose a category for '+o.name)
    return extend(p,o,image)
  })
  unique(products,'id');unique(products.filter(p=>p.sku),'sku')
  const home=fields(data.home,{tagline:38,season:32,year:8,hero:150,action:22,label:36,title:32,copy:110,banner:150,cta:28})
  if(data.home.announcement)home.announcement=fields(data.home,{announcement:135}).announcement
  image(home.hero);image(home.banner)
  const additional=homeContent(data).home
  const bounds={notesTitle:38,weekendPhoto:150,weekendLabel:35,weekendTitle:32,facebookPhoto:150,facebookLabel:35,facebookTitle:32,visitTitle:40,motion:3}
  for(const i of [1,2,3]){
    const k='note'+i
    Object.assign(bounds,{[k+'Title']:45,[k+'Photo']:150,[k+'Body']:220,[k+'Group']:50})
    id(additional[k+'Group'])
  }
  // Keep any previously saved sizing copy when editing an older catalogue.
  for(const [key,limit] of Object.entries({fitTitle:38,fitIntro:220,fit1:250,fit2:250,fit3:250})){
    if(key in additional)bounds[key]=limit
  }
  Object.assign(home,fields(additional,bounds,['weekendTitle','facebookTitle']))
  for(const k of photoKeys)image(home[k])
  check(['on','off'].includes(home.motion),'Choose a hero motion setting.')
  const contact=fields(data.contact,{location:42,title:45,address:350,phone:25,whatsapp:20,email:110,directions:1200,listing:700,instagram:500,facebook:500,photo:150,hours:125},['hours'])
  image(contact.photo)
  check(/^[+\d ()-]+$/.test(contact.phone)&&/^\d{8,15}$/.test(contact.phone.replace(/\D/g,'')),'Enter a valid phone number.')
  contact.whatsapp=contact.whatsapp.replace(/[ +()-]/g,'')
  check(/^[1-9]\d{7,14}$/.test(contact.whatsapp),'Include the country code for WhatsApp.')
  check(/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(contact.email),'Enter a valid email.')
  link(contact.instagram,['instagram.com']);link(contact.facebook,['facebook.com'])
  for(const k of ['listing','directions'])link(contact[k],['google.com','google.co.in','share.google','maps.app.goo.gl','goo.gl'])
  const result={home,contact,groups,products}
  check(Buffer.byteLength(JSON.stringify(result))<=1000000,'Catalogue too large. Reduce variants or descriptions.')
  return result
}
export function visible(content){
  return {...content,products:content.products.filter(p=>p.status!=='hidden').map(customerView)}
}
