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
  $('#fitHeading').textContent=h.fitTitle
  $('#fitIntro').textContent=h.fitIntro
  const tabs=Array.from($('#measurements').children)
  const tips=tabs.map(tab=>document.getElementById(tab.getAttribute('aria-controls')))
  const rulers=document.querySelectorAll('.technical .ruler')
  function select(index){
    tabs.forEach((tab,i)=>{
      const selected=index===i
      tab.setAttribute('aria-selected',String(selected))
      tab.tabIndex=selected?0:-1
      tips[i].setAttribute('aria-hidden',String(!selected))
      rulers[i].classList.toggle('active',selected)
    })
    const back=tabs[index].id==='shouldersTab'
    $('.technical').classList.toggle('back',back)
    $('#fitView').textContent=back?'Back view':'Front view'
    $('#fitCount').textContent='0'+(index+1)+' / 03'
  }
  tabs.forEach((tab,i)=>{
    tips[i].textContent=h['fit'+(i+1)]
    tab.onclick=()=>select(i)
    tab.onkeydown=event=>{
      let next
      switch(event.key){
        case 'ArrowRight':next=(i+1)%tabs.length;break
        case 'ArrowLeft':next=(i+tabs.length-1)%tabs.length;break
        case 'Home':next=0;break
        case 'End':next=tabs.length-1;break
        default:return
      }
      event.preventDefault()
      select(next)
      tabs[next].focus()
    }
  })
  select(0)
  $('.fitContact').href='https://wa.me/'+contact.whatsapp+'?text='+encodeURIComponent('Hi Popai, can you help me pick a shirt size based on my measurements?')
  if(location.hash==='#fit-guide')requestAnimationFrame(()=>$('#fit-guide').scrollIntoView({behavior:'instant'}))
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
