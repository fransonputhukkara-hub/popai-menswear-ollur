import {check} from './validate.js'

export function extend(p,o,image){
  const text=(v,n)=>{check(typeof v==='string'&&v.length<=n,'Check the product details.');return v.trim()}
  const sku=text(p.sku??'',40)
  if(sku)o.sku=sku
  const offer=text(p.offer??'',10)
  if(offer){
    check(/^\d{1,7}(\.\d{1,2})?$/.test(offer)&&+offer>0&&+offer<+o.price,'Enter an offer price lower than the regular price.')
    o.offer=offer
  }
  if(p.featured===true)o.featured=true
  if(p.newArrival===true)o.newArrival=true
  if(p.gallery!==undefined){
    check(Array.isArray(p.gallery)&&p.gallery.length<=7,'Use up to eight photos per style.')
    const sources=new Set([o.src])
    for(const s of p.gallery){check(typeof s==='string'&&s.length<=150,'Invalid image.');image(s);sources.add(s)}
    if(sources.size>1)o.gallery=[...sources].slice(1)
  }
  if(p.variants!==undefined){
    check(Array.isArray(p.variants)&&p.variants.length<=60,'Use up to 60 size and colour combinations.')
    const seen=new Set()
    const rows=p.variants.map(v=>{
      const size=text(v?.size,18),color=text(v?.color,36),stock=v?.stock
      check(size||color,'Enter a size or colour for each variant.')
      const key=JSON.stringify([size,color]).toLowerCase()
      check(!seen.has(key),'Use each size and colour combination only once.')
      seen.add(key)
      check(Number.isInteger(stock)&&stock>=0&&stock<=99999,'Stock must be a whole number between 0 and 99,999.')
      return {size,color,stock}
    })
    if(rows.length)o.variants=rows
  }
  return o
}
export function customerView(p){
  const {variants,...product}=p
  if(variants?.length){
    product.variants=variants.map(({size,color,stock})=>({size,color,available:stock>0&&p.status==='active'}))
    if(!product.variants.some(v=>v.available))product.status='sold'
    product.sizes=[...new Set(product.variants.filter(v=>v.available).map(v=>v.size).filter(Boolean))].join(', ')
  }
  return product
}
