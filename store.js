let items=[],shop,groups=[]
const preview=new URLSearchParams(location.search).get("preview")==="1"
const esc=value=>String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")
const details=p=>[esc(p.color),displayPrice(p),p.status==='sold'?'Sold out':''].filter(Boolean).join(' · ')
const $=s=>document.querySelector(s)
const icon=id=>'<svg class="icon" aria-hidden="true"><use href="#'+id+'"/></svg>'
const get=id=>items.find(p=>p.id===id)
const panel=$('dialog'), inside=$('#inside')
const read=key=>{try{return new Set(JSON.parse(localStorage.getItem('popai-'+key)||'[]').filter(get))}catch{return new Set()}}
const page=document.body.dataset.page
let wishlist=new Set(),bag=new Set()
const params=new URLSearchParams(location.search)
let filter=params.get('style')||'all'
const field=$('#query')

function refresh(){
  $('#count').textContent='('+bag.size+')'
  $('[data-link="Bag"]').setAttribute('aria-label','Shopping bag ('+bag.size+')')
  $('[data-link="Wishlist"]').classList.toggle('saved',wishlist.size>0)
  document.querySelectorAll('[data-save]').forEach(btn=>{
    const id=btn.dataset.save,yes=wishlist.has(id)
    btn.setAttribute('aria-pressed',yes)
    btn.setAttribute('aria-label',(yes?'Remove from wishlist, ':'Save to wishlist, ')+get(id).name)
    if(btn.querySelector('span'))btn.querySelector('span').textContent=yes?'Saved to wishlist':'Save to wishlist'
  })
  document.querySelectorAll('[data-add]').forEach(btn=>{
    btn.querySelector('span').textContent=bag.has(btn.dataset.add)?'View bag':'Add to bag'
  })
}

function persist(){
  try{
    localStorage.setItem('popai-wishlist',JSON.stringify([...wishlist]))
    localStorage.setItem('popai-bag',JSON.stringify([...bag]))
  }catch{
    alert('Allow site storage in your browser to keep your wishlist and bag across pages.')
    return false
  }
  return true
}

function addButton(p,css='solid'){
  if(p.status==='sold')return '<span class="meta">Sold out</span>'
  return `<button class="${css}" data-add="${p.id}">${icon('bag')}<span>Add to bag</span></button>`
}

function card(p){
  return `<article>
    <button class="item" data-open="${p.id}"><span>${saleLabel(p)}<img loading="lazy" src="${p.src}" alt=""></span><span class="itemName">${esc(p.name)}</span><span class="meta">${details(p)}</span></button>
    <button class="save" data-save="${p.id}">${icon('heart')}</button>
    ${page==='wishlist'?addButton(p,'outline'):''}
  </article>`
}

function catalogue(){
  const words=field.value.toLowerCase().match(/[a-z0-9]+/g)||[]
  const passes=refine()
  const list=items.filter(p=>{
    const text=[p.name,p.group,p.color,p.desc,p.sku,...coloursOf(p)].join(' ').toLowerCase()
    return passes(p)&&(filter==='all'||p.groupId===filter)&&words.every(w=>text.includes(w.length>3?w.replace(/s$/,''):w))
  })
  $('#products').innerHTML=list.map(card).join('')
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
  for(const [key,value] of new FormData($('#choices')))if(value)url.searchParams.set(key,value)
  history.replaceState(null,'',url)
  catalogue()
}
function whatsapp(products,chosen){
  const text='Hello Popai Ollur, please confirm availability and pricing for\n\n'+products.map(p=>linkDetails(p,chosen||savedChoice(p))).join('\n\n')
  return 'https://wa.me/'+shop.whatsapp+'?text='+encodeURIComponent(text)
}
function bagRow(p){
  return `<div class="entry"><button data-open="${p.id}" aria-label="View ${esc(p.name)}"><img src="${p.src}" alt=""></button>
    <div><button class="name" data-open="${p.id}">${esc(p.name)}</button><span class="meta">${esc(p.group)} · ${details(p)}</span>${savedChoice(p)?'<span class="meta">'+esc(variantLabel(p,savedChoice(p)))+'</span>':''}
    <button class="line"  aria-label="Remove ${esc(p.name)} from bag" data-remove="${p.id}">Remove</button></div></div>`
}
function selections(){
  const isBag=page==='bag',list=[...(isBag?bag:wishlist)].map(get)
  const holder=$('#selections')
  if(!list.length){
    holder.innerHTML=`<section class="empty"><div>${icon(isBag?'bag':'heart')}<h2>Your ${isBag?'bag':'wishlist'} is empty</h2>
      <p>${isBag?'Add styles to ask the store about prices and sizes in one WhatsApp message.':'Tap the heart on any style to save it for later.'}</p>
      <a href="/shop/" class="solid">Shop now</a></div></section>`
  }else if(isBag){
    holder.innerHTML=`<div class="bagLayout"><div>${list.map(bagRow).join('')}</div>
    <aside><h2>Ask Popai</h2><p>${list.length} ${list.length===1?'style':'styles'} selected</p>
    <p>Check prices, sizes and availability with our Ollur store. Review the message in WhatsApp before you send it.</p>
    <a class="solid" target="_blank" rel="noopener" href="${whatsapp(list)}">Enquire on WhatsApp</a><a href="/visit/" class="line">Visit store</a></aside></div>`
  }else holder.innerHTML='<div class="grid">'+list.map(card).join('')+'</div>'
  refresh()
}

function show(p){
  $('#panelName').textContent=p?'Style details':'Menu'
  if(!p){
    inside.innerHTML=$('.footNav').innerHTML+'<a href="https://wa.me/'+shop.whatsapp+'" target="_blank" rel="noopener">WhatsApp</a>'
    inside.querySelectorAll('a').forEach(a=>a.className='menuRow')
  }else{
    inside.innerHTML=`${gallery(p)}
      <h3>${esc(p.name)}</h3><span class="meta">${esc(p.group)} · ${details(p)}</span><p>${esc(p.desc)}</p>${p.sku?'<small>SKU · '+esc(p.sku)+'</small>':''}${variants(p)}
      ${addButton(p)}
      <a class="outline" id="enquire" target="_blank" rel="noopener" href="${whatsapp([p])}">Check price &amp; sizes on WhatsApp</a>
      <button class="outline" data-save="${p.id}">${icon('heart')}<span></span></button>
      ${p.url?'<a class="line" href="'+esc(p.url)+'" target="_blank" rel="noopener">View Instagram post</a>':''}`
    const suggestions=items.filter(q=>q.groupId===p.groupId&&p.id!==q.id).slice(0,4)
    if(suggestions.length)inside.insertAdjacentHTML('beforeend','<h3>Related styles</h3><div class="strip">'+related(suggestions)+'</div>')
    initGallery()
    if($('#variant')){
      const select=$('#variant')
      select.onchange=()=>$('#enquire').href=whatsapp([p],selectedVariant(p))
      select.onchange()
    }
    recent(p)
  }
  refresh()
  previewLinks()
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
}
panel.addEventListener('click',e=>{if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left)panel.close()})
document.addEventListener('click',e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  const d=btn.dataset
  if('close' in d)panel.close()
  else if(d.filter){filter=d.filter;updateShop()}
  else if(d.panel==='Menu')show()
  else if(d.open)show(get(d.open))
  else if(d.save){
    if(wishlist.has(d.save))wishlist.delete(d.save);else wishlist.add(d.save)
    persist()
    $('#status').textContent=get(d.save).name+(wishlist.has(d.save)?' saved':' removed')
    if(page==='wishlist')selections()
    else refresh()
  }else if(d.add){
    const item=get(d.add)
    if(item.variants?.length){
      if(!panel.open){show(item);return}
      const selected=selectedVariant(item)
      if(!selected)return
      try{localStorage.setItem('popai-variant-'+d.add,JSON.stringify(selected))}catch{}
    }
    if(page==='bag'){panel.close();if(!bag.has(d.add)){bag.add(d.add);persist()}selections();return}
    bag.add(d.add)
    if(persist()){
      if(panel.open)panel.close()
      location.assign('/bag/'+(preview?'?preview=1':''))
    }
  }else if(d.remove){
    bag.delete(d.remove);persist();selections()
    $('#status').textContent=get(d.remove).name+' removed from bag'
  }
})
function render(){
  if(page==='shop')catalogue()
  else if(page==='bag'||page==='wishlist')selections()
  else refresh()
}
if(field){
  field.value=params.get('q')||''
  field.addEventListener('input',updateShop)
  if(params.has('search'))field.focus({preventScroll:true})
}
function sync(){
  wishlist=read('wishlist')
  bag=read('bag')
  bag=new Set([...bag].filter(id=>get(id).status!=='sold'))
  render()
  previewLinks()
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('storage',sync)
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
  if(page==='shop'&&get(params.get('item')))show(get(params.get('item')))
}
async function loadStore(){
  try{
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
