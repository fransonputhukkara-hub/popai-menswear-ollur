// Excel-compatible UTF-8 CSV. Each row represents one style, keyed by its permanent id or unique SKU.
const columns=['id','sku','name','group','price','offer','color','sizes','status','src','desc','url']
function csvCell(value){
  let text=String(value??'')
  if(/^[\s]*[=+\-@]/.test(text))text="'"+text
  return '"'+text.replaceAll('"','""')+'"'
}
function csvRows(raw){
  const rows=[]
  let row=[],value='',quote=false
  raw=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  for(let i=0;i<raw.length;i++){
    const c=raw[i]
    if(c==='"'){
      if(quote&&raw[i+1]==='"'){value+='"';i++}
      else quote=!quote
    }else if(!quote&&(c===','||c==='\n')){
      row.push(value);value=''
      if(c==='\n'){if(row.some(v=>v.trim()))rows.push(row);row=[]}
    }else value+=c
  }
  if(quote)throw Error('Check the quotation marks in your CSV.')
  row.push(value)
  if(row.some(v=>v.trim()))rows.push(row)
  return rows
}
function mergeCSV(source,data,known){
  const [headers,...rows]=csvRows(source)
  if(!headers||!rows.length||rows.length>500||new Set(headers).size!==headers.length||headers.some(h=>!columns.includes(h))||!headers.includes('sku'))throw Error('Use the headings from the exported CSV and include up to 500 products.')
  const updated=new Set(),draft=structuredClone(data)
  let added=0
  for(const [i,row] of rows.entries()){
    const fail=why=>{throw Error('Row '+(i+2)+' · '+why)}
    if(row.length!==headers.length)fail('Incorrect column count.')
    const values=Object.fromEntries(headers.map((k,n)=>[k,row[n].trim().replace(/^'(?=[=+\-@])/,'')]))
    const current=values.id?draft.products.find(p=>p.id===values.id):draft.products.find(p=>p.sku&&p.sku.toLowerCase()===values.sku.toLowerCase())
    if(values.id&&!current)fail('Unknown ID. Leave the ID blank for a new style.')
    if(!values.id&&!values.sku)fail('A new product needs an SKU.')
    if(values.src!==undefined&&!known.has(values.src))fail('Choose a photo path from the media library.')
    const item=current||{id:crypto.randomUUID(),price:'',color:'',desc:'',sizes:'',url:'',status:'hidden'}
    if(updated.has(item.id))fail('Duplicate product.')
    updated.add(item.id)
    delete values.id
    Object.assign(item,values)
    if(!current){
      if(!item.name||!item.group||!item.src)fail('A new style needs a name, category and photo path.')
      draft.products.push(item);added++
    }
  }
  return {draft,added,changed:rows.length-added}
}
function downloadFile(blob,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function csvControls(){
  $('.controls').insertAdjacentHTML('afterend',`<details class="bulk"><summary>Bulk edit with Excel</summary><p>Download the CSV, edit in Excel and save as CSV UTF-8. Keep IDs for updates. To add a style, leave its ID blank, use a unique SKU, an existing category and a photo path copied from Media. Status values are active, hidden or sold. Existing variants and gallery photos are preserved.</p><div class="inline"><button id="csvOut">Download CSV</button><button id="csvIn">Import CSV</button><input id="csvFile" type="file" hidden accept=".csv,text/csv"></div></details>`)
  $('#csvOut').onclick=()=>{
    const lines=[columns.join(','),...state.data.products.map(p=>columns.map(k=>csvCell(p[k])).join(','))]
    downloadFile(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),'popai-products.csv')
  }
  $('#csvIn').onclick=()=>$('#csvFile').click()
  $('#csvFile').onchange=e=>{
    const f=e.target.files[0];e.target.value=''
    if(!f)return
    run($('#csvIn'),async()=>{
      if(f.size>2000000)throw Error('Use a CSV file under 2 MB.')
      const known=new Set((await call('media')).map(p=>p.src))
      const {draft,changed,added}=mergeCSV(await f.text(),state.data,known)
      if(await confirmAction('Import products?',added+' new styles and '+changed+' updates will be saved in the draft. Other products will stay unchanged.','Save draft'))await save(draft)
    })
  }
}
