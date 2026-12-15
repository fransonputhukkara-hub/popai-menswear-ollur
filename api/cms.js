import {handler} from '../lib/cms.js'
import {storage} from '../lib/blob.js'
export default {fetch:handler(storage,process.env)}
