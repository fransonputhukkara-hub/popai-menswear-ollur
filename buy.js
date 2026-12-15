let orderTools
const bagKey=()=>preview?'popai-bag-preview-v2':'popai-bag-v2'
const productHref=p=>orderTools.pathFor(p.id)+(preview?'?preview=1':'')
const lineFor=(p,option,qty)=>({id:p.id,color:option.color,size:option.size,qty,unit:orderTools.unitPrice(p)})
const qtyControl=(qty,label,index='')=>`<div class="qty" data-index="${index}" role="group" aria-label="Quantity for ${esc(label)}">
  <button type="button" data-step="-1" aria-label="Decrease quantity" ${qty<=1?'disabled':''}>−</button><output>${qty}</output><button type="button" data-step="1" aria-label="Increase quantity" ${qty>=99?'disabled':''}>+</button></div>`
function loadBag(){
  try{
    const saved=JSON.parse(localStorage.getItem(bagKey()))
    if(Array.isArray(saved))return saved.filter(row=>get(row?.id)&&typeof row.size==='string'&&typeof row.color==='string'&&Number.isInteger(row.qty)&&row.qty>0&&row.qty<=99)
    if(preview)return []
    const migrated=[]
    for(const id of read('bag')){
      const p=get(id),old=JSON.parse(localStorage.getItem('popai-variant-'+id))
      const options=orderTools.choices(p)
      const option=options.find(v=>v.color===(old?.color||p.color)&&v.size===old?.size)||(options.length===1?options[0]:{color:p.color,size:''})
      migrated.push(lineFor(p,option,1))
    }
    return migrated
  }catch{return []}
}
function changeBag(next){
  try{localStorage.setItem(bagKey(),JSON.stringify(next))}
  catch{alert('Allow browser storage to save this bag. You can still order directly from a product page.');return false}
  bag=next
  refresh()
  return true
}
function storeSelection(row){
  const next=bag.map(line=>({...line}))
  const match=next.find(line=>orderTools.rowKey(line)===orderTools.rowKey(row))
  if(match){
    if(match.qty+row.qty>99)return 'Choose at most 99 units of this option.'
    match.qty+=row.qty
    match.unit=row.unit
  }else{
    if(next.length>=40)return 'Your bag has 40 entries. Review it before adding more.'
    next.push(row)
  }
  if(!changeBag(next))return 'This browser could not save your selection.'
  return ''
}
function productView(p){
  const main=$('#main')
  if(!p){
    main.innerHTML='<h1>Style unavailable</h1><p>This item is no longer listed.</p><a class="line" href="/shop/">Shop the collection</a>'
    refresh();return
  }
  document.title=p.name+' — POPAI Menswear, Ollur'
  const available=p.status!=='sold'
  const options=orderTools.choices(p)
  const colours=distinct(options.map(o=>o.color))
  const openSize=!p.variants?.length&&!p.sizes
  const list=items.filter(q=>q.id!==p.id&&q.groupId===p.groupId).slice(0,4)
  const link=location.origin+orderTools.pathFor(p.id)
  let back='/shop/'
  try{
    const last=sessionStorage.getItem('popai-shop-return')
    if(last&&last.startsWith('/shop/?')&&document.referrer.startsWith(location.origin+'/shop/'))back=last
  }catch{}
  const requested=new URL(back,location.origin).searchParams
  const preferred=orderTools.preferredChoice(options,requested)
  let qty=1,color=preferred.color,size=''
  main.innerHTML=`<nav class="crumb" aria-label="Breadcrumb"><a href="${esc(back)}">Shop</a><span>/</span><a href="/shop/?style=${p.groupId}">${esc(p.group)}</a><span>/</span><span>${esc(p.name)}</span></nav>
  <div class="productLayout">
    <section class="photography" aria-label="Product gallery">${gallery(p)}${saleLabel(p)}</section>
    <section class="productCopy"><div class="productTop"><span>${esc(p.group)}</span><button data-save="${p.id}">${icon('heart')}</button></div>
      <h1>${esc(p.name)}</h1>
      <div class="pricing">${displayPrice(p)||(available?'Price on request':'Sold out')}</div>
      <p>${esc(p.desc)}</p>
      <div class="code">${p.sku?'SKU':'Style code'} · ${esc(orderTools.itemCode(p))}</div>
      <div class="pickers">
        ${colours.length>1?`<fieldset><legend>Colour</legend><div id="colours">${colours.map(c=>`<button data-colour="${esc(c)}" ${options.some(v=>v.color===c&&v.available)?'':'disabled'}>${esc(c)}</button>`).join('')}</div></fieldset>`:color?'<div>Colour · '+esc(color)+'</div>':''}
        <div id="sizes"></div>
        ${available?`<div class="quantityLine"><span>Quantity</span><div id="productQty">${qtyControl(1,p.name)}</div></div>`:''}
      </div>
      <p class="orderError" id="selectionError" role="alert" hidden></p>
      ${available?`<button class="solid purchase" id="addStyle">${icon('bag')} Add to bag</button>
      <button class="outline purchase" id="orderStyle">Order on WhatsApp</button>`:'<p>This style is currently sold out.</p>'}
      <div class="productLinks">${preview?'<small>Draft preview</small>':'<button id="share" class="line">Share style ↗</button><button id="copy" class="line">Copy link</button>'}
      ${p.url?'<a class="line" href="'+esc(p.url)+'" target="_blank" rel="noopener">Instagram ↗</a>':''}</div>
      <div id="shareStatus" role="status"></div>
      <details class="help"><summary>Size and fit</summary><p>Compare the chest width and length of a shirt that fits you with this style. Ask the Ollur team for the garment measurements before ordering.</p>
      ${preview?'':`<a class="line" target="_blank" rel="noopener" href="https://wa.me/${shop.whatsapp}?text=${encodeURIComponent('Hi Popai, could you share the chest width and length for '+p.name+' ('+orderTools.itemCode(p)+')? '+link)}">Ask about fit ↗</a>`}</details>
      <details class="help"><summary>Ordering and collection</summary><p>Review your request and send it in WhatsApp. Popai will confirm price, availability and collection or delivery options. Sending a request does not reserve stock.</p><a class="line" href="/visit/">Visit the Ollur store</a></details>
    </section>
  </div>
  ${list.length?'<section class="extra"><div><h2>Related styles</h2><a class="line" href="/shop/?style='+p.groupId+'">View all</a></div><div class="grid">'+list.map(card).join('')+'</div></section>':''}
  <section id="recent" class="extra"></section>`
  const warn=message=>{$('#selectionError').textContent=message;$('#selectionError').hidden=!message}
  function selectSize(){
    for(const b of main.querySelectorAll('[data-size]'))b.setAttribute('aria-pressed',String(b.dataset.size===size))
    warn('')
  }
  function drawOptions(initial=false){
    for(const b of main.querySelectorAll('[data-colour]'))b.setAttribute('aria-pressed',String(b.dataset.colour===color))
    const matches=options.filter(v=>v.color===color)
    const active=matches.filter(v=>v.available)
    size=initial&&preferred.size&&requested.getAll('size').includes(preferred.size)?preferred.size:active.length===1?active[0].size:''
    if(openSize&&available){
      $('#sizes').innerHTML='<label>Requested size <small>Optional</small><input maxlength="24" placeholder="Enter your usual size" id="requestedSize"></label><small>The store will confirm available sizes.</small>'
    }else if(matches.some(v=>v.size)){
      $('#sizes').innerHTML=`<fieldset><legend>Size</legend><div>${matches.map(v=>`<button data-size="${esc(v.size)}" ${v.available?'':'disabled'}>${esc(v.size||'One size')}</button>`).join('')}</div></fieldset>`
    }else $('#sizes').replaceChildren()
    selectSize()
  }
  drawOptions(true)
  $('.pickers').onclick=e=>{
    const btn=e.target.closest('button')
    if(!btn)return
    const d=btn.dataset
    if('colour' in d){color=d.colour;drawOptions()}
    if('size' in d){size=d.size;selectSize()}
    if(d.step){
      qty=Math.min(99,Math.max(1,qty+Number(d.step)))
      $('#productQty').innerHTML=qtyControl(qty,p.name)
      warn('')
    }
  }
  function selectLine(){
    const requested=$('#requestedSize')?.value.trim()
    const line=lineFor(p,{color,size:requested??size},qty)
    const issue=orderTools.validateLine(p,line)
    warn(issue)
    return issue?null:line
  }
  if(available){
    $('#addStyle').onclick=()=>{
      const row=selectLine()
      if(!row)return
      const issue=storeSelection(row)
      if(issue)return warn(issue)
      location.assign('/bag/'+(preview?'?preview=1':''))
    }
    $('#orderStyle').onclick=()=>{const row=selectLine();if(row)reviewOrder([row])}
  }
  if(!preview){
    $('#copy').onclick=()=>copyText(link,$('#shareStatus'),'Link copied.')
    $('#share').onclick=async()=>{
      if(!navigator.share)return $('#copy').click()
      try{await navigator.share({title:p.name+' · Popai',url:link})}catch(e){if(e.name!=='AbortError')$('#copy').click()}
    }
  }
  initGallery()
  recent(p)
  refresh()
}
async function copyText(text,host,success){
  try{await navigator.clipboard.writeText(text);host.textContent=success}
  catch{
    host.innerHTML='<textarea readonly aria-label="Select and copy"></textarea>'
    const field=host.querySelector('textarea')
    field.value=text;field.select()
  }
}
function bagView(){
  const totals=orderTools.totals(bag,get)
  const invalid=bag.some(row=>orderTools.validateLine(get(row.id),row))
  const changed=bag.some(row=>orderTools.unitPrice(get(row.id))!==row.unit)
  $('#selections').innerHTML=`<div class="bagLayout"><div>
    ${bag.map((row,i)=>{
      const p=get(row.id),issue=orderTools.validateLine(p,row),cost=orderTools.unitPrice(p)
      const options=orderTools.choices(p)
      const selectable=options.length>1||p.sizes||p.variants?.length
      return `<div class="entry" data-row="${i}">
        <a href="${productHref(p)}" aria-label="View ${esc(p.name)}"><img src="${esc(p.src)}" alt=""></a>
        <div class="bagItem"><a class="name" href="${productHref(p)}">${esc(p.name)}</a>
        <span class="meta">${esc(orderTools.itemCode(p))} · ${displayPrice(p)||'Price on request'}</span>
        ${selectable?`<select aria-label="Colour and size for ${esc(p.name)}" data-option="${i}">${issue?'<option value="" selected disabled>Select an option</option>':''}${options.map((v,n)=>`<option value="${n}" ${!issue&&v.color===row.color&&v.size===row.size?'selected':''} ${v.available?'':'disabled'}>${esc([v.color,v.size].filter(Boolean).join(' · '))}${v.available?'':' · Sold out'}</option>`).join('')}</select>`:`<label>${esc(row.color)}<input aria-label="Requested size for ${esc(p.name)}" maxlength="24" placeholder="Requested size" data-requested="${i}" value="${esc(row.size)}"></label>`}
        ${issue?'<span class="orderError">'+esc(issue)+'</span>':''}
        <div class="quantityLine">${qtyControl(row.qty,p.name,i)}<b>${cost===null?'':orderTools.inr(cost*row.qty)}</b></div>
        <button class="line" aria-label="Remove ${esc(p.name)} from bag" data-remove="${i}">Remove</button></div></div>`
    }).join('')}</div>
    <aside><h2>Order summary</h2>
    <p>${totals.count} ${totals.count===1?'item':'items'}</p>
    ${totals.subtotal?`<div class="quantityLine">${totals.unpriced?'Priced items':'Subtotal'}<b>${orderTools.inr(totals.subtotal)}</b></div>`:''}
    ${totals.savings?'<p>You save '+orderTools.inr(totals.savings)+'</p>':''}
    ${totals.unpriced?'<p>Popai will confirm the price for '+totals.unpriced+(totals.unpriced===1?' item.':' items.')+'</p>':''}
    ${changed?'<p>Prices changed since your last visit. The current prices are shown above.</p>':''}
    <p class="orderError" id="bagError" role="alert">${invalid?'Update or remove unavailable items.':''}</p>
    <button class="solid" id="review" ${invalid?'disabled':''}>Review WhatsApp order</button>
    <p class="fineprint">The store confirms availability, delivery options and the final amount in WhatsApp.</p>
    <a class="line" href="/visit/">Visit store</a></aside></div>`
  const holder=$('#selections')
  function update(index,row){
    const next=bag.map(line=>({...line}))
    if(!row)next.splice(index,1)
    else{
      const match=next.find((r,i)=>i!==index&&orderTools.rowKey(r)===orderTools.rowKey(row))
      if(match){
        if(match.qty+row.qty>99){selections();$('#bagError').textContent='Choose at most 99 units of this option.';return}
        match.qty+=row.qty;next.splice(index,1)
      }else next[index]=row
    }
    if(changeBag(next)){selections();previewLinks()}
  }
  holder.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if('remove' in b.dataset)update(+b.dataset.remove)
    if(b.dataset.step){
      const i=+b.closest('.qty').dataset.index
      update(i,{...bag[i],qty:bag[i].qty+Number(b.dataset.step)})
    }
  }
  holder.onchange=e=>{
    const b=e.target
    if('option' in b.dataset){
      const i=+b.dataset.option,p=get(bag[i].id)
      update(i,lineFor(p,orderTools.choices(p)[+b.value],bag[i].qty))
    }
  }
  // Keep the review button usable on the same tap that blurs a text field.
  holder.oninput=e=>{
    if(!('requested' in e.target.dataset))return
    const i=+e.target.dataset.requested
    const next=bag.slice()
    next[i]={...next[i],size:e.target.value.trim()}
    changeBag(next)
  }
  $('#review').onclick=()=>{
    const merged=[]
    for(const row of bag){
      const same=merged.find(r=>orderTools.rowKey(r)===orderTools.rowKey(row))
      if(same)same.qty+=row.qty
      else merged.push({...row,unit:orderTools.unitPrice(get(row.id))})
    }
    if(merged.some(r=>r.qty>99)){$('#bagError').textContent='Choose at most 99 units of any size.';return}
    if(changeBag(merged)){selections();reviewOrder(merged)}
  }
}
let reviewId=0
async function reviewOrder(lines){
  const id=++reviewId
  $('#panelName').textContent='Review order'
  inside.innerHTML='<p role="status">Checking prices and availability…</p>'
  panel.showModal();panel.scrollTop=0
  try{
    let result
    if(preview)result=orderTools.review({products:items,contact:shop},lines,location.origin)
    else{
      const response=await fetch('/api/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lines}),cache:'no-store'})
      result=await response.json()
      if(!response.ok&&!result.error)throw Error()
    }
    if(!panel.open||id!==reviewId)return
    if(result.error){
      inside.innerHTML='<p role="alert" class="orderError"></p><button class="outline" data-close>Go back</button><button class="line" id="reload">Refresh catalogue</button>'
      inside.querySelector('p').textContent=result.error
      $('#reload').onclick=()=>location.reload()
      return
    }
    inside.innerHTML=`<p>${preview?'Preview only. Ordering is disabled.':'Check the details below. You’ll need to tap Send in WhatsApp.'}</p>
    <label class="note">Message to store <small>Optional</small><textarea id="note" maxlength="220" placeholder="Add a question about pickup or delivery"></textarea></label>
    <pre id="message"></pre><div id="copyState" role="status"></div>
    ${preview?'':'<a id="continueWA" target="_blank" rel="noopener" class="solid">Continue to WhatsApp ↗</a><button id="copyOrder" class="outline">Copy order details</button>'}
    <button class="line" data-close>Back to selection</button>`
    function compose(){
      const note=$('#note').value.trim()
      const message=result.text+(note?'\n\n'+note:'')
      $('#message').textContent=message
      if(preview)return
      const link='https://wa.me/'+result.phone+'?text='+encodeURIComponent(message)
      const long=link.length>4000
      $('#continueWA').href=long?'https://wa.me/'+result.phone:link
      $('#continueWA').textContent=long?'Open WhatsApp ↗':'Continue to WhatsApp ↗'
      $('#copyState').textContent=long?'Long order. Copy the order details and paste them into WhatsApp.':''
      $('#copyOrder').onclick=()=>copyText(message,$('#copyState'),'Order copied. Paste it into WhatsApp.')
    }
    $('#note').oninput=compose;compose()
  }catch{
    if(panel.open&&id===reviewId)inside.innerHTML='<p role="alert">Could not verify this order. Please check your connection and retry.</p><button data-close class="outline">Back to selection</button>'
  }
}
document.querySelector('dialog').addEventListener('close',()=>{reviewId++;inside.replaceChildren()})
