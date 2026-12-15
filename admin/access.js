function signInOptions(){
  const form=$('#loginForm')
  form.insertAdjacentHTML('afterbegin','<label>Access<select name="access"><option value="owner">Owner</option><option value="staff">Staff</option></select></label>')
  form.querySelector('button').insertAdjacentHTML('beforebegin',pinField(false))
  form.insertAdjacentHTML('afterend','<button class="plain" id="forgot">Use a recovery key</button>')
  $('#forgot').onclick=()=>{
    $('#login').innerHTML=`<h1>Recover access</h1><p>Use the one-time key you saved in Settings. Recovery closes all sessions, disables staff access and resets the authenticator.</p>
    <form id="resetForm"><label>Recovery key<input required type="password" name="code" autocomplete="off"></label>${passwords()}<button class="black">Reset password</button></form><button id="back" class="plain">Back to sign in</button>`
    $('#back').onclick=()=>login(false)
    $('#resetForm').onsubmit=e=>{
      e.preventDefault()
      run(e.submitter,async()=>{
        const values=Object.fromEntries(new FormData(e.target))
        if(values.password!==values.confirm)throw Error('The passwords do not match.')
        await call('recover',values)
        e.target.reset();tab='settings';await openEditor()
        tell('Access restored. Create a fresh recovery key.')
      })
    }
  }
}
function pinField(required=true){
  return '<label>Authenticator code'+(required?'':' (if enabled)')+'<input '+(required?'required':'')+' inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" name="pin"></label>'
}
function securityControls(){
  const code=state.second?pinField():''
  if(code)$('#password button').insertAdjacentHTML('beforebegin',code)
  $('.settings').insertAdjacentHTML('beforeend',`
    <section><h2>One-time recovery key</h2><p>${state.recovery?'A recovery key is active. Generating a replacement invalidates it.':'Create a key now and store it privately in case you forget your password.'} Changing your password clears this key.</p>
      <form id="keyForm">${current+code}<button>Generate recovery key</button></form><div id="recoveryKey"></div></section>
    <section><h2>Two-step verification</h2><p>${state.second?'Enabled. Enter a fresh authenticator code to change security settings.':state.recovery?'Connect an authenticator app using a manual setup key.':'Create your recovery key before enabling this.'}</p>
      <form id="factor">${current+code}<button ${state.recovery||state.second?'':'disabled'}>${state.second?'Disable authenticator':'Set up authenticator'}</button></form></section>
    <section><h2>Staff access</h2><p>${state.staff?'Enabled. A new password signs the current staff account out.':'Disabled.'} One staff login can manage photos, categories and product drafts. Only the owner can publish or change settings.</p>
      <form id="staffForm">${current+code}<label>Staff password<input type="password" autocomplete="new-password" name="password" minlength="12" maxlength="180" required></label><button>${state.staff?'Change staff password':'Enable staff access'}</button>${state.staff?'<button class="danger" formnovalidate value="off">Disable staff access</button>':''}</form>
    </section>`)
  $('#keyForm').onsubmit=e=>{
    e.preventDefault()
    run(e.submitter,async()=>{
      const {key}=await call('key',Object.fromEntries(new FormData(e.target)))
      state.recovery=true;settings()
      $('#recoveryKey').innerHTML='<p>Save this key now. It appears only once.</p><code></code><button class="plain">Hide key</button>'
      $('#recoveryKey code').textContent=key
      $('#recoveryKey button').onclick=()=>$('#recoveryKey').replaceChildren()
      $('#recoveryKey').scrollIntoView({block:'center'})
    })
  }
  let enrol
  $('#factor').onsubmit=e=>{
    e.preventDefault()
    const form=e.target
    run(e.submitter,async()=>{
      const data=Object.fromEntries(new FormData(form))
      if(state.second||enrol){
        await call(state.second?'disable':'enable',{...data,...enrol})
        await openEditor();tell('Two-step verification updated.')
      }else{
        enrol=await call('enrol',data)
        form.innerHTML=`<p>Enter this key in your app as a time-based account for Popai. Finish within ten minutes.</p><code>${esc(enrol.secretKey)}</code>${current+pinField()}<button>Enable authenticator</button>`
      }
    })
  }
  $('#staffForm').onsubmit=e=>{
    e.preventDefault()
    const staff=e.submitter.value!=='off'
    run(e.submitter,async()=>{
      await call('staff',{...Object.fromEntries(new FormData(e.target)),staff})
      await openEditor();tell(staff?'Staff login saved.':'Staff access disabled.')
    })
  }
}
async function backupPage(){
  screenEl.innerHTML=`<div class="title"><h1>Backups</h1><button id="snapshot" class="black">Back up now</button></div>
    <div class="settings"><section><h2>Catalogue snapshots</h2><p>Daily snapshots rotate over 30 days. A manual backup replaces the previous manual copy. Each snapshot keeps the published site and any saved draft, with links to the original photos in the same store.</p>
    <button id="export">Download current catalogue</button><input id="import" type="file" hidden accept="application/json,.json"><button id="loadFile">Import as draft</button><p>JSON exports include content and photo references. Keep a separate copy of the original images.</p><div id="copies">Checking backups…</div></section>
    <section><h2>Deleted products</h2><p>Recover one of the last 30 removed styles into your draft.</p>
    ${state.trash.map(p=>'<div class="event">'+esc(p.name)+'<button data-recover="'+p.id+'">Recover</button></div>').join('')||'<small>No deleted products.</small>'}</section></div>`
  $('#export').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(state.data,null,2)],{type:'application/json'}))
    a.download='popai-'+new Date().toISOString().slice(0,10)+'.json'
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  $('#loadFile').onclick=()=>$('#import').click()
  $('#import').onchange=async e=>{
    const file=e.target.files[0];e.target.value=''
    if(!file||!await confirmAction('Import catalogue?','This replaces the current draft. Review before publishing.','Import'))return
    run($('#loadFile'),async()=>{
      if(file.size>3000000)throw Error('Choose a catalogue under 3 MB.')
      const data=JSON.parse(await file.text())
      await save(data)
    })
  }
  $('#snapshot').onclick=async()=>{
    if(!await confirmAction('Create a backup?','The previous manual copy will be replaced. Daily backups are unaffected.','Back up'))return
    run($('#snapshot'),async()=>{await call('backup',{});await backupPage();tell('Manual backup saved.')})
  }
  const copies=$('#copies')
  screenEl.onclick=async e=>{
    const b=e.target.closest('button[data-recover],button[data-copy]')
    if(!b||busy||tab!=='backups')return
    const id=b.dataset.recover
    if(!await confirmAction(id?'Recover this product?':'Load this backup?',id?'The product will return to your draft.':'This replaces your draft. The live shop stays unchanged until publication.','Continue'))return
    run(b,async()=>{
      state=await call(id?'undelete':'rollback',{id,name:b.dataset.copy,part:b.dataset.part,version:state.version})
      tab='products';draw();tell('Restored to draft. Preview before publishing.')
    })
  }
  try{
    const list=await call('backups')
    copies.innerHTML=list.map(b=>`<div class="event"><div>${b.name==='manual'?'Manual':'Daily'}<small>${when(b.at)}</small></div><button data-copy="${esc(b.name)}" data-part="live">Load published</button><button data-copy="${esc(b.name)}" data-part="draft">Load draft</button></div>`).join('')||'<small>No snapshots yet. Use Back up now to make the first copy.</small>'
  }catch(e){copies.textContent=e.message}
}
