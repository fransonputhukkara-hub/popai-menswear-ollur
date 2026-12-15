import {storage} from '../lib/blob.js'
import {orderHandler} from '../lib/order.js'
export default {fetch:orderHandler(storage)}
