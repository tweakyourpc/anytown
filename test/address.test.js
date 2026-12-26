import test from 'node:test'
import assert from 'node:assert/strict'
import {addressOf,recordedAddress,streetOf} from '../src/address.js'
import {buildingAlongRay} from '../src/instruments.js'
import {Grid,bounds} from '../src/math.js'
import {position} from '../src/geography.js'

const box=(x,z,extra={})=>{const points=[[-5,-5],[5,-5],[5,5],[-5,5]].map(([a,b])=>({x:x+a,z:z+b}));return {points,...bounds(points),height:8,kind:1,name:'',...extra}}
// Oak Street runs west to east, First Avenue crosses it at x=0.
function town(addresses,buildings=[]){
  const streets=new Grid(32),road=(name,a,b)=>streets.add({name,kind:'residential',width:8,a,b,len:400},bounds([a,b]))
  road('Oak Street',{x:-200,z:0},{x:200,z:0});road('First Avenue',{x:0,z:-200},{x:0,z:200})
  return {streets,buildings,props:[],addresses:addresses.map(([number,x,z])=>({number:String(number),x,z}))}
}
const neighbors=[[108,30,18],[112,45,18],[116,60,18],[120,75,18],[909,18,40],[913,18,55],[917,18,70],[921,18,85]]
test('A corner house belongs to the street its number counts along with',()=>{
  const w=town([...neighbors,[104,18,18],[905,18,19]])
  assert.equal(streetOf(w,{x:18,z:18},104),'Oak Street')
  assert.equal(streetOf(w,{x:18,z:19},905),'First Avenue')
})
test('An address reads like an envelope, with a range for several doors',()=>{
  const one=box(45,18),two=box(60,18),none=box(100,18),w=town([[112,45,18],[116,58,18],[118,62,18]],[one,two,none])
  assert.equal(addressOf(w,one).text,'112 Oak Street')
  assert.equal(addressOf(w,two).text,'116–118 Oak Street')
  assert.deepEqual(addressOf(w,none),{number:'',street:'Oak Street',text:'Oak Street',sure:false})
})
test('A click finds the building on its own hill, its roof from above, and nothing through the ground',()=>{
  const near=box(0,40),far=box(0,90),w={buildings:[far,near],props:[],relief:(x,z)=>z*.5}
  const toward=(from,to)=>{const v=[to.x-from.x,to.y-from.y,to.z-from.z],n=Math.hypot(...v);return v.map(k=>k/n)}
  const eye={x:0,y:3,z:0}
  assert.equal(buildingAlongRay(w,eye,toward(eye,{x:0,y:24,z:35})),near)
  const up={x:0,y:30,z:0}
  assert.equal(buildingAlongRay(w,up,toward(up,{x:0,y:50,z:85})),far,'above the first roof')
  assert.equal(buildingAlongRay(w,eye,toward(eye,{x:0,y:3,z:20})),null,'into the slope')
  const high={x:0,y:200,z:39.9}
  assert.equal(buildingAlongRay(w,high,toward(high,{x:0,y:28,z:40})),near,'straight down on the roof')
})
test('The recorded address of the clicked building replaces the estimate, and is asked for once',async()=>{
  const b=box(45,18),w={...town([[112,45,18]],[b]),projection:{scale:2000,ox:4000,oy:6000}}
  const reply=(p,house_number,road)=>{const {lat,lon}=position(w,p);return {lat:String(lat),lon:String(lon),address:{house_number,road,postcode:'50010'}}}
  let calls=0,answer=reply(b,'112','Elm Street')
  const get=async()=>{calls++;return {ok:true,json:async()=>answer}}
  assert.equal((await recordedAddress(w,b,get)).text,'112 Elm Street')
  await recordedAddress(w,b,get);assert.equal(calls,1);assert.equal(addressOf(w,b).text,'112 Elm Street');assert.equal(addressOf(w,b).zip,'50010')
  const other=box(80,18)
  assert.equal(await recordedAddress(w,other,get),null,'the house next door is not this one')
  await recordedAddress(w,other,get);assert.equal(calls,2)
})
test('A busy address service falls back to the next, then to the estimate',async()=>{
  const b=box(45,18),w={...town([[112,45,18]],[b]),projection:{scale:2000,ox:4000,oy:6000}},{lat,lon}=position(w,b)
  assert.equal(await recordedAddress(w,b,async()=>({ok:false})),null)
  const get=async url=>{if(url.includes('nominatim'))throw Error('busy');return {ok:true,json:async()=>({features:[{properties:{housenumber:'112',street:'Elm Street'},geometry:{coordinates:[lon,lat]}}]})}}
  assert.equal((await recordedAddress(w,b,get)).text,'112 Elm Street')
})
