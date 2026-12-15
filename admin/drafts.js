// Compare the editor's original values, the current form and the newest saved copy.
// Only copy fields that this editor changed. Never combine different catalogue lists by index.
function reconcileDraft(base,local,latest){
  const data=structuredClone(latest), conflicts=[]
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
  for(const key of ['groups','products']){
    if(same(base[key],local[key]))continue
    if(!same(latest[key],base[key])&&!same(latest[key],local[key]))
      throw Error('Another catalogue edit was saved. Your form is still open. Compare it with the newest catalogue in a second tab before reloading.')
    data[key]=local[key]
  }
  for(const section of ['home','contact']){
    for(const key of new Set([...Object.keys(base[section]),...Object.keys(local[section])])){
      const before=base[section][key]??'',mine=local[section][key]??'',saved=latest[section][key]??''
      if(mine===before||mine===saved)continue
      if(saved!==before)conflicts.push({key,mine,saved})
      data[section][key]=mine
    }
  }
  return {data,conflicts}
}
async function saveWithRecovery(base,data,request,confirmField){
  const submit=(data,version)=>request('draft',{data,version})
  try{return {saved:await submit(data,base.version),review:false}}
  catch(e){if(e.status!==409)throw e}
  const latest=await request('edit')
  if(latest.role!==base.role)throw Error('Your editor access changed. Check your account before saving.')
  const merged=reconcileDraft(base.data,data,latest.data)
  for(const conflict of merged.conflicts){
    if(!await confirmField(conflict))return null
  }
  // Retry only once, against the exact version just reviewed.
  try{
    return {saved:await submit(merged.data,latest.version),review:latest.version!==base.version}
  }catch(e){
    if(e.status!==409)throw e
    throw Error('Draft not saved. Your edits are still here. Try Save draft again after the other editor finishes.')
  }
}
