/* global __LOTTERY_SNAPSHOT__ */
import {stateCodeAt} from './gasprices.js'
import {position} from './geography.js'

const SNAPSHOT=typeof __LOTTERY_SNAPSHOT__!=='undefined'?__LOTTERY_SNAPSHOT__:{powerball:60000000,mega:70000000,date:'2026-12-18'}
export const jackpots={powerball:SNAPSHOT.powerball||null,mega:SNAPSHOT.mega||null,date:SNAPSHOT.date||null}
// Both national games are sold in every state except AL, AK, HI, NV and UT.
// A place we cannot put in a state, such as anywhere abroad, sells neither.
const without=['AL','AK','HI','NV','UT'],withoutFips=[1,2,15,32,49]
export const lotteryState=code=>!!code&&!without.includes(code)
export function lotteryAt(world,p){
  const home=world.country&&/United States/.test(world.country)
  if(world.country&&!home)return false
  const {lat,lon}=position(world,p),code=stateCodeAt(lat,lon)
  if(code)return lotteryState(code)
  // The state outlines are coarse and miss some islands, such as Key West.
  // There the nearest Census tract decides, if the place is known to be American.
  const tract=home&&world.locale?.known?world.locale.at(p).state:0
  return !!tract&&!withoutFips.includes(tract)
}
async function fetchJson(url,opts){
  const r=await fetch(url,opts)
  if(!r.ok)throw new Error('jackpots '+r.status)
  return r.json()
}
async function powerballLive(){
  const direct='https://nylottery.ny.gov/nyl-api/games/powerball/draws'
  for(const u of [direct,`https://api.allorigins.win/raw?url=${encodeURIComponent(direct)}`]){
    try{
      const d=await fetchJson(u)
      const up=d?.data?.draws?.find(x=>x.estimatedJackpot>0)
      if(up)return up.estimatedJackpot
    }catch{}
  }
  return null
}
async function megaLive(){
  try{
    const d=await fetchJson('/api/jackpots')
    if(d?.mega)return d.mega
  }catch{}
  try{
    const r=await fetch('https://megamillions.com/cmspages/utilservice.asmx/GetLatestDrawData',
      {method:'POST',headers:{'Content-Type':'text/plain',Accept:'application/json'}})
    if(!r.ok)throw new Error('mega '+r.status)
    const j=JSON.parse((await r.json()).d)
    return j?.Jackpot?.NextPrizePool||null
  }catch{return null}
}
function apply(d){
  if(d.powerball)jackpots.powerball=d.powerball
  if(d.mega)jackpots.mega=d.mega
  if(d.date)jackpots.date=d.date
}
export async function loadJackpots(){
  const KEY='anytown-jackpots'
  try{
    const raw=localStorage.getItem(KEY)
    if(raw){const c=JSON.parse(raw);if(Date.now()-c.t<6*3600e3){apply(c);return false}}
  }catch{}
  let pb=null,me=null
  try{
    const d=await fetchJson('/api/jackpots')
    pb=d?.powerball||null;me=d?.mega||null
  }catch{}
  const [p,m]=await Promise.allSettled([pb?Promise.resolve(pb):powerballLive(),me?Promise.resolve(me):megaLive()])
  const data={t:Date.now(),date:new Date().toISOString().slice(0,10),
    powerball:p.status==='fulfilled'?p.value:null,mega:m.status==='fulfilled'?m.value:null}
  if(!data.powerball&&!data.mega)return false
  apply(data)
  try{localStorage.setItem(KEY,JSON.stringify(data))}catch{}
  return true
}
