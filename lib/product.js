import {readState} from './archive.js'
import {visible} from './validate.js'
import {pathFor,inr,unitPrice} from '../orders.js'
const esc=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
export async function productPage(req,store,shell){
  const url=new URL(req.url)
  const id=url.searchParams.get('id')||url.pathname.split('/').filter(Boolean).pop()
  const draft=url.searchParams.get('preview')==='1'
  const safeId=/^[a-z0-9-]{1,50}$/.test(id||'')
  const data=draft||!safeId?null:visible((await readState(store)).body.live)
  const p=data?.products.find(item=>item.id===id)
  const heading=p?p.name:draft?'Draft preview':'Style unavailable'
  const title=esc(heading+' — POPAI Menswear, Ollur')
  const description=esc(p?[p.color,p.price?inr(unitPrice(p)):'',p.desc].filter(Boolean).join(' · ').slice(0,240):'Explore Popai Menswear in Ollur.')
  const canonical=esc(url.origin+pathFor(id||''))
  const head=`<title>${title}</title>
<meta name="description" content="${description}">
${p?`<link rel="canonical" href="${canonical}">
<meta property="og:type" content="product">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${esc(new URL(p.src,url.origin).href)}">
<meta property="og:image:alt" content="${esc(p.name)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" as="image" href="${esc(p.src)}">`:'<meta name="robots" content="noindex">'}`
  const fallback=p?`<div class="productLayout"><img class="detail" src="${esc(p.src)}" alt="${esc(p.name)}"><div class="productCopy"><h1>${esc(p.name)}</h1><p>${esc(p.desc)}</p><a class="line" href="/shop/">Shop all</a></div></div>`:draft?'<p>Opening preview…</p>':'<h1>Style unavailable</h1><p>This item is no longer listed.</p><a class="line" href="/shop/">Shop the collection</a>'
  const main=`<main id="main" class="collection productPage" data-id="${safeId?id:''}">${fallback}</main>`
  const html=shell.replace(/<title>[\s\S]*?<meta name="description"[^>]*>/,()=>head)
    .replace('data-page="shop"','data-page="product"')
    .replace(/<main id="main">[\s\S]*?<\/main>/,()=>main)
    .replace('</body>',()=>data?'<script id="catalogueData" type="application/json">'+JSON.stringify(data).replaceAll('<','\\u003c')+'</script></body>':'</body>')
  return new Response(html,{status:p||draft?200:404,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store'}})
}
