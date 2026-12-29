import test from 'node:test'
import assert from 'node:assert/strict'
import {kindOf,kinds,rank} from '../src/kinds.js'
import {sort} from '../src/locale.js'
import {Batch} from '../src/mesh.js'
import {drawLook} from '../src/styles.js'
import {hasRoom} from '../src/displays.js'
import {brands,brandOf} from '../src/brands.js'

test('Names and map types give the right kind of place',()=>{
  for(const [name,trade,want] of [['Fayette County Circuit Court','public_building','courthouse'],['Atlanta Municipal Court','government','courthouse'],['Manatee County Courthouse','','courthouse'],
    ['City Hall','townhall','cityhall'],['Social Security Administration','government','government'],['The Library','bar','bar'],['Old Courthouse Grill','restaurant','restaurant'],
    ['Court Street Books','books','books'],['AT&T','company','phones'],['Joe’s Barber Shop','','hair'],['Church Street Station','',undefined],['Tennis Court Apartments','',undefined],['Smith & Sons','',undefined],['The UPS Store','post_office','gift'],['Downtown Station','post_office','post'],['City Hall Park','park',undefined],['Museum Parking','parking',undefined]])
    assert.equal(kindOf(name,trade)?.key,want,name)
})
test('A courthouse owns its building even when a café has its corner',()=>{
  assert.ok(rank({name:'County Courthouse',trade:'courthouse'})>rank({name:'Starbucks',trade:'cafe'}))
  assert.ok(rank({name:'Starbucks',trade:'cafe'})>rank({name:'Joe’s',trade:'bar'}))
})
test('Public buildings never become shops, and shops never become public buildings',()=>{
  const cell={age:[1,1,1,1,1],type:[1,1,1,1,1]},b={name:'x',height:7,kind:0,x:0,z:0}
  for(const key of ['courthouse','cityhall','government','police','fire','jail','library','post','school','college','hospital','museum','station','community'])
    assert.ok(/^(civic|federal)$/.test(sort(b,null,600,cell,'midwest',kinds[key])),key)
  for(const key of ['restaurant','clothes','bank','garage','office'])assert.equal(sort(b,null,600,cell,'midwest',kinds[key]),'shop',key)
})
test('Every kind draws a finite front at all distances, in old and new towns, with its name on it once',()=>{
  const uv=[[0,0],[1,0],[1,1],[0,1]]
  for(const kind of Object.values(kinds))for(const era of [0,3])for(const [w,h] of [[8,5.4],[24,12]])for(const lod of [0,1,2]){
    const points=[{x:-w/2,z:-8},{x:w/2,z:-8},{x:w/2,z:8},{x:-w/2,z:8}],written=[]
    const book={window:()=>uv,shop:()=>uv,tile:()=>uv,text:()=>uv,digits(){},write:(...a)=>written.push(a[7])}
    const b={name:'Kind Test',trade:'',height:h,rise:0,points,x:0,z:0,seed:7,shops:[{name:'Kind Test',kind:kind.key,x:0,z:7}]}
    const type=sort(b,null,w*16,{age:[9,1,1,1,1],type:[1,1,1,1,1]},'midwest',kind)
    b.look={type,era,region:'midwest',party:[],face:2,area:w*16,w,d:16,place:kind.key,named:true,yaw:0,room:6,seed:5,street:3,tanks:[]}
    if(type==='church')b.rise=b.look.rise=3
    const f=new Batch();drawLook(f.at(),b,book,lod,{})
    assert.ok(f.pos.length>0&&f.pos.every(Number.isFinite),kind.key+' '+lod)
    if(!lod&&w>20)assert.ok(written.filter(t=>/kind test/i.test(t||'')).length<=2,kind.key+' '+written.join())
  }
})
test('Every window has a drawing',()=>{
  for(const k of Object.values(kinds))assert.ok(hasRoom(k.window)||/^(shop|books|market|drugstore)$/.test(k.window),k.key+' '+k.window)
})
test('Every chain has one entry, a readable sign and a window of its own trade',()=>{
  assert.equal(new Set(brands.map(b=>b.key)).size,brands.length)
  const light=c=>{const [r,g,b]=[1,3,5].map(i=>(parseInt(c.slice(i,i+2),16)/255)**2.2);return .2126*r+.7152*g+.0722*b}
  for(const b of brands){
    const [low,high]=[light(b.ink),light(b.plate||'#f4f1ea')].sort((x,y)=>x-y)
    assert.ok((high+.05)/(low+.05)>2.2,b.key+' can be read')
  }
  for(const [name,brand,kind] of [['McDonald’s','mcdonalds','fastfood'],['T-Mobile','tmobile','phones'],['Metro by T-Mobile','metrotmobile','phones'],['AT&T','att','phones'],["Jimmy John's",'jimmyjohns','fastfood'],
    ['FedEx Office','fedexoffice','gift'],['Potbelly','potbelly','fastfood'],['76','seventysix','fuel'],['Walgreens','walgreens','pharmacy']]){
    assert.equal(brandOf(name)?.key,brand);assert.equal(kindOf(name,'')?.key,kind,name)
  }
  assert.equal(kindOf('Ross Avenue Church','')?.key,'church');assert.equal(kindOf('Target','')?.key,'grocery')
  assert.ok(brandOf('State Farm').tenant&&!brandOf('Walmart').tenant)
  for(const name of ['Ross Avenue Church','Regions of Art','National Museum','Citizens Advice','Applewood Grill'])assert.ok(!['regions','citizens','apple','national'].includes(brandOf(name)?.key),name)
})
