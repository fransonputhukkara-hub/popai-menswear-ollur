import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import test from 'node:test'
import {seed} from '../lib/seed.js'
const source=readFileSync('admin/transfer.js','utf8')
const {csvCell,csvRows,mergeCSV}=runInNewContext(source+'\n;({csvCell,csvRows,mergeCSV})',{structuredClone,crypto:{randomUUID}})
test('CSV import matches IDs, adds SKUs and retains other products and quoted descriptions',()=>{
  const known=new Set(seed.products.map(p=>p.src))
  const data='\uFEFFid,sku,name,group,src,desc\r\nmidnight,XX,Test,Checks,/assets/midnight.jpg,"A, ""shirt"""\r\n,XY,Test shirt,Denim,/assets/wash.jpg,"New\nitem"'
  const {draft,added,changed}=mergeCSV(data,seed,known)
  assert.equal(added,1);assert.equal(changed,1)
  assert.equal(draft.products.length,10)
  assert.equal(draft.products[0].desc,'A, "shirt"')
  assert.equal(draft.products[9].desc,'New\nitem')
  assert.equal(draft.products[9].status,'hidden')
  assert.equal(seed.products.length,9)
  assert.throws(()=>mergeCSV(data,seed,new Set()))
  assert.throws(()=>mergeCSV('id,sku\nmidnight,A\nmidnight,B',seed,known))
  assert.equal(csvRows(csvCell('=1+2'))[0][0],"'=1+2")
})
