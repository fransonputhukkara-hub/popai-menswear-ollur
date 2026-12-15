const money=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2})
function saleLabel(p){
  const pct=p.offer?Math.floor((1-p.offer/p.price)*100+1e-7):0
  const label=p.status==='sold'?'Sold out':p.offer?(pct?pct+'% off':'Offer'):p.newArrival?'New arrival':''
  return label?'<span class="tag'+(p.offer&&p.status!=='sold'?' offer':'')+'">'+label+'</span>':''
}
function displayPrice(p){
  if(!p.price)return ''
  return p.offer?'<s>'+money(p.price)+'</s> <b>'+money(p.offer)+'</b>':money(p.price)
}
const distinct=arr=>[...new Set(arr.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
const sizesOf=p=>orderTools.choices(p).map(v=>v.size)
const coloursOf=p=>orderTools.choices(p).map(v=>v.color)
function initCollection(data){
  if(data.home.announcement){
    const banner=document.createElement('div')
    banner.className='promo';banner.textContent=data.home.announcement
    $('.utility').after(banner)
  }
  if(!field)return
  setupFilters()
  $('#noMatches').insertAdjacentHTML('afterend','<section id="recent" class="extra"></section><section id="lookbook" class="extra"></section>')
  const featured=items.filter(p=>p.featured)
  const looks=(featured.length?featured:items.filter(p=>p.url)).slice(0,12)
  if(looks.length)$('#lookbook').innerHTML=`<div><h2>Lookbook</h2><a href="${esc(shop.instagram)}" class="line" rel="noopener" target="_blank">Instagram ↗</a></div>
    <div class="looks">${looks.map(p=>`<a href="${productHref(p)}" aria-label="Lookbook · ${esc(p.name)}"><img loading="lazy" src="${esc(p.src)}" alt=""><span>${esc(p.name)}</span></a>`).join('')}</div>`
  recent()
}
function related(list){
  return list.map(p=>`<a class="mini" href="${productHref(p)}"><span class="miniCrop"><img loading="lazy" src="${esc(p.src)}" alt=""></span><span>${esc(p.name)}</span><small>${displayPrice(p)}</small></a>`).join('')
}
function recent(p){
  if(preview)return
  const ids=[...read('recent')]
  if(p){
    ids.unshift(p.id)
    try{localStorage.setItem('popai-recent',JSON.stringify([...new Set(ids)].slice(0,6)))}catch{}
  }
  if($('#recent')){
    const list=[...new Set(ids)].filter(id=>id!==p?.id).slice(0,6).map(get)
    $('#recent').innerHTML=list.length?'<div><h2>Recently viewed</h2><button id="forget" class="line">Clear</button></div><div class="strip">'+related(list)+'</div>':''
    if($('#forget'))$('#forget').onclick=()=>{try{localStorage.removeItem('popai-recent')}catch{}$('#recent').innerHTML=''}
  }
}
function gallery(p){
  const list=[p.src,...(p.gallery||[])]
  return `<button class="zoom" aria-label="Zoom product photo" aria-pressed="false"><img src="${esc(p.src)}" class="detail" alt="${esc(p.name)}"><span>+</span></button>
    ${list.length>1?'<div class="thumbs">'+list.map((src,i)=>`<button aria-label="Show photo ${i+1}" data-photo="${esc(src)}" aria-pressed="${!i}"><span class="thumbCrop"><img src="${esc(src)}" alt=""></span></button>`).join('')+'</div>':''}`
}
function initGallery(){
  const zoom=$('.zoom')
  const setZoom=value=>{if(!value)$('.detail').style.removeProperty('transform-origin');zoom.setAttribute('aria-pressed',String(value));zoom.querySelector('span').textContent=value?'−':'+'}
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
if('serviceWorker' in navigator&&!new URLSearchParams(location.search).has('preview')){
  navigator.serviceWorker.register('/sw.js').catch(()=>{})
}

function setupFilters(){
  const choices=(name,label,values)=>`<fieldset><legend>${label}</legend><div class="checkList">${distinct(values).map(value=>`<label><input name="${name}" type="checkbox" value="${esc(value)}"><span>${esc(value)}</span></label>`).join('')||'<small>Ask the store for sizes.</small>'}</div></fieldset>`
  $('.filterBar').insertAdjacentHTML('afterend',`<form id="choices">
    <div class="filterTools">
    <button id="toggleFilters" type="button" aria-expanded="false" aria-controls="options"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h5m4 0h9M3 17h10m4 0h4"/><circle cx="10" cy="7" r="2"/><circle cx="15" cy="17" r="2"/></svg> Filters <span></span></button>
    <label>Sort by<select name="sort" id="sort"><option value="">Featured</option><option value="new">New arrivals first</option><option value="low">Price, low to high</option><option value="high">Price, high to low</option><option value="discount">Biggest discount</option><option value="name">Name, A to Z</option></select></label>
    </div>
    <div id="options" hidden>
      <div class="criteria">
        <fieldset><legend>Price range</legend><div class="range"><label>Min ₹<input type="number" step="any" min="0" name="min" placeholder="Any"></label><label>Max ₹<input type="number" step="any" min="0" name="max" placeholder="Any"></label></div><small id="rangeError" role="status"></small>
          <label>Availability<select name="available"><option value="">Any</option><option value="yes">In stock</option><option value="no">Sold out</option></select></label>
        </fieldset>
        ${choices('size','Size',items.flatMap(sizesOf))}
        ${choices('color','Colour',items.flatMap(coloursOf))}
        <fieldset><legend>Collection</legend><div class="checkList"><label><input type="checkbox" name="offer" value="1"><span>On offer</span></label><label><input type="checkbox" name="new" value="1"><span>New arrivals</span></label></div></fieldset>
      </div>
      <div class="filterBottom"><button type="reset" class="line">Reset all</button><button class="solid" id="apply">Show results</button></div>
    </div>
    <div id="applied"></div>
  </form>`)
  const form=$('#choices')
  for(const i of form.elements){
    if(!i.name)continue
    if(i.type==='checkbox')i.checked=params.getAll(i.name).includes(i.value)
    else i.value=params.get(i.name)||''
  }
  const expand=value=>{
    $('#options').hidden=!value
    $('#toggleFilters').setAttribute('aria-expanded',String(value))
  }
  $('#toggleFilters').onclick=()=>expand($('#options').hidden)
  form.oninput=updateShop
  form.onsubmit=e=>{
    e.preventDefault()
    if($('#rangeError').textContent)return
    expand(false);$('#toggleFilters').focus({preventScroll:true})
    form.scrollIntoView({block:'start'})
  }
  form.onreset=()=>{filter='all';field.value='';setTimeout(updateShop,0)}
}
function sortCollection(list){
  const sort=$('#sort').value
  const discount=p=>p.offer?1-p.offer/p.price:0
  if(sort==='low'||sort==='high')list.sort((a,b)=>{
    if(!a.price||!b.price)return Number(!!b.price)-Number(!!a.price)
    return ((a.offer||a.price)-(b.offer||b.price))*(sort==='low'?1:-1)
  })
  if(sort==='new')list.sort((a,b)=>Number(!!b.newArrival)-Number(!!a.newArrival))
  if(sort==='discount')list.sort((a,b)=>discount(b)-discount(a))
  if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name,'en-IN',{numeric:true}))
  $('#apply').textContent='Show '+list.length+(list.length===1?' style':' styles')
}
function refine(){
  const form=$('#choices'),data=new FormData(form)
  const applied=$('#applied')
  applied.replaceChildren()
  function chip(label,clear){
    const b=document.createElement('button')
    b.type='button';b.textContent=label+' ×';b.setAttribute('aria-label','Remove filter '+label)
    b.onclick=()=>{clear();updateShop()};applied.append(b)
  }
  if(filter!=='all')chip(groups.find(g=>g.id===filter)?.name,()=>filter='all')
  for(const [key,val] of data){
    if(!val||key==='sort')continue
    const input=[...form.elements].find(i=>i.name===key&&i.value===val)
    const title={min:'From ₹'+val,max:'To ₹'+val,available:val==='yes'?'In stock':'Sold out',offer:'On offer',new:'New arrivals',size:'Size '+val}[key]||val
    chip(title,()=>{if(input.type==='checkbox')input.checked=false;else input.value=''})
  }
  const n=applied.childElementCount
  $('#toggleFilters span').textContent=n?'('+n+')':''
  if(n||field.value){
    const reset=document.createElement('button')
    reset.type='reset';reset.className='line';reset.textContent='Clear all';applied.append(reset)
  }
  $('#rangeError').textContent=orderTools.rangeError(data)
  return p=>orderTools.matchesFilters(p,data)
}
