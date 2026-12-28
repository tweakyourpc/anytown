// Prints the park sights for scripts/park-photos.py
import {sightList} from '../src/sights-data.js'
console.log(JSON.stringify(sightList.map(({park,name,at,kind})=>({park,name,at,kind})),null,1))
