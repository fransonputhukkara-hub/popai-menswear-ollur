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
function announcementBanner(message,products){
  const winter=/\b(?:christmas|x[ -]?mas)\b|🎄|ക്രിസ്മസ്|ക്രിസ്തുമസ്/iu.test(message)
  const sale=/\b(?:sales?|offers?|discounts?|deals?|clearance)\b|%\s*off|സെയിൽ|ഓഫർ/iu.test(message)
  const banner=document.createElement(sale?'a':'div')
  banner.className='promo announcement'+(winter?' festive':'')
  if(sale){
    const offers=products.some(p=>p.status==='active'&&Number(p.offer)>0&&Number(p.offer)<Number(p.price))
    banner.href=offers?'/shop/?offer=1':'/shop/'
  }
  const ornaments=winter?`<svg class="trimmings" viewBox="0 0 112 50" fill="none" stroke="currentColor" stroke-width="1.35">
    <g class="bauble"><path d="M17 0v12m-3 5v-4h6v4"/><circle cx="17" cy="28" r="11.5"/>
      <path d="M6 25q11 4 22 0M6 30q11 4 22 0M15 18q-11 10 0 21M19 18q11 10 0 21"/></g>
    <g class="bauble"><path d="M56 0v7m0-1 2.8 6 6.7.8-4.9 4.5 1.3 6.7-5.9-3.4-5.9 3.4 1.3-6.7-4.9-4.5 6.7-.8Z" fill="currentColor" stroke-linejoin="round"/></g>
    <g class="bauble"><path d="M93 0v19m-2.5 4v-4h5v4"/><circle cx="93" cy="31.5" r="8.5"/>
      <path d="m85 30 4 3 4-3 4 3 4-3m-15 5q7 2 14 0"/></g>
  </svg>`:''
  const wing=`<span class="ribbonWing" aria-hidden="true">${ornaments}<i></i><i></i><i></i><i></i></span>`
  const gift=`<svg class="ribbonGift" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">
    <path d="M2 8h20v4H2zM4 12v9h16v-9M12 8v13M12 8C10 0 3 1 5 6q1 2 7 2Zm0 0c2-8 9-7 7-2q-1 2-7 2Z"/>
  </svg>`
  const action=`<span class="ribbonLink">Shop now<svg aria-hidden="true" class="icon" viewBox="0 0 20 20"><path d="M2 10h16m-6-6 6 6-6 6"/></svg></span>`
  banner.innerHTML=wing+(winter||sale?gift:'')+'<span class="ribbonText"></span>'+(sale?action:'')+wing
  banner.querySelector('.ribbonText').textContent=message
  return banner
}
function initCollection(data){
  const message=data.home.announcement?.trim()
  if(message){
    const banner=announcementBanner(message,data.products)
    $('.utility').after(banner)
    if(page==='home'&&banner.classList.contains('festive'))winterCampaign()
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
