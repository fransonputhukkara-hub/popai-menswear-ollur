// Shared by the landing page, the shop and the individual product pages.
function initPhotoMotion(enabled){
  if(!enabled||document.body.dataset.page==='visit')return
  const root=document.body
  const main=document.querySelector('#main')
  const hero=main.querySelector('.hero')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const button=main.querySelector('.motionToggle')||document.createElement('button')
  if(!button.parentNode){
    button.type='button'
    button.className='motionToggle'
    button.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path/></svg>'
    root.append(button)
  }
  let paused=false,heroVisible=!!hero,frame=0
  try{paused=localStorage.getItem('popai-motion')==='paused'}catch{}
  function followScroll(){
    if(!hero||frame||paused||reduced.matches||!heroVisible||document.hidden)return
    frame=requestAnimationFrame(()=>{
      frame=0
      if(paused||reduced.matches||!heroVisible||document.hidden)return
      const rect=hero.getBoundingClientRect()
      hero.style.setProperty('--travel',String(Math.min(1,Math.max(0,-rect.top/rect.height))))
    })
  }
  function apply(){
    const active=!reduced.matches
    const freeze=paused||document.hidden
    root.classList.toggle('photoMotion',active)
    root.classList.toggle('photosPaused',freeze)
    if(hero){
      if(freeze||!active)main.querySelectorAll('.arriving').forEach(el=>el.classList.remove('arriving'))
      hero.classList.toggle('cinematic',active)
      hero.classList.toggle('frozen',freeze||!heroVisible)
      if(!active)hero.style.removeProperty('--travel')
    }
    button.hidden=!active||(!hero&&!main.querySelector(targetSelector))
    button.title=paused?'Play image motion':'Pause image motion'
    button.setAttribute('aria-label',button.title)
    button.querySelector('path').setAttribute('d',paused?'M5 2l12 8-12 8z':'M5 3h3v14H5zm7 0h3v14h-3z')
    followScroll()
  }
  button.onclick=()=>{
    paused=!paused
    try{localStorage.setItem('popai-motion',paused?'paused':'playing')}catch{}
    apply()
  }
  window.addEventListener('storage',event=>{
    if(event.key!=='popai-motion'&&event.key!==null)return
    paused=event.newValue==='paused'
    apply()
  })
  reduced.addEventListener('change',apply)
  document.addEventListener('visibilitychange',apply)
  if(hero){
    window.addEventListener('scroll',followScroll,{passive:true})
    window.addEventListener('resize',followScroll)
  }

  // Filter changes, wishlist updates and bag edits replace the original nodes.
  // Observe the fixed cards. A reveal mask on a photo can clip it out of
  // the viewport and otherwise cause its own observer to restart the reveal.
  const targetSelector='.categories a,.story,#looksTrack .look,.socialCampaign,.item img,.mini img,.looks img,.entry img,.zoom .detail,.thumbs img'
  const view='IntersectionObserver' in window?new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.target===hero){
        heroVisible=entry.isIntersecting
        const container=heroVisible?hero:root
        if(button.parentNode!==container)container.append(button)
        apply()
      }else if(entry.target.isConnected){
        const image=entry.target
        image.classList.toggle('photoVisible',entry.isIntersecting)
        if(hero){
          // Ignore the narrow preview of the next slide until it comes into view.
          const inFrame=entry.intersectionRect.width>=entry.boundingClientRect.width*.16
          if(!entry.isIntersecting)image.classList.remove('arriving')
          else if(inFrame&&!paused&&!reduced.matches&&!document.hidden)
            image.classList.add('arriving')
        }
      }
    }
  },{threshold:hero?[0,.16]:0}):null
  function track(node,attach){
    if(node.nodeType!==1)return
    const images=[...node.querySelectorAll(targetSelector)]
    if(node.matches(targetSelector))images.push(node)
    for(const image of images){
      if(attach){
        if(view)view.observe(image)
        else image.classList.add('photoVisible')
      }else{
        view?.unobserve(image)
        image.classList.remove('photoVisible')
      }
    }
  }
  if(hero)view?.observe(hero)
  track(main,true)
  new MutationObserver(records=>{
    let changed=false
    for(const record of records){
      if(!record.target.closest('#products,#selections,#recent,#lookbook,.photography,.categories,#looksTrack')&&record.target!==main)continue
      changed=true
      record.removedNodes.forEach(node=>track(node,false))
      record.addedNodes.forEach(node=>track(node,true))
    }
    if(changed&&!hero)button.hidden=reduced.matches||!main.querySelector(targetSelector)
  }).observe(main,{subtree:true,childList:true})
  apply()
}
