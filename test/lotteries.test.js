import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {lotteryAt} from '../src/lotteries.js'
import {localeOf,readHomes} from '../src/locale.js'

const homes=readFileSync('maps/us-homes.bin')
readHomes(homes.buffer.slice(homes.byteOffset,homes.byteOffset+homes.length))
const sells=(lat,lon,country)=>{
  const world={lat,lon,country}
  world.locale=localeOf(world)
  return lotteryAt(world,{x:0,z:0})
}
test('Jackpot boards stand only where both games are sold',()=>{
  const us='United States'
  for(const [name,lat,lon] of [['Manhattan',40.758,-73.9855],['Washington',38.8895,-77.0353],['Miami Beach',25.79,-80.13],['Key West',24.555,-81.78],
    ['Galveston',29.29,-94.79],['South Lake Tahoe',38.945,-119.97]])assert.equal(sells(lat,lon,us),true,name)
  for(const [name,lat,lon] of [['Mobile',30.69,-88.04],['Anchorage',61.2,-149.9],['Honolulu',21.3,-157.85],['Las Vegas',36.17,-115.14],['Salt Lake City',40.76,-111.89]]){
    assert.equal(sells(lat,lon,us),false,name)
    assert.equal(sells(lat,lon),false,name)
  }
  for(const [name,lat,lon,country] of [['Sydney',-33.857,151.215,'Australia'],['Paris',48.858,2.294,'France'],['Toronto',43.65,-79.38,'Canada'],
    ['Windsor',42.314,-83.037,'Canada'],['Tijuana',32.53,-117.03,'Mexico'],['San Juan',18.46,-66.1,'Puerto Rico']])assert.equal(sells(lat,lon,country),false,name)
  for(const [name,lat,lon] of [['Sydney',-33.857,151.215],['Niagara Falls, Ontario',43.085,-79.085]])assert.equal(sells(lat,lon),false,name)
})
