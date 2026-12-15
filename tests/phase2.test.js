import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {seed} from '../lib/seed.js'
import {visible} from '../lib/validate.js'
import {productPage} from '../lib/product.js'
import {orderHandler} from '../lib/order.js'
import {choices,preferredChoice,review,matchesFilters,unitPrice,listedSizes} from '../orders.js'
const shell=readFileSync('shop/index.html','utf8')
const origin='https://shop.example'
function fixture(){
  const live=structuredClone(seed),p=live.products[0]
  Object.assign(p,{price:'1249.75',offer:'999.50',sku:'SH-23',variants:[
    {size:'S',color:'Black',stock:2},{size:'M',color:'Black',stock:0},{size:'L',color:'Blue',stock:3}
  ]})
  live.products[3].status='hidden'
  const draft=structuredClone(live);draft.products[0].name='Private test draft'
  const store={read:async()=>({body:{live,draft}})}
  const row={id:p.id,qty:2,size:'S',color:'Black',unit:unitPrice(p)}
  return {p,row,store,live}
}
test('Product pages have distinct metadata, public data only, and safe markup',async()=>{
  const {p,store,live}=fixture()
  p.desc='</script><script>bad()</script>'
  const page=await productPage(new Request(origin+'/api/product?id=midnight'),store,shell)
  assert.equal(page.status,200)
  const html=await page.text()
  assert.match(html,/data-page="product"/)
  assert.match(html,/canonical" href="https:\/\/shop.example\/product\/midnight"/)
  assert.match(html,/og:image" content="https:\/\/shop.example\/assets\/midnight.jpg"/)
  assert.ok(html.includes(p.name))
  assert.ok(!html.includes(live.products[3].name))
  assert.doesNotMatch(html,/"stock":|Private test draft|<script>bad/)
  assert.equal((await productPage(new Request(origin+'/product/wine'),store,shell)).status,404)
  const preview=await (await productPage(new Request(origin+'/product/midnight?preview=1'),store,shell)).text()
  assert.doesNotMatch(preview,/catalogueData|Private test draft/)
})
test('Multiple filters must match a single option, at its current selling price',()=>{
  const {live}=fixture(),p=visible(live).products[0]
  const match=q=>matchesFilters(p,new URLSearchParams(q))
  assert.ok(match('size=S&color=Blue&color=Black&available=yes&offer=1&max=1000'))
  assert.ok(!match('size=S&color=Blue'))
  assert.ok(!match('size=M&color=Black&available=yes'))
  assert.ok(match('size=M&color=Black&available=no'))
  assert.ok(!match('min=1100'))
  assert.ok(!match('max=1000&min=1100'))
  assert.ok(!matchesFilters(live.products[2],new URLSearchParams('max=2000')))
  assert.deepEqual(listedSizes('S, M, L / XL'),['S','M','L','XL'])
  assert.equal(choices(p)[1].available,false)
  const selected=preferredChoice(choices(p),new URLSearchParams('size=L&color=Blue'))
  assert.equal(selected.color,'Blue')
  assert.equal(selected.size,'L')
})
test('Combined order includes SKU, size, colour, quantities, discounts, quoted styles and public URLs',()=>{
  const {live,row}=fixture(),other=live.products[1]
  const request=review(live,[row,{...row,color:'Blue',size:'L',qty:1},{id:other.id,qty:1,color:other.color,size:'XL',unit:null}],origin)
  assert.equal(request.subtotal,299850)
  assert.equal(request.savings,75075)
  assert.equal(request.unpriced,1)
  assert.equal(request.count,4)
  assert.equal(request.phone,live.contact.whatsapp)
  assert.match(request.text,/SH-23/)
  assert.match(request.text,/Black · Size S · Qty 2/)
  assert.match(request.text,/Blue · Size L · Qty 1/)
  assert.match(request.text,/Please confirm price/)
  assert.match(request.text,/https:\/\/shop.example\/product\/midnight/)
})
test('Review rejects overselling, sold-out sizes, stale prices, duplicate rows and hidden products',async()=>{
  const {store,row,live}=fixture()
  const send=lines=>orderHandler(store)(new Request(origin+'/api/order',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({lines})}))
  assert.equal((await send([row])).status,200)
  for(const patch of [{qty:0},{qty:3},{qty:1.5},{size:'M'},{size:'XXL'},{color:'Red'},{unit:0},{id:'wine'},{id:'missing'}]){
    assert.equal((await send([{...row,...patch}])).status,409)
  }
  assert.equal((await send([row,row])).status,409)
  assert.equal(live.products[0].variants[0].stock,2)
  live.products[0].status='sold'
  assert.equal((await send([row])).status,409)
})
