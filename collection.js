const money=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2})
function saleLabel(p){
  const pct=p.offer?Math.floor((1-p.offer/p.price)*100+1e-7):0
  const label=p.status==='sold'?'Sold out':p.offer?(pct?pct+'% off':'Offer'):p.newArrival?'New arrival':''
  return label?'<span class="tag">'+label+'</span>':''
}
function displayPrice(p){
  if(!p.price)return ''
  return p.offer?'<s>'+money(p.price)+'</s> <b>'+money(p.offer)+'</b>':money(p.price)
}
const distinct=arr=>[...new Set(arr.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
const sizesOf=p=>p.variants?.map(v=>v.size)||p.sizes.split(/[,/|\s]+/)
const coloursOf=p=>p.variants?.map(v=>v.color||p.color)||[p.color]
function initCollection(data){
  if(data.home.announcement){
    const banner=document.createElement('div')
    banner.className='promo';banner.textContent=data.home.announcement
    $('.utility').after(banner)
  }
  if(!field)return
  const options=values=>distinct(values).map(v=>'<option>'+esc(v)+'</option>').join('')
  $('.filterBar').insertAdjacentHTML('afterend',`<details id="refine"><summary>Filters <span></span></summary>
    <form id="choices"><label>Minimum ₹<input type="number" min="0" name="min" placeholder="Any"></label><label>Maximum ₹<input type="number" min="0" name="max" placeholder="Any"></label>
    <label>Size<select name="size"><option value="">All sizes</option>${options(items.flatMap(sizesOf))}</select></label>
    <label>Colour<select name="color"><option value="">All colours</option>${options(items.flatMap(coloursOf))}</select></label>
    <label>Availability<select name="available"><option value="">Any</option><option value="yes">In stock</option><option value="no">Sold out</option></select></label>
    <button type="reset" class="line">Reset filters</button></form></details>`)
  const form=$('#choices')
  for(const input of form.elements)if(input.name)input.value=params.get(input.name)||''
  if([...new FormData(form).values()].some(Boolean))$('#refine').open=true
  form.oninput=updateShop
  form.onsubmit=e=>{e.preventDefault();updateShop()}
  form.onreset=()=>setTimeout(updateShop,0)
  $('#noMatches').insertAdjacentHTML('afterend','<section id="recent" class="extra"></section><section id="lookbook" class="extra"></section>')
  const featured=items.filter(p=>p.featured)
  const looks=(featured.length?featured:items.filter(p=>p.url)).slice(0,12)
  if(looks.length)$('#lookbook').innerHTML=`<div><h2>Lookbook</h2><a href="${esc(shop.instagram)}" class="line" rel="noopener" target="_blank">Instagram ↗</a></div>
    <div class="looks">${looks.map(p=>`<button data-open="${p.id}" aria-label="Lookbook · ${esc(p.name)}"><img loading="lazy" src="${esc(p.src)}" alt=""><span>${esc(p.name)}</span></button>`).join('')}</div>`
  recent()
}
function refine(){
  const filters=Object.fromEntries(new FormData($('#choices')))
  const n=Object.values(filters).filter(Boolean).length
  $('#refine summary span').textContent=n?'('+n+')':''
  const {min,max,size,color,available}=filters
  return p=>{
    const cost=p.offer||p.price
    if((min||max)&&(!cost||min&&+cost<+min||max&&+cost>+max))return false
    if(p.variants?.length)return p.variants.some(v=>(!size||v.size===size)&&(!color||(v.color||p.color)===color)&&(!available||v.available===(available==='yes')))
    return (!size||sizesOf(p).includes(size))&&(!color||p.color===color)&&(!available||(p.status==='active')===(available==='yes'))
  }
}
function related(list){
  return list.map(p=>`<button class="mini" data-open="${p.id}"><img loading="lazy" src="${esc(p.src)}" alt=""><span>${esc(p.name)}</span><small>${displayPrice(p)}</small></button>`).join('')
}
function recent(p){
  if(preview)return
  const ids=[...read('recent')]
  if(p){
    ids.unshift(p.id)
    try{localStorage.setItem('popai-recent',JSON.stringify([...new Set(ids)].slice(0,6)))}catch{}
  }
  if($('#recent')){
    const list=[...new Set(ids)].slice(0,6).map(get)
    $('#recent').innerHTML=list.length?'<div><h2>Recently viewed</h2><button id="forget" class="line">Clear</button></div><div class="strip">'+related(list)+'</div>':''
    if($('#forget'))$('#forget').onclick=()=>{try{localStorage.removeItem('popai-recent')}catch{}$('#recent').innerHTML=''}
  }
}
function gallery(p){
  const list=[p.src,...(p.gallery||[])]
  return `<button class="zoom" aria-label="Zoom product photo" aria-pressed="false"><img src="${esc(p.src)}" class="detail" alt="${esc(p.name)}"><span>+</span></button>
    ${list.length>1?'<div class="thumbs">'+list.map((src,i)=>`<button aria-label="Show photo ${i+1}" data-photo="${esc(src)}" aria-pressed="${!i}"><img src="${esc(src)}" alt=""></button>`).join('')+'</div>':''}`
}
function initGallery(){
  const zoom=$('.zoom')
  const setZoom=value=>{zoom.setAttribute('aria-pressed',String(value));zoom.querySelector('span').textContent=value?'−':'+'}
  zoom.onclick=e=>{
    const bounds=zoom.getBoundingClientRect()
    $('.detail').style.transformOrigin=e.detail?((e.clientX-bounds.left)/bounds.width*100)+'% '+((e.clientY-bounds.top)/bounds.height*100)+'%':'center'
    setZoom(zoom.getAttribute('aria-pressed')!=='true')
  }
  zoom.onpointermove=e=>{
    if(e.pointerType!=='mouse'||zoom.getAttribute('aria-pressed')!=='true')return
    const b=zoom.getBoundingClientRect()
    $('.detail').style.transformOrigin=((e.clientX-b.left)/b.width*100)+'% '+((e.clientY-b.top)/b.height*100)+'%'
  }
  for(const btn of document.querySelectorAll('[data-photo]'))btn.onclick=()=>{
    setZoom(false);$('.detail').src=btn.dataset.photo
    for(const b of document.querySelectorAll('[data-photo]'))b.setAttribute('aria-pressed',String(b===btn))
  }
}
const variantLabel=(p,v)=>[v.color||p.color,v.size].filter(Boolean).join(' · ')
function savedChoice(p){
  try{
    const entry=JSON.parse(localStorage.getItem('popai-variant-'+p.id))
    return p.variants?.find(v=>v.available&&v.color===entry?.color&&v.size===entry?.size)
  }catch{return undefined}
}
function variants(p){
  if(!p.variants?.length)return p.sizes?'<p>Sizes · '+esc(p.sizes)+'</p>':''
  const picked=savedChoice(p)
  return '<label class="choice">Colour / size<select id="variant">'+p.variants.map((v,i)=>`<option value="${i}" ${v.available?'':'disabled'} ${v===picked?'selected':''}>${esc(variantLabel(p,v))}${v.available?'':' · Sold out'}</option>`).join('')+'</select></label>'
}
function selectedVariant(p){
  const chosen=p.variants?.[$('#variant')?.value]
  return chosen?.available?chosen:undefined
}
function linkDetails(p,v){
  return [p.name,p.sku,v?variantLabel(p,v):p.color,p.offer||p.price?money(p.offer||p.price):''].filter(Boolean).join(' · ')+'\n'+location.origin+'/shop/?item='+p.id
}
if('serviceWorker' in navigator&&!new URLSearchParams(location.search).has('preview')){
  navigator.serviceWorker.register('/sw.js').catch(()=>{})
}
