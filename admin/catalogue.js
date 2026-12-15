function dashboard(){
  const list=state.data.products
  const sold=p=>p.status==='sold'||(p.variants?.length&&!p.variants.some(v=>v.stock))
  const low=list.flatMap(p=>p.status!=='active'?[]:(p.variants||[]).filter(v=>v.stock>0&&v.stock<=3).map(v=>({p,v})))
  const stats=[['Products',list.length],['Sold out',list.filter(p=>p.status!=='hidden'&&sold(p)).length],['Low stock',low.length],['On offer',list.filter(p=>p.offer&&p.status==='active'&&!sold(p)).length],['Hidden',list.filter(p=>p.status==='hidden').length]]
  const tracked=list.filter(p=>p.variants?.length).length
  const open=(p,note)=>`<button class="stockRow" data-product="${p.id}"><img src="${esc(p.src)}" alt=""><span>${esc(p.name)}<small>${esc(note)}</small></span><span>Edit ↗</span></button>`
  screenEl.innerHTML=`<div class="title"><div><div class="eyebrow">${state.pending?'Draft collection':'Published collection'} · ${state.role==='editor'?'Staff':'Owner'}</div><h1>Store overview</h1></div><button id="new" class="black">Add product</button></div>
  <div class="metrics">${stats.map(([label,n])=>'<div><small>'+label+'</small><strong>'+n+'</strong></div>').join('')}</div>
  <div class="split"><section><h2>Stock alerts</h2><p>${tracked} of ${list.length} styles track stock. Low stock means 1–3 units per variant.</p>
    ${low.map(({p,v})=>open(p,[v.color,v.size,v.stock+' left'].filter(Boolean).join(' · '))).join('')}
    ${list.filter(p=>p.status!=='hidden'&&sold(p)).map(p=>open(p,'Sold out')).join('')}
    ${list.filter(p=>p.status==='active'&&!sold(p)&&p.variants?.some(v=>!v.stock)).map(p=>open(p,'Sold out · '+p.variants.filter(v=>!v.stock).map(v=>[v.color,v.size].join(' ')).join(', '))).join('')}
    ${!low.length&&!list.some(p=>p.status!=='hidden'&&(sold(p)||p.variants?.some(v=>!v.stock)))?'<small>No stock alerts.</small>':''}
  </section><section><h2>Recent changes</h2><p>Last published ${state.published?when(state.published):'· Original collection'}</p>
    ${state.history.slice(0,8).map(e=>'<div class="event">'+(e.role==='owner'?'Owner':'Staff')+' · '+({draft:'Saved a draft',publish:'Published',discard:'Discarded a draft',restore:'Restored previous version',rollback:'Loaded backup',undelete:'Recovered product'}[e.op]||'Edited')+'<small>'+when(e.at)+'</small></div>').join('')||'<small>Save a draft to begin your activity history.</small>'}</section></div>`
  $('#new').onclick=()=>{tab='products';draw();edit(-1)}
  for(const b of document.querySelectorAll('[data-product]'))b.onclick=()=>{tab='products';draw();edit(list.findIndex(p=>p.id===b.dataset.product))}
}
function when(date){return new Date(date).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})+' IST'}
function picker(select){
  const dialog=$('#library')
  $('#libraryGrid').innerHTML='<p>Loading photos…</p>'
  dialog.showModal()
  $('#libraryClose').onclick=()=>dialog.close()
  loadMedia($('#libraryGrid'),src=>{dialog.close();select(src)})
}
async function loadMedia(box,select){
  try{
    const list=await call('media')
    const render=mode=>{
      const pictures=list.filter(p=>mode==='all'||(mode==='uploaded'?p.src.startsWith('/api/'):!p.live&&!p.draft))
      box.innerHTML=`<div class="mediaHead"><select aria-label="Filter photos"><option value="all">All photos</option><option value="uploaded">Uploads</option><option value="unused">Unused</option></select><small>${pictures.length} photos</small></div><div class="tiles">${pictures.map(p=>`<button type="button" data-src="${esc(p.src)}"><img loading="lazy" src="${esc(p.src)}" alt="${esc(p.src.split('/').pop().replace('cms?image=','').slice(0,16))}"><small>${p.live?'Published':p.draft?'Draft':'Unused'}</small></button>`).join('')}</div>`
      box.querySelector('select').value=mode
      box.querySelector('select').onchange=e=>render(e.target.value)
      box.onclick=e=>{
        const b=e.target.closest('[data-src]')
        if(!b)return
        if(select)select(b.dataset.src)
        else{
          const dlg=$('#library')
          $('#libraryGrid').innerHTML='<label>Photo path for CSV<input readonly value="'+esc(b.dataset.src)+'"></label><img class="fullImage" src="'+esc(b.dataset.src)+'" alt="Photo preview">'
          $('#libraryGrid input').onclick=e=>e.target.select()
          $('#libraryClose').onclick=()=>dlg.close()
          dlg.showModal()
        }
      }
    }
    render('all')
  }catch(e){box.innerHTML='<p role="alert">'+esc(e.message)+'</p>'}
}
function mediaPage(){
  screenEl.innerHTML=`<div class="title"><h1>Media library</h1><button class="black" id="upload">Upload photos</button><input hidden type="file" multiple id="mediaInput" accept="image/jpeg,image/webp,image/png"></div><p>Reuse these photos from any image field. Unused uploads stay private so older versions can be restored.</p><div id="photos"></div>`
  loadMedia($('#photos'))
  $('#upload').onclick=()=>$('#mediaInput').click()
  $('#mediaInput').onchange=e=>run($('#upload'),async()=>{
    try{
      for(const f of e.target.files)await upload(f)
      tell('Photos added to the library.')
    }finally{e.target.value='';await loadMedia($('#photos'))}
  })
}
function enablePickers(form){
  for(const box of form.querySelectorAll('.file')){
    const input=box.querySelector('input')
    const btn=document.createElement('button')
    btn.type='button';btn.textContent='Library'
    btn.onclick=()=>picker(src=>{
      input.value='';input.dataset.src=src
      const img=new Image()
      img.alt='';img.src=src
      if(box.firstElementChild.classList.contains('land'))img.className='land'
      box.firstElementChild.replaceWith(img)
      dirty=true;status()
    })
    input.addEventListener('change',()=>delete input.dataset.src)
    box.append(btn)
  }
}
function albumFields(){
  return `<section class="wide album"><h3>Product photos</h3><small>The first photo is the cover. Add up to eight.</small><div id="album"></div><div class="inline"><button type="button" id="addPhotos">Upload photos</button><button type="button" id="pickPhotos">Choose from library</button><input type="file" id="photosInput" hidden multiple accept="image/png,image/webp,image/jpeg"></div></section>`
}
function albumSetup(original){
  let files=[original.src,...(original.gallery||[])].filter(Boolean).map(src=>({src}))
  const drawPhotos=()=>{
    $('#album').innerHTML=files.map(({src},i)=>`<div><img src="${esc(src)}" alt="Photo ${i+1}"><button type="button" data-cover="${i}" ${i===0?'disabled':''}>${i===0?'Cover':'Set cover'}</button><button type="button" data-drop="${i}" aria-label="Remove photo ${i+1}">×</button></div>`).join('')
  }
  function changePhotos(){dirty=true;status();drawPhotos()}
  function add(photo){
    if(files.length>=8){problem(Error('Use up to eight photos.'));return}
    if(files.some(f=>f.src===photo.src)){problem(Error('This photo is already selected.'));return}
    files.push(photo);changePhotos()
  }
  $('#album').onclick=e=>{
    const {cover,drop}=e.target.dataset
    if(cover!==undefined)files.unshift(...files.splice(+cover,1))
    else if(drop!==undefined){const [photo]=files.splice(+drop,1);if(photo.file)URL.revokeObjectURL(photo.src)}
    else return
    changePhotos()
  }
  $('#pickPhotos').onclick=()=>picker(src=>add({src}))
  $('#addPhotos').onclick=()=>$('#photosInput').click()
  $('#photosInput').onchange=e=>{
    e.stopPropagation()
    for(const file of e.target.files)add({file,src:URL.createObjectURL(file)})
    e.target.value=''
  }
  drawPhotos()
  modal.addEventListener('close',()=>files.forEach(f=>{if(f.file)URL.revokeObjectURL(f.src)}),{once:true})
  return async entry=>{
    if(!files.length)throw Error('Choose a product photo first.')
    for(const photo of files)if(photo.file&&!photo.remote)photo.remote=await upload(photo.file)
    const [src,...gallery]=files.map(f=>f.remote||f.src)
    Object.assign(entry,{src,gallery})
  }
}
function variantFields(){
  return `<section class="wide"><h3>Stock by size and colour</h3><small>Optional. Adding rows overrides the general sizes. Set units to zero for sold-out variants.</small><div id="variants"></div><button type="button" id="addVariant">+ Add variant</button></section>`
}
function setupVariants(original){
  function add(v={}){
    const box=document.createElement('div')
    box.className='variant'
    box.innerHTML=`<label>Size<input maxlength="18" value="${esc(v.size)}"></label><label>Colour<input maxlength="36" value="${esc(v.color)}"></label><label>Units<input type="number" required min="0" max="99999" step="1" value="${esc(v.stock)}"></label><button type="button" aria-label="Remove variant">×</button>`
    box.querySelector('button').onclick=()=>{box.remove();dirty=true;status()}
    $('#variants').append(box)
  }
  ;(original.variants||[]).forEach(add)
  $('#addVariant').onclick=()=>{add();dirty=true;status();$('#variants').lastElementChild.querySelector('input').focus()}
  return ()=>Array.from(document.querySelectorAll('.variant'),row=>{
    const [size,color,stock]=[...row.querySelectorAll('input')].map(i=>i.value.trim())
    return {size,color,stock:Number(stock)}
  })
}
