function campaignMotion(enabled){
  if(!enabled)return
  const hero=document.querySelector('.hero'),toggle=hero.querySelector('.motionToggle')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let paused=false,inView=true,frame
  try{paused=localStorage.getItem('popai-motion')==='paused'}catch{}
  function scroll(){
    if(paused||reduce.matches||!inView||frame)return
    frame=requestAnimationFrame(()=>{
      frame=0
      const bounds=hero.getBoundingClientRect()
      const progress=Math.min(1,Math.max(0,-bounds.top/bounds.height))
      hero.style.setProperty('--travel',String(progress))
    })
  }
  function apply(){
    const reduced=reduce.matches
    toggle.hidden=reduced
    hero.classList.toggle('cinematic',!reduced)
    hero.classList.toggle('frozen',paused||!inView||document.hidden)
    toggle.setAttribute('aria-label',paused?'Play hero motion':'Pause hero motion')
    toggle.querySelector('path').setAttribute('d',paused?'M5 2l12 8-12 8z':'M5 3h3v14H5zm7 0h3v14h-3z')
    if(reduced)hero.style.removeProperty('--travel')
    scroll()
  }
  toggle.onclick=()=>{
    paused=!paused
    try{localStorage.setItem('popai-motion',paused?'paused':'playing')}catch{}
    apply()
  }
  reduce.addEventListener('change',apply)
  document.addEventListener('visibilitychange',apply)
  window.addEventListener('scroll',scroll,{passive:true})
  window.addEventListener('resize',scroll)
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;apply()}).observe(hero)
  apply()
}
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
  campaignMotion(h.motion!=='off')
}
