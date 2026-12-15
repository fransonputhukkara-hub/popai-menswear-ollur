import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {seed} from '../lib/seed.js'
import {defaults,photoKeys} from '../lib/home.js'
import {images,readState} from '../lib/archive.js'
import {validate,visible} from '../lib/validate.js'

test('Existing live and draft homepages inherit the new sections without losing existing edits',async()=>{
  const live=structuredClone(seed)
  for(const key of Object.keys(defaults))delete live.home[key]
  live.home.tagline='My old campaign'
  const draft=structuredClone(live)
  draft.home.title='My draft'
  const {body,tag}=await readState({read:async()=>({body:{live,draft},tag:'abc'})})
  assert.equal(tag,'abc')
  assert.equal(body.live.home.tagline,'My old campaign')
  assert.equal(body.draft.home.title,'My draft')
  assert.equal(body.draft.home.weekendTitle,'Off\nduty')
  assert.equal(body.live.home.motion,'on')
  assert.equal(live.home.motion,undefined)
  assert.deepEqual(validate(live),body.live)
  for(const k of photoKeys)assert.ok(readFileSync('.'+body.live.home[k]).length)
})
test('Editorial images participate in private media rules and motion is optional',()=>{
  const draft=structuredClone(seed)
  const src='/api/cms?image=01234567-1234-1234-1234-0123456789ab.webp'
  draft.home.note2Photo=src;draft.home.motion='off'
  assert.ok(images(visible(validate(draft))).has(src))
  assert.ok(!images(visible(seed)).has(src))
  assert.equal(validate(draft).home.motion,'off')
  draft.home.note2Photo='https://example.com/photo.webp'
  assert.throws(()=>validate(draft))
  draft.home.note2Photo=src;draft.home.motion='bad'
  assert.throws(()=>validate(draft))
})

test('Instagram banner accepts CMS images, can be hidden and preserves archived copy',()=>{
  const draft=structuredClone(seed)
  const src='/api/cms?image=11234567-1234-1234-1234-0123456789ab.webp'
  Object.assign(draft.home,{weekendPhoto:src,weekendTitle:'Weekend',fitTitle:'Saved guide'})
  const saved=validate(draft)
  assert.ok(images(visible(saved)).has(src))
  assert.equal(saved.home.fitTitle,'Saved guide')
  assert.equal(saved.home.weekendTitle,'Weekend')
  draft.home.weekendTitle=''
  assert.equal(validate(draft).home.weekendTitle,'')
  draft.home.weekendPhoto='https://example.com/external.webp'
  assert.throws(()=>validate(draft))
})

test('Older catalogues inherit the Facebook banner independently of Instagram',async()=>{
  const live=structuredClone(seed)
  for(const key of ['facebookTitle','facebookPhoto','facebookLabel'])delete live.home[key]
  live.home.weekendTitle=''
  const {body}=await readState({read:async()=>({body:{live}})})
  assert.equal(body.live.home.facebookTitle,'Street\nstyle')
  assert.equal(body.live.home.weekendTitle,'')
  assert.deepEqual(validate(live),body.live)
  const draft=structuredClone(body.live)
  const src='/api/cms?image=21234567-1234-1234-1234-0123456789ab.webp'
  Object.assign(draft.home,{facebookTitle:'',weekendTitle:'Weekend',facebookPhoto:src})
  const saved=validate(draft)
  assert.equal(saved.home.facebookTitle,'')
  assert.equal(saved.home.weekendTitle,'Weekend')
  assert.ok(images(saved).has(src))
  assert.ok(!images(visible(body.live)).has(src))
  draft.home.facebookPhoto='https://example.com/external.webp'
  assert.throws(()=>validate(draft))
})
