function styleNotes(h,groups){
  const track=$('#looksTrack')
  $('#notesHeading').textContent=h.notesTitle
  track.innerHTML=[1,2,3].map(i=>{
    const key='note'+i,g=groups.find(group=>group.id===h[key+'Group'])
    const label=g?'Shop '+g.name:'Shop all styles'
    return `<div class="look">
      <a class="lookImage" href="${g?'/shop/?style='+g.id:'/shop/'}" aria-label="${esc(label)}">
        <img src="${esc(h[key+'Photo'])}" loading="lazy" decoding="async" width="512" height="960" alt="${esc(h[key+'Title'])}">
      </a>
      <h3><span>0${i}</span>${esc(h[key+'Title'])}</h3>
      <p>${esc(h[key+'Body'])}</p></div>`
  }).join('')
  const slides=Array.from(track.children)
  const prev=$('#notesPrev'),next=$('#notesNext')
  let index=0
  function syncSlide(){
    const step=slides[1].offsetLeft-slides[0].offsetLeft
    index=Math.max(0,Math.min(2,Math.round(track.scrollLeft/(step||1))))
    $('#slideCount').textContent='0'+(index+1)+' / 03'
    prev.disabled=index===0
    next.disabled=index===2
    $('.slideTools').hidden=track.scrollWidth<=track.clientWidth+1
  }
  function move(step){
    const target=slides[index+step]
    if(target)track.scrollTo({left:target.offsetLeft-slides[0].offsetLeft,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  prev.onclick=()=>move(-1);next.onclick=()=>move(1)
  track.addEventListener('scroll',syncSlide,{passive:true})
  window.addEventListener('resize',syncSlide)
  syncSlide()
}
function populateHome(h,contact,groups){
  document.body.classList.add('homeReady')
  styleNotes(h,groups)
  for(const [selector,key,url] of [['#weekend-edit','weekend',contact.instagram],['#facebook','facebook',contact.facebook]]){
    const banner=$(selector)
    banner.hidden=!h[key+'Title']
    if(banner.hidden)continue
    banner.querySelector('img').src=h[key+'Photo']
    banner.querySelector('.kicker').textContent=h[key+'Label']
    banner.querySelector('h2').textContent=h[key+'Title']
    banner.querySelector('a').href=url
    if(location.hash===selector)requestAnimationFrame(()=>banner.scrollIntoView({behavior:'instant'}))
  }
  $('#visitHeading').textContent=h.visitTitle
  $('.ollur address').textContent=contact.address
  $('#homeHours').textContent=contact.hours
  $('#homeHours').hidden=!contact.hours
  $('#mapLink').href=contact.directions
  $('#mapLink').target='_blank';$('#mapLink').rel='noopener'
}

// Keep the seasonal artwork in the campaign. A plain announcement restores the original scene.
function winterCampaign(){
  const hero=$('.hero')
  if(!hero||hero.classList.contains('winter'))return
  hero.classList.add('winter')
  const layer=(className,before)=>{
    const node=document.createElement('div')
    node.className=className
    node.setAttribute('aria-hidden','true')
    hero.insertBefore(node,before)
    return node
  }
  const scene=layer('winterScene',hero.firstChild)
  const stars=Array.from({length:3},()=>'<span class="paperStar"></span>').join('')
  scene.innerHTML='<div class="pineGrove"></div><div class="snowField"></div><div class="lanterns">'+stars+'</div>'
  layer('snowField closeSnow',$('.heroActions'))
}
