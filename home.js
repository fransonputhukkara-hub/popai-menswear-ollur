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
function fitGuide(h,contact){
  const labels=['Chest width','Shoulders','Length']
  $('#fitHeading').textContent=h.fitTitle
  $('#fitIntro').textContent=h.fitIntro
  $('#measurements').innerHTML=labels.map((label,i)=>`<div class="step">
    <button aria-expanded="${!i}" aria-controls="step-${i}"><span>0${i+1}</span>${label}</button>
    <p id="step-${i}" ${i?'hidden':''}>${esc(h['fit'+(i+1)])}</p></div>`).join('')
  const buttons=document.querySelectorAll('.step button')
  buttons.forEach((button,i)=>button.onclick=()=>{
    const opening=button.getAttribute('aria-expanded')!=='true'
    buttons.forEach((b,n)=>{
      const active=opening&&n===i
      b.setAttribute('aria-expanded',String(active))
      $('#step-'+n).hidden=!active
      $('[data-axis="'+(n+1)+'"]').classList.toggle('active',active)
    })
    $('#drawingTitle').textContent=opening?'Shirt showing where to measure '+labels[i].toLowerCase():'Shirt outline'
  })
  $('.fitContact').href='https://wa.me/'+contact.whatsapp+'?text='+encodeURIComponent('Hi Popai, can you help me pick a shirt size based on my measurements?')
  $('.fitContact').target='_blank';$('.fitContact').rel='noopener'
}
function populateHome(h,contact,groups){
  document.body.classList.add('homeReady')
  styleNotes(h,groups)
  fitGuide(h,contact)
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
