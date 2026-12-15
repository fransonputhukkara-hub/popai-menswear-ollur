let items=[],shop,groups=[]
const preview=new URLSearchParams(location.search).get("preview")==="1"
const esc=value=>String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")
const details=p=>[esc(distinct(coloursOf(p)).join(' / ')),displayPrice(p),p.status==='sold'?'Sold out':''].filter(Boolean).join(' · ')
const $=s=>document.querySelector(s)
const icon=id=>'<svg class="icon" aria-hidden="true"><use href="#'+id+'"/></svg>'
const get=id=>items.find(p=>p.id===id)
const panel=$('dialog'), inside=$('#inside')
const read=key=>{try{return new Set(JSON.parse(localStorage.getItem('popai-'+key)||'[]').filter(get))}catch{return new Set()}}
const page=document.body.dataset.page
let wishlist=new Set(),bag=[]
const params=new URLSearchParams(location.search)
let filter=params.get('style')||'all'
const field=$('#query')

function refresh(){
  const count=bag.reduce((n,r)=>n+r.qty,0)
  $('#count').textContent='('+count+')'
  $('[data-link="Bag"]').setAttribute('aria-label','Shopping bag ('+count+')')
  $('[data-link="Wishlist"]').classList.toggle('saved',wishlist.size>0)
  document.querySelectorAll('[data-save]').forEach(btn=>{
    const id=btn.dataset.save,yes=wishlist.has(id)
    btn.setAttribute('aria-pressed',yes)
    btn.setAttribute('aria-label',(yes?'Remove from wishlist, ':'Save to wishlist, ')+get(id).name)
    if(btn.querySelector('span'))btn.querySelector('span').textContent=yes?'Saved to wishlist':'Save to wishlist'
  })

}

function persist(){
  try{
    localStorage.setItem('popai-wishlist',JSON.stringify([...wishlist]))
  }catch{
    alert('Allow site storage in your browser to keep your wishlist and bag across pages.')
    return false
  }
  return true
}

function card(p){
  return `<article>
    <a class="item" href="${productHref(p)}"><span>${saleLabel(p)}<img loading="lazy" src="${p.src}" alt=""></span><span class="itemName">${esc(p.name)}</span><span class="meta">${details(p)}</span></a>
    <button class="save" data-save="${p.id}">${icon('heart')}</button>
    ${page==='wishlist'?'<a class="outline" href="'+productHref(p)+'">View style</a>':''}
  </article>`
}

function catalogue(){
  const words=field.value.toLowerCase().match(/[a-z0-9]+/g)||[]
  const passes=refine()
  const list=items.filter(p=>{
    const text=[p.name,p.group,p.color,p.desc,p.sku,p.id,...coloursOf(p),...sizesOf(p)].join(' ').toLowerCase()
    return passes(p)&&(filter==='all'||p.groupId===filter)&&words.every(w=>text.includes(w.length>3?w.replace(/s$/,''):w))
  })
  sortCollection(list)
  $('#products').innerHTML=list.map(card).join('')
  try{sessionStorage.setItem('popai-shop-return',location.pathname+location.search)}catch{}
  $('#total').textContent=list.length+(list.length===1?' style':' styles')
  $('#noMatches').hidden=list.length>0
  document.querySelectorAll('[data-filter]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.filter===filter))
  refresh()
}
function updateShop(){
  if(!$('#choices'))return
  const url=new URL(location.href)
  url.search=''
  if(preview)url.searchParams.set('preview','1')
  if(filter!=='all')url.searchParams.set('style',filter)
  if(field.value.trim())url.searchParams.set('q',field.value.trim())
  for(const [key,value] of new FormData($('#choices')))if(value)url.searchParams.append(key,value)
  history.replaceState(null,'',url)
  catalogue()
}
function selections(){
  const isBag=page==='bag',list=isBag?bag:[...wishlist].map(get)
  const holder=$('#selections')
  if(!list.length){
    holder.innerHTML=`<section class="empty"><div>${icon(isBag?'bag':'heart')}<h2>Your ${isBag?'bag':'wishlist'} is empty</h2>
      <p>${isBag?'Add styles to ask the store about prices and sizes in one WhatsApp message.':'Tap the heart on any style to save it for later.'}</p>
      <a href="/shop/" class="solid">Shop now</a></div></section>`
  }else if(isBag)bagView()
  else holder.innerHTML='<div class="grid">'+list.map(card).join('')+'</div>'
  refresh()
}

function show(){
  $('#panelName').textContent='Menu'
  inside.innerHTML=$('.footNav').innerHTML+'<a href="https://wa.me/'+shop.whatsapp+'" target="_blank" rel="noopener">WhatsApp</a>'
  inside.querySelectorAll('a').forEach(a=>a.className='menuRow')
  previewLinks()
  panel.showModal()
  panel.scrollTop=0
}
panel.addEventListener('click',e=>{if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left)panel.close()})
document.addEventListener('click',e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  const d=btn.dataset
  if('close' in d)panel.close()
  else if(d.filter){filter=d.filter;updateShop()}
  else if(d.panel==='Menu'&&shop)show()
  else if(d.save){
    if(wishlist.has(d.save))wishlist.delete(d.save);else wishlist.add(d.save)
    persist()
    $('#status').textContent=get(d.save).name+(wishlist.has(d.save)?' saved':' removed')
    if(page==='wishlist')selections()
    else refresh()
  }
})
function render(){
  if(page==='shop')catalogue()
  else if(page==='bag'||page==='wishlist')selections()
  else if(page==='product'&&!$('#main').dataset.ready){productView(get($('#main').dataset.id));$('#main').dataset.ready='1'}
  else refresh()
}
if(field){
  field.value=params.get('q')||''
  field.addEventListener('input',updateShop)
  if(params.has('search'))field.focus({preventScroll:true})
}
function sync(){
  wishlist=read('wishlist')
  bag=loadBag()
  render()
  previewLinks()
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('storage',e=>{if(shop&&[null,bagKey(),'popai-wishlist'].includes(e.key))sync()})
// A verified owner publication invalidates other open tabs on this device.
// Never reset an order, size choice or search that is in progress.
window.addEventListener('storage',event=>{
  if(event.key!=='popai-published'||!event.newValue||preview)return
  if(page==='bag'||page==='product'||panel.open||field?.value||$('#options:not([hidden])')){
    if($('#newPublication'))return
    const banner=document.createElement('div')
    banner.className='promo'
    banner.id='newPublication'
    banner.setAttribute('role','status')
    banner.innerHTML='The collection has changed. <button class="line">Refresh to view</button>'
    banner.querySelector('button').onclick=()=>location.reload()
    $('.utility').after(banner)
  }else location.reload()
})
function previewLinks(){
  if(!preview)return
  for(const a of document.querySelectorAll('a[href^="/"]')){
    const url=new URL(a.href)
    if(url.pathname.startsWith('/admin'))continue
    url.searchParams.set('preview','1')
    a.href=url.href
  }
}
function textAt(selector,text){
  const el=$(selector)
  if(el)el.textContent=text
}
function populate(data){
  shop=data.contact
  groups=data.groups
  items=data.products.map(p=>({...p,groupId:groups.find(g=>g.name===p.group)?.id}))
  if(!groups.some(g=>g.id===filter))filter='all'
  $('.utility>a').lastChild.textContent=shop.location
  for(const [domain,link] of [['instagram.com',shop.instagram],['facebook.com',shop.facebook],['wa.me','https://wa.me/'+shop.whatsapp]]){
    for(const a of document.querySelectorAll('a[href*="'+domain+'"]'))a.href=link
  }
  if(page==='home'){
    const h=data.home
    textAt('.caption.left',h.tagline)
    if(h.season!=='New\ncollection')textAt('.caption.right',h.season+'\n'+h.year)
    else $('.caption.right').lastChild.textContent=h.year
    $('.model img').src=h.hero
    $('.model img').alt='Popai menswear campaign'
    textAt('.heroActions .solid',h.action)
    textAt('.story .kicker',h.label)
    textAt('.story h2',h.title)
    textAt('.story p:not(.kicker)',h.copy)
    textAt('.story .solid',h.cta)
    $('.story').style.backgroundImage='url("'+h.banner+'")'
    const region=$('.categories')
    region.innerHTML=groups.map((g,i)=>{
      const img=g.src?'background-image:url('+g.src+');background-position:center;background-size:cover':'background-position:'+(i%3*50)+'% 0'
      return '<a href="/shop/?style='+g.id+'"><span class="photo" style="'+img+'"></span><span class="categoryText"><strong>'+esc(g.name)+'</strong><span>'+esc(g.summary)+'</span><span class="line">Shop '+esc(g.name)+'</span></span></a>'
    }).join('')
    region.style.setProperty('--n',Math.min(groups.length,3))
    populateHome(h,shop,groups)
  }
  if(page==='visit'){
    textAt('.storeInfo .kicker',shop.location)
    textAt('.storeInfo h1',shop.title)
    textAt('address',shop.address+(shop.hours?'\n\n'+shop.hours:''))
    $('.direct .solid').href=shop.directions
    $('.direct .line').href=shop.listing
    const tel=$('a[href^="tel:"]'),mail=$('a[href^="mailto:"]')
    tel.href='tel:'+shop.phone.replace(/[^+\d]/g,'')
    tel.textContent=shop.phone
    mail.href='mailto:'+shop.email
    mail.textContent=shop.email
    $('.editorial').style.backgroundImage='url("'+shop.photo+'")'
  }
  if(field){
    $('#filters').innerHTML='<button data-filter="all">All</button>'+groups.map(g=>'<button data-filter="'+g.id+'">'+esc(g.name)+'</button>').join('')
  }
  initCollection(data)
  if(preview){
    const bar=document.createElement('div')
    bar.className='previewBar'
    bar.innerHTML='Draft preview · <a href="/admin/">Return to editor</a>'
    document.body.prepend(bar)
  }
  sync()
  initPhotoMotion(data.home.motion!=='off')
}
async function loadStore(){
  try{
    orderTools=await import('/orders.js')
    if(page==='shop'&&/^[a-z0-9-]{1,50}$/.test(params.get('item')||'')){
      location.replace(orderTools.pathFor(params.get('item'))+(preview?'?preview=1':''))
      return
    }
    const embedded=$('#catalogueData')
    if(embedded&&!preview){populate(JSON.parse(embedded.textContent));return}
    const response=await fetch('/api/cms?op='+(preview?'preview':'live'),{cache:'no-store'})
    if(!response.ok)throw Error()
    populate(await response.json())
  }catch{
    const error=document.createElement('p')
    error.className='previewBar'
    error.innerHTML=preview?'Preview unavailable. <a href="/admin/">Sign in to the editor</a>':'Unable to load the latest collection. <button type="button">Try again</button>'
    error.querySelector('button')?.addEventListener('click',()=>location.reload())
    $('#main').prepend(error)
  }
}
loadStore()
