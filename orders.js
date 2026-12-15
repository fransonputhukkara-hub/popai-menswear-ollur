// Shared by the storefront and the server. Currency math stays in paise.
export const pathFor=id=>'/product/'+encodeURIComponent(id)
export const itemCode=p=>p.sku||p.id
export const unitPrice=p=>p.price?Math.round(Number(p.offer||p.price)*100):null
export const inr=n=>'₹'+(n/100).toLocaleString('en-IN',{maximumFractionDigits:2})
export const rowKey=row=>JSON.stringify([row.id,row.color,row.size])
export function listedSizes(sizes){
  return [...new Set((sizes||'').trim().split(/[,;|/]+|\s+(?=(?:XX|XS|S|M|L|XL|\d))/i).map(x=>x.trim()).filter(Boolean))]
}
export function choices(p){
  if(p.variants?.length)return p.variants.map(v=>({color:v.color||p.color,size:v.size,available:p.status==='active'&&(v.available??(v.stock>0))}))
  const sizes=listedSizes(p.sizes)
  return (sizes.length?sizes:['']).map(size=>({color:p.color,size,available:p.status==='active'}))
}
export function preferredChoice(options,params){
  const colors=params.getAll('color'),sizes=params.getAll('size')
  const match=v=>(!colors.length||colors.includes(v.color))&&(!sizes.length||sizes.includes(v.size))
  return options.find(v=>v.available&&match(v))||options.find(match)||options.find(v=>v.available)||options[0]
}
export function validateLine(p,line){
  if(!p||p.status==='hidden')return 'This item is no longer listed.'
  if(p.status==='sold')return 'This style is sold out.'
  if(!Number.isInteger(line.qty)||line.qty<1||line.qty>99)return 'Choose a quantity from 1 to 99.'
  if(typeof line.size!=='string'||line.size.length>90||/[\u0000-\u001f]/.test(line.size)||typeof line.color!=='string')return 'Check the size and colour.'
  const options=choices(p)
  const openSize=!p.variants?.length&&!p.sizes
  const match=options.findIndex(o=>o.color===line.color&&(openSize||o.size===line.size)&&o.available)
  if(match<0)return 'Select an available colour and size.'
  const variant=p.variants?.[match]
  if(variant&&Number.isInteger(variant.stock)&&line.qty>variant.stock)return 'This quantity is unavailable. Reduce it or ask the store.'
  return ''
}
export function totals(rows,lookup){
  let subtotal=0,savings=0,unpriced=0,count=0
  for(const row of rows){
    const p=lookup(row.id)
    if(!p)continue
    count+=row.qty
    const unit=unitPrice(p)
    if(unit===null)unpriced+=row.qty
    else{
      subtotal+=unit*row.qty
      savings+=(Math.round(+p.price*100)-unit)*row.qty
    }
  }
  return {subtotal,savings,unpriced,count}
}
export function review(data,lines,origin){
  if(!Array.isArray(lines)||!lines.length||lines.length>40)return {error:'Review up to 40 bag entries at a time.'}
  const lookup=id=>data.products.find(p=>p.id===id&&p.status!=='hidden')
  const keys=new Set(),messages=[],issues=[]
  for(const [i,line] of lines.entries()){
    if(!line||typeof line.id!=='string')return {error:'Check your bag.'}
    const p=lookup(line.id),issue=validateLine(p,line)
    if(issue){issues.push('Item '+(i+1)+' · '+issue);continue}
    const key=rowKey(line)
    if(keys.has(key))return {error:'Combine duplicate items before continuing.'}
    keys.add(key)
    const unit=unitPrice(p)
    if(line.unit!==unit){issues.push(p.name+' · Price changed. Refresh before ordering.');continue}
    const selected=[line.color,line.size?'Size '+line.size:!p.sizes&&!p.variants?.length?'Confirm size':'','Qty '+line.qty].filter(Boolean).join(' · ')
    messages.push([(i+1)+'. '+p.name+' ('+itemCode(p)+')',selected,unit===null?'Please confirm price':inr(unit)+' each · '+inr(unit*line.qty),origin+pathFor(p.id)].join('\n'))
  }
  if(issues.length)return {error:issues.join('\n')}
  const summary=totals(lines,lookup)
  const cost=summary.subtotal?'\n\n'+(summary.unpriced?'Priced items':'Subtotal')+' · '+inr(summary.subtotal):''
  const text='Hello Popai Ollur, I would like to order these items.\n\n'+messages.join('\n\n')+cost+'\n\nPlease confirm availability and the final amount.'
  return {text,phone:data.contact.whatsapp,...summary}
}
export function rangeError(data){
  const min=data.get('min'),max=data.get('max')
  if(+min<0||+max<0)return 'Use positive prices.'
  if(min&&max&&+min>+max)return 'Maximum must be at least the minimum.'
  return ''
}
export function matchesFilters(p,data){
  const min=data.get('min'),max=data.get('max'),availability=data.get('available')
  const sizes=data.getAll('size'),colours=data.getAll('color')
  const price=p.offer||p.price
  if(rangeError(data)||(min||max)&&(!price||min&&+price<+min||max&&+price>+max))return false
  if(data.get('new')&&!p.newArrival||data.get('offer')&&!p.offer)return false
  return choices(p).some(v=>(!sizes.length||sizes.includes(v.size))&&(!colours.length||colours.includes(v.color))&&(!availability||v.available===(availability==='yes')))
}
