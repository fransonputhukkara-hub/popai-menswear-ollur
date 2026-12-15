const $=s=>document.querySelector(s)
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const screenEl=$('#screen'),modal=$('#modal')
let verification=''
let state,tab='dashboard',dirty=false,timer,busy=false
const labels={active:'Available',sold:'Sold out',hidden:'Hidden'}
const setupLink='https://vercel.com/fransonputhukkara-hubs-projects/popai-menswear-ollur/settings/environment-variables'
function tell(message,error=false){
  const node=$('#notice')
  node.textContent=message
  node.className=error?'error':''
  node.hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>node.hidden=true,error?9000:4000)
}
function problem(err){
  if(modal.open){
    const box=$('#formError')
    box.textContent=err.message;box.hidden=false;box.scrollIntoView({block:'center'})
  }else tell(err.message,true)
}
async function call(op,data){
  const binary=data instanceof Blob
  const opts=data?{method:'POST',headers:{'X-Popai':'admin','Content-Type':binary?'image/webp':'application/json'},body:binary?data:JSON.stringify(data)}:{}
  const res=await fetch('/api/cms?op='+op,{...opts,cache:'no-store'})
  const result=await res.json().catch(()=>({error:'Unable to complete your request. Try again.'}))
  if(!res.ok||result.error)throw Object.assign(Error(result.error||'Unable to save. Try again.'),{status:res.status})
  return result
}
async function run(button,fn){
  if(busy)return
  busy=true
  const label=button?.textContent
  if(button){button.disabled=true;button.textContent='Working…'}
  try{await fn()}catch(e){problem(e)}
  finally{
    if(button){button.disabled=false;button.textContent=label}
    busy=false
    if(state)status()
  }
}
function confirmAction(question,reason,yes){
  const box=$('#confirm')
  $('#question').textContent=question;$('#reason').textContent=reason;$('#yes').textContent=yes
  box.returnValue=''
  box.showModal()
  return new Promise(resolve=>box.addEventListener('close',()=>resolve(box.returnValue==='yes'),{once:true}))
}
function passwords(){
  return '<label>New password<input required type="password" minlength="12" maxlength="180" name="password" autocomplete="new-password" placeholder="At least 12 characters"></label><label>Confirm password<input required type="password" name="confirm" autocomplete="new-password"></label>'
}
const current='<label>Current password<input required type="password" name="current" autocomplete="current-password"></label>'
function login(setup){
  $('#login').innerHTML=`<div class="eyebrow">Popai · Ollur</div><h1>${setup?'Set up your store editor':'Welcome back'}</h1>
    <p>${setup?'Copy the one-time code from <a href="'+setupLink+'" target="_blank" rel="noopener">Vercel environment variables</a>. Reveal the value of <b>POPAI_SETUP_CODE</b> and enter it below.':'Sign in to update your collection and store information.'}</p>
    <form id="loginForm">${setup?'<label>Setup code<input required name="code" type="password" autocomplete="off"></label>'+passwords():current.replace('Current password','Password').replace('name="current"','name="password"')}
    <button class="black">${setup?'Create password':'Sign in'}</button></form>`
  if(!setup)signInOptions()
  $('#loginForm').onsubmit=e=>{
    e.preventDefault()
    run(e.submitter,async()=>{
      const values=Object.fromEntries(new FormData(e.target))
      if(setup&&values.confirm!==values.password)throw Error('The passwords do not match.')
      values.staff=values.access==='staff'
      if(setup)values.code=values.code.trim()
      await call(setup?'setup':'login',values)
      e.target.reset()
      await openEditor()
    })
  }
}
async function openEditor(){
  state=await call('edit')
  $('#auth').hidden=true
  $('#workspace').hidden=$('#out').hidden=false
  draw()
}
async function start(){
  try{
    const session=await call('session')
    if(session.logged)await openEditor()
    else login(session.setup)
  }catch(e){
    $('#login').innerHTML='<h2>Store editor</h2><p>'+esc(e.message)+'</p><button>Retry</button>'
    $('#login button').onclick=start
  }
}
function status(){
  $('#state').textContent=dirty?'Unsaved changes':state.pending?'Draft saved · Unpublished':verification||'Up to date'
  $('#state').className=state.pending||dirty||verification==='Check live site'?'pending':''
  const staff=state.role==='editor'
  for(const node of document.querySelectorAll('[data-tab="home"],[data-tab="contact"],[data-tab="settings"],[data-tab="backups"],#publish'))node.hidden=staff
  const publish=$('#publish')
  const inPage=dirty&&!!$('.formPage')&&!modal.open
  publish.disabled=staff||busy||(!inPage&&(dirty||!state.pending))
  if(!busy)publish.textContent=inPage?'Save & publish':'Publish'
  for(const button of document.querySelectorAll('[data-publish-edit]')){
    button.disabled=busy||!dirty
  }
  $('#preview').href=(tab==='products'?'/shop/':tab==='contact'?'/visit/':'/')+'?preview=1'
}
function draw(){
  dirty=false
  status()
  for(const b of document.querySelectorAll('[data-tab]')){
    if(b.dataset.tab===tab)b.setAttribute('aria-current','page')
    else b.removeAttribute('aria-current')
  }
  if(tab==='dashboard')dashboard()
  else if(tab==='media')mediaPage()
  else if(tab==='backups')backupPage()
  else if(tab==='products'||tab==='groups')listing()
  else if(tab==='settings')settings()
  else pageForm()
}
async function publishDraft(){
  state=await call('publish',{version:state.version})
  verification='Checking live site…'
  draw()
  // Confirm the same publication through the customer-facing read path.
  try{
    const response=await fetch('/api/cms?op=live',{cache:'no-store'})
    if(!response.ok||!state.published||response.headers.get('X-Popai-Published')!==state.published)throw Error()
    const live=await response.json()
    if(!live.home||!Array.isArray(live.products))throw Error()
  }catch{
    verification='Check live site'
    tell('The server accepted the publication, but the live site could not be verified. Open View website to check.',true)
    return
  }
  verification='Published · Verified'
  try{localStorage.setItem('popai-published',state.published)}catch{}
  tell('Published and verified on the storefront.')
}
async function save(data,publish=false){
  const result=await saveWithRecovery(state,data,call,({key,mine,saved})=>{
    const control=$('.formPage')?.elements.namedItem(key)
    const label=control?.closest('label')?.firstChild?.textContent||key
    return confirmAction('Replace the saved '+label.toLowerCase()+'?',
      'Saved by another edit\n'+(saved||'(blank)')+'\n\nYour change\n'+(mine||'(blank)')+'\n\nCancel keeps your form open.','Use my change')
  })
  if(!result)return
  state=result.saved
  modal.close()
  verification=''
  if(result.review){
    draw()
    tell(state.role==='editor'?'Draft saved with the latest changes for owner review.':'Draft saved with newer changes. Review the preview before publishing.')
    return
  }
  if(publish){
    try{await publishDraft()}catch(error){
      draw()
      throw Error('Draft saved. Publication could not be confirmed. '+error.message)
    }
    return
  }
  draw()
  tell(state.role==='editor'?'Draft saved for owner review.':'Draft saved. Preview or publish when ready.')
}
function listing(){
  const products=tab==='products'
  screenEl.innerHTML=`<div class="title"><h1>${products?'Products':'Categories'}</h1><button class="black" id="new">${products?'Add product':'Add category'}</button></div>
    ${products?'<div class="controls"><input type="search" aria-label="Search products" placeholder="Search products"><select aria-label="Filter by category"><option value="">All categories</option>'+state.data.groups.map(g=>'<option>'+esc(g.name)+'</option>').join('')+'</select><small id="match"></small></div>':''}
    <div id="rows"></div>`
  $('#new').onclick=()=>edit(-1)
  if(products){csvControls();$('.controls input').oninput=rows;$('.controls select').onchange=rows}
  rows()
}
function rows(){
  const products=tab==='products',list=state.data[tab]
  const q=$('.controls input')?.value.toLowerCase(),cat=$('.controls select')?.value
  let total=0
  const html=list.map((p,i)=>{
    if(products&&((cat&&cat!==p.group)||!(p.name+' '+p.color+' '+p.group+' '+(p.sku||'')).toLowerCase().includes(q)))return ''
    total++
    const photo=p.src?`<img src="${esc(p.src)}" alt="">`:`<span class="swatch" style="background-image:url(/assets/styles.webp);background-position:${i%3*50}% center"></span>`
    const info=products?[p.color,p.sku,p.price?'₹'+p.price:'',p.offer?'Offer ₹'+p.offer:'',p.variants?.length?p.variants.reduce((total,v)=>total+v.stock,0)+' units':p.sizes].filter(Boolean).join(' · '):p.summary
    const count=state.data.products.filter(item=>item.group===p.name).length
    return `<div class="row ${products?'':'groupRow'}">
      ${photo}<div><strong>${esc(p.name)}</strong><small>${esc(info)}</small></div>
      ${products?'<span class="category">'+esc(p.group)+'</span>':''}
      <small class="visibility ${products?p.status:''}">${products?labels[p.status]:count+' styles'}</small>
      <div class="order"><button data-move="-1" data-i="${i}" ${i===0?'disabled':''} aria-label="Move ${esc(p.name)} up">Up</button><button data-move="1" data-i="${i}" ${i===list.length-1?'disabled':''} aria-label="Move ${esc(p.name)} down">Down</button></div>
      <button class="edit" data-i="${i}" aria-label="Edit ${esc(p.name)}">Edit</button></div>`
  }).join('')
  $('#rows').innerHTML=html||'<p>No entries to show.</p>'
  if(products)$('#match').textContent=total+' of '+list.length
  $('#rows').onclick=e=>{
    const b=e.target.closest('button[data-i]')
    if(!b||busy)return
    const i=Number(b.dataset.i)
    if(!b.dataset.move)return edit(i)
    run(b,async()=>{
      const draft=structuredClone(state.data),group=draft[tab],j=i+Number(b.dataset.move)
      ;[group[i],group[j]]=[group[j],group[i]]
      await save(draft)
    })
  }
}
function field(key,label,value,max=90,type='text',optional=false,wide=false){
  const attr=`name="${key}" maxlength="${max}" ${optional?'':'required'}`
  return `<label class="${wide?'wide':''}">${label}${type==='area'?'<textarea '+attr+'>'+esc(value)+'</textarea>':'<input type="'+type+'" '+attr+' value="'+esc(value)+'">'}</label>`
}
function select(key,label,choices,value){
  return `<label>${label}<select name="${key}">${choices.map(([id,name])=>`<option value="${esc(id)}" ${value===id?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`
}
function file(key,label,src,hint,land=false){
  return `<div class="file">${src?'<img class="'+(land?'land':'')+'" src="'+esc(src)+'" alt="">':'<div class="placeholder"></div>'}
    <label>${label}<input type="file" name="${key}" accept="image/png,image/jpeg,image/webp"><small>${hint}</small></label></div>`
}
function track(form){
  if(state.role==='owner'){
    const saveButton=form.querySelector('.buttons button.black')
    const publish=document.createElement('button')
    publish.type='submit'
    publish.dataset.publishEdit=''
    publish.textContent='Save & publish'
    publish.disabled=true
    saveButton.after(publish)
    saveButton.classList.replace('black','saveOnly')
    publish.className='black'
  }
  enablePickers(form)
  form.oninput=()=>{dirty=true;status()}
  form.onchange=e=>{
    if(!e.target.closest('.file')||e.target.type!=='file'||!e.target.files[0])return
    const box=e.target.closest('.file')
    const old=box.firstElementChild,img=new Image()
    if(old.src?.startsWith('blob:'))URL.revokeObjectURL(old.src)
    img.src=URL.createObjectURL(e.target.files[0]);img.alt=''
    if(old.classList.contains('land'))img.className='land'
    old.replaceWith(img)
  }
}
async function upload(input){
  if(input.size>25000000)throw Error('Choose a photo under 25 MB.')
  if(!['image/jpeg','image/png','image/webp'].includes(input.type))throw Error('Use a JPEG, PNG or WebP photo.')
  const bitmap=await createImageBitmap(input)
  const canvas=document.createElement('canvas')
  const factor=Math.min(1,1800/Math.max(bitmap.width,bitmap.height))
  canvas.width=Math.max(1,Math.round(bitmap.width*factor));canvas.height=Math.max(1,Math.round(bitmap.height*factor))
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
  bitmap.close()
  const photo=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.88))
  if(!photo||photo.type!=='image/webp')throw Error('Try uploading with a current version of Chrome.')
  return (await call('upload',photo)).src
}
async function collect(form,base){
  const values={...base}
  for(const [key,value] of new FormData(form)){
    if(typeof value==='string')values[key]=value.trim()
    else if(value.size)values[key]=await upload(value)
    else if(form.elements.namedItem(key)?.dataset.src)values[key]=form.elements.namedItem(key).dataset.src
  }
  return values
}
function submitEdit(event,prepare){
  event.preventDefault()
  const publish=event.submitter?.hasAttribute('data-publish-edit')||false
  run(event.submitter,async()=>{
    if(publish&&!await confirmAction('Save and publish all changes?',
      'This edit and all saved drafts will be visible to customers.','Publish'))return
    const data=await prepare()
    await save(data,publish)
  })
}
function edit(index){
  const products=tab==='products',fresh=index<0,kind=products?'product':'category'
  const data=state.data,original=data[tab][index]||{id:crypto.randomUUID(),src:''}
  const f=(k,...args)=>field(k,args[0],original[k],...args.slice(1))
  $('#modal h2').textContent=(fresh?'Add ':'Edit ')+kind
  let html=products?albumFields()+
    f('name','Product name',85,'text',false,true)+
    select('group','Category',data.groups.map(g=>[g.name,g.name]),original.group)+
    select('status','Availability',Object.entries(labels),original.status)+
    f('sku','Item code / SKU',40,'text',true)+f('color','Colour',60,'text',true)+
    f('price','Regular price (₹)',10,'text',true)+f('offer','Offer price (₹)',10,'text',true)+
    '<label class="tick"><input id="featured" type="checkbox" '+(original.featured?'checked':'')+'>In lookbook</label><label class="tick"><input id="newArrival" type="checkbox" '+(original.newArrival?'checked':'')+'>New arrival</label>'+
    f('sizes','Sizes (optional)',90,'text',true,true)+variantFields()+f('desc','Description',600,'area',true,true)+f('url','Instagram post (optional)',600,'url',true,true):
    file('src','Category photo',original.src,'Optional. Leave blank to use a campaign portrait.')+f('name','Category name',26,'text',false,true)+f('summary','Homepage description',70,'area',true,true)
  $('#editArea').innerHTML=`<form class="fields">${html}<p id="formError" class="wide error" role="alert" hidden></p><div class="buttons">${fresh?'':'<button type="button" id="delete" class="danger">Delete</button>'}<button class="black">Save draft</button></div></form>`
  const form=$('#editArea form')
  const photos=products&&albumSetup(original),variants=products&&setupVariants(original)
  track(form)
  form.onsubmit=e=>submitEdit(e,async()=>{
      const entry=await collect(form,original),draft=structuredClone(data)
      if(products){
        entry.variants=variants()
        entry.featured=$('#featured').checked
        entry.newArrival=$('#newArrival').checked
        await photos(entry)
      }
      if(fresh)draft[tab].unshift(entry)
      else draft[tab][index]=entry
      if(!products&&!fresh)for(const p of draft.products)if(p.group===original.name)p.group=entry.name
      return draft
  })
  if(!fresh)$('#delete').onclick=async e=>{
    if(!products&&(data.groups.length===1||data.products.some(p=>p.group===original.name))){
      problem(Error('Keep at least one category and move its products before deleting it.'));return
    }
    if(await confirmAction('Delete '+original.name+'?','This removes the entry from your draft. The website changes only after you publish.','Delete')){
      run($('#delete'),async()=>{const draft=structuredClone(data);draft[tab].splice(index,1);await save(draft)})
    }
  }
  modal.showModal();modal.scrollTop=0
}
function pageForm(){
  const home=tab==='home',entry=state.data[tab],f=(key,name,...opts)=>field(key,name,entry[key],...opts)
  const controls=home?f('announcement','Announcement bar (leave blank to hide)',135,'text',true,true)+'<h2 class="wide">Main campaign</h2>'+
    file('hero','Model image',entry.hero,'Use a transparent portrait so the POPAI lettering stays visible.')+
    select('motion','Storefront image motion',[['on','Animated'],['off','Still']],entry.motion)+
    '<small class="wide">Applies to the homepage, shop, product galleries, wishlist and bag. Visitors can pause motion on any page.</small>'+
    f('tagline','Left caption',38,'area')+f('season','Collection caption',32,'area')+f('year','Year',8)+f('action','Shop button',22)+
    '<h2 class="wide">Second banner</h2>'+file('banner','Banner image',entry.banner,'Use a wide landscape photo with space for text on the left.',true)+
    f('label','Intro line',36)+f('cta','Collection button',28)+f('title','Headline',32,'area')+f('copy','Description',110,'area')+
    '<h2 class="wide">Style notes</h2>'+f('notesTitle','Section title',38,'text',false,true)+
    [1,2,3].map(i=>{
      const k='note'+i
      return file(k+'Photo','Look '+i,entry[k+'Photo'],'Use a vertical editorial photo.')+
        f(k+'Title','Heading',45)+select(k+'Group','Link to category',[['catalogue','All styles'],...state.data.groups.map(g=>[g.id,g.name])],entry[k+'Group'])+
        f(k+'Body','Styling tip',220,'area',false,true)
    }).join('')+
    '<h2 class="wide">Instagram banner</h2>'+
    file('weekendPhoto','Campaign photo',entry.weekendPhoto,'Use a wide landscape photo with the people on the right and a dark area on the left.',true)+
    f('weekendLabel','Intro line',35)+f('weekendTitle','Headline (leave blank to hide banner)',32,'area',true)+
    '<small class="wide">The button opens the Instagram profile in Store details.</small>'+
    '<h2 class="wide">Facebook banner</h2>'+
    file('facebookPhoto','Facebook campaign photo',entry.facebookPhoto,'Use a wide landscape photo with the subject on the left and a light area on the right.',true)+
    f('facebookLabel','Facebook intro line',35)+f('facebookTitle','Facebook headline (leave blank to hide banner)',32,'area',true)+
    '<small class="wide">The button opens the Facebook page in Store details.</small>'+
    '<h2 class="wide">Store visit</h2>'+
    f('visitTitle','Visit section title',40,'text',false,true)+'<small class="wide">Address, opening hours and contact links come from Store details.</small>':
    f('location','Location in header',42)+f('title','Visit page title',45)+
    f('address','Store address',350,'area')+f('hours','Opening hours (optional)',125,'area',true)+
    f('phone','Phone',25,'tel')+f('whatsapp','WhatsApp with country code',20,'tel')+
    f('email','Email',110,'email',false,true)+
    f('directions','Google Maps directions',1200,'url',false,true)+f('listing','Google listing',700,'url',false,true)+
    f('instagram','Instagram profile',500,'url')+f('facebook','Facebook page',500,'url')+
    file('photo','Visit page image',entry.photo,'Use a landscape photo with the subject on the right.',true)
  screenEl.innerHTML=`<div class="title"><h1>${home?'Homepage':'Store details'}</h1></div><form class="formPage fields">${controls}<div class="buttons"><button class="black">Save draft</button></div></form>`
  const form=$('.formPage')
  track(form)
  form.onsubmit=e=>submitEdit(e,async()=>{
    const values=await collect(form,entry)
    return {...state.data,[tab]:values}
  })
}
function settings(){
  screenEl.innerHTML=`<div class="title"><h1>Settings</h1></div>
    <div class="settings"><section><h2>Publication history</h2>
    <p>${state.published?'Last published '+new Date(state.published).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST.':'The original collection is live.'} ${state.pending?'You have an unpublished draft.':''}</p>
    <div class="buttons"><button id="restore" ${state.canRestore?'':'disabled'}>Restore previous version</button><button class="danger" id="discard" ${state.pending?'':'disabled'}>Discard draft</button></div>
    <small>Restoring creates a draft from the previous publication. Preview it before publishing.</small></section>
    <section><h2>Change password</h2><form id="password">${current}${passwords()}<button class="black">Update password</button></form></section></div>`
  $('#discard').onclick=()=>revision('discard','Discard draft?','All unpublished changes will be lost.','Discard')
  $('#restore').onclick=()=>revision('restore','Restore previous version?','This replaces your current draft with the previous published version.','Restore')
  securityControls()
  $('#password').onsubmit=e=>{
    e.preventDefault()
    run(e.submitter,async()=>{
      const values=Object.fromEntries(new FormData(e.target))
      if(values.confirm!==values.password)throw Error('The passwords do not match.')
      await call('password',values);await openEditor();tell('Password changed. Generate a new recovery key.')
    })
  }
}
async function revision(op,title,body,yes){
  if(busy||dirty||!await confirmAction(title,body,yes))return
  run($('#'+op),async()=>{
    if(op==='publish')return publishDraft()
    state=await call(op,{version:state.version})
    draw()
    tell({discard:'Draft discarded.',restore:'Previous version loaded as a draft.'}[op])
  })
}
$('#publish').onclick=()=>{
  if(dirty){
    const form=$('.formPage')
    if(form&&!modal.open)form.requestSubmit(form.querySelector('[data-publish-edit]'))
    return
  }
  revision('publish','Publish all changes?','Customers will see the saved draft across the website.','Publish')
}
const leave=async()=>!dirty||await confirmAction('Leave without saving?','Your unsaved edits will be lost.','Leave')
$('#out').onclick=async()=>{
  if(!busy&&await leave())run($('#out'),async()=>{await call('logout',{});dirty=false;location.replace('/admin/')})
}
async function close(){
  if(!busy&&await leave()){dirty=false;modal.close();status()}
}
$('#close').onclick=close
modal.oncancel=e=>{e.preventDefault();close()}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=async()=>{
  if(busy||!await leave())return
  tab=b.dataset.tab;draw()
})
$('#preview').onclick=e=>{
  if(dirty||busy){e.preventDefault();tell('Save your draft before previewing.',true)}
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
start()
