import {defaults} from './home.js'
const items = [
  ['midnight','Midnight Check Shirt','Checks','Black and white','DgiN9KxTh2X','A fine check with small star details and a button-down collar.'],
  ['wash','Washed Denim Shirt','Denim','Vintage blue','DgXrNiOSgy2','Faded blue denim with contrast stitching and whiskering at the sleeves.'],
  ['ivory','Micro Floral Shirt','Prints','Ivory','DgR0ve0xnXf','Tiny coloured flowers on a textured white shirt with a pointed collar.'],
  ['wine','Burgundy Plaid Shirt','Checks','Burgundy','DgPLORlka_G','A deep red plaid with a button-down collar and a small embroidered chest detail.'],
  ['sand','Sunlit Check Shirt','Checks','Yellow and grey','DgiOMPgTHrp','A pale grey check with warm yellow lines and small star details.'],
  ['indigo','Floral Denim Shirt','Denim','Indigo','DgRiOEVEZbx','Light floral motifs sit on both sides of a dark blue button-down.'],
  ['sage','Sage Check Shirt','Checks','Sage and white','DgPKwDNkRW2','Large green and white checks with a single chest pocket.'],
  ['daisies','Daisy Band Collar Shirt','Prints','Burnt orange','DgZluSnRXp0','A short button placket and white daisy motifs on a bright orange base.'],
  ['rose','Rose Plaid Shirt','Checks','Dusty rose','DgPdW0ZxZXl','Blended rose and grey checks on a light button-front shirt.']
].map(([id,name,group,color,post,desc])=>({id,name,group,color,desc,src:'/assets/'+id+'.jpg',url:'https://www.instagram.com/popaifashion/p/'+post+'/'}))

export const seed={
  products:items.map(p=>({...p,price:'',sizes:'',status:'active'})),
  groups:[
    {id:'checks',name:'Checks',summary:'From fine lines to bold plaids.',src:''},
    {id:'denim',name:'Denim',summary:'Faded blues and deep indigo.',src:''},
    {id:'prints',name:'Prints',summary:'Small motifs and bright florals.',src:''}
  ],
  home:{...defaults,tagline:'Menswear\nin motion',season:'New\ncollection',year:'2026',hero:'/assets/campaign.webp',
    action:'Shop now',label:'New season',title:'Fresh\ncuts',copy:'See what’s new at\nour Ollur store.',banner:'/assets/portrait.webp',cta:'Explore collection'},
  contact:{location:'Ollur, Thrissur',title:'Visit Popai',address:'Ramus Shopping Mall\nNear Ollur Corporation Office\nOllur, Thrissur, Kerala 680306',phone:'+91 96569 64088',whatsapp:'919656964088',email:'popaifashion@gmail.com',directions:'https://www.google.com/maps/dir/?api=1&destination=Popai+Ollur+Thrissur&destination_place_id=ChIJRQ9DRkfwpzsRwh4JfPZx9zM',listing:'https://share.google/xQSky90Sut6IY4eeK',instagram:'https://www.instagram.com/popaifashion/?hl=en',facebook:'https://www.facebook.com/popaifashion/',hours:'',photo:'/assets/portrait.webp'}
}
