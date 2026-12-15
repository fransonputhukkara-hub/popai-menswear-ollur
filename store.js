const items = [
  ['midnight','Midnight Check Shirt','Checks','Black and white','DgiN9KxTh2X','A fine check with small star details and a button-down collar.'],
  ['wash','Washed Denim Shirt','Denim','Vintage blue','DgXrNiOSgy2','Faded blue denim with contrast stitching and whiskering at the sleeves.'],
  ['ivory','Micro Floral Shirt','Prints','Ivory','DgR0ve0xnXf','Tiny coloured flowers on a textured white shirt with a pointed collar.'],
  ['wine','Burgundy Plaid Shirt','Checks','Burgundy','DgPLORlka_G','A deep red plaid with a button-down collar and a small embroidered chest detail.'],
  ['sand','Sunlit Check Shirt','Checks','Yellow and grey','DgiOMPgTHrp','A pale grey check with warm yellow lines and small star details.'],
  ['indigo','Floral Denim Shirt','Denim','Indigo','DgRiOEVEZbx','Light floral motifs sit on both sides of a dark blue button-down.'],
  ['sage','Sage Check Shirt','Checks','Sage and white','DgPKwDNkRW2','Large green and white checks with a single chest pocket.'],
  ['daisies','Daisy Band Collar Shirt','Prints','Burnt orange','DgZluSnRXp0','A short button placket and white daisy motifs on a bright orange base.'],
  ['rose','Rose Plaid Shirt','Checks','Dusty rose','DgPdW0ZxZXl','Blended rose and grey checks on a light button-front shirt.']
].map(([id,name,group,color,post,desc])=>({id,name,group,color,desc,src:'/assets/'+id+'.jpg',url:'https://www.instagram.com/popaifashion/p/'+post+'/'}))
const $=s=>document.querySelector(s)
const icon=id=>'<svg class="icon" aria-hidden="true"><use href="#'+id+'"/></svg>'
const get=id=>items.find(p=>p.id===id)
const panel=$('dialog'), inside=$('#inside')
const read=key=>{try{return new Set(JSON.parse(localStorage.getItem('popai-'+key)||'[]').filter(get))}catch{return new Set()}}
const page=document.body.dataset.page
let wishlist=read('wishlist'), bag=read('bag')
const params=new URLSearchParams(location.search)
let filter=['checks','denim','prints'].includes(params.get('style'))?params.get('style'):'all'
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
  return `<button class="${css}" data-add="${p.id}">${icon('bag')}<span>Add to bag</span></button>`
}

function card(p){
  return `<article>
    <button class="item" data-open="${p.id}"><span><img loading="lazy" src="${p.src}" alt=""></span><span class="itemName">${p.name}</span><span class="meta">${p.color}</span></button>
    <button class="save" data-save="${p.id}">${icon('heart')}</button>
    ${page==='wishlist'?addButton(p,'outline'):''}
  </article>`
}

function catalogue(){
  const words=field.value.toLowerCase().match(/[a-z0-9]+/g)||[]
  const list=items.filter(p=>{
    const text=[p.name,p.group,p.color,p.desc].join(' ').toLowerCase()
    return (filter==='all'||p.group.toLowerCase()===filter)&&words.every(w=>text.includes(w.length>3?w.replace(/s$/,''):w))
  })
  $('#products').innerHTML=list.map(card).join('')
  $('#total').textContent=list.length+(list.length===1?' style':' styles')
  $('#noMatches').hidden=list.length>0
  document.querySelectorAll('[data-filter]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.filter===filter))
  refresh()
}
function updateShop(){
  const url=new URL(location.href)
  url.search=''
  if(filter!=='all')url.searchParams.set('style',filter)
  if(field.value.trim())url.searchParams.set('q',field.value.trim())
  history.replaceState(null,'',url)
  catalogue()
}
function whatsapp(products){
  const text="Hi Popai Ollur, could you confirm the price and available sizes for "+(products.length===1?'this style?':'these styles?')+'\n\n'+products.map(p=>p.name+' ('+p.color+')\n'+p.url).join('\n\n')
  return 'https://wa.me/919656964088?text='+encodeURIComponent(text)
}
function bagRow(p){
  return `<div class="entry"><button data-open="${p.id}" aria-label="View ${p.name}"><img src="${p.src}" alt=""></button>
    <div><button class="name" data-open="${p.id}">${p.name}</button><span class="meta">${p.group} · ${p.color}</span>
    <button class="line" aria-label="Remove ${p.name} from bag" data-remove="${p.id}">Remove</button></div></div>`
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
    inside.innerHTML=$('.footNav').innerHTML+'<a href="https://wa.me/919656964088" target="_blank" rel="noopener">WhatsApp</a>'
    inside.querySelectorAll('a').forEach(a=>a.className='menuRow')
  }else{
    inside.innerHTML=`<img src="${p.src}" class="detail" alt="${p.name} in ${p.color}">
      <h3>${p.name}</h3><span class="meta">${p.group} · ${p.color}</span><p>${p.desc}</p>
      ${addButton(p)}
      <a class="outline" target="_blank" rel="noopener" href="${whatsapp([p])}">Check price &amp; sizes on WhatsApp</a>
      <button class="outline" data-save="${p.id}">${icon('heart')}<span></span></button>
      <a class="line" href="${p.url}" target="_blank" rel="noopener">View Instagram post</a>`
  }
  refresh()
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
  else if(d.panel==='Menu')show()
  else if(d.open)show(get(d.open))
  else if(d.save){
    if(wishlist.has(d.save))wishlist.delete(d.save);else wishlist.add(d.save)
    persist()
    $('#status').textContent=get(d.save).name+(wishlist.has(d.save)?' saved':' removed')
    if(page==='wishlist')selections()
    else refresh()
  }else if(d.add){
    if(page==='bag'){panel.close();return}
    bag.add(d.add)
    if(persist()){
      if(panel.open)panel.close()
      location.assign('/bag/')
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
  render()
}
window.addEventListener('pageshow',e=>{if(e.persisted)sync()})
window.addEventListener('storage',sync)
render()
