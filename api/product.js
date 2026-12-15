import {readFile} from 'node:fs/promises'
import {storage} from '../lib/blob.js'
import {productPage} from '../lib/product.js'
const shell=readFile(new URL('../shop/index.html',import.meta.url),'utf8')
export default {async fetch(req){
  return productPage(req,storage,await shell)
}}
