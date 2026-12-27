// Which country a place is in. A map without the answer (typed coordinates, a border just
// crossed) is looked up by the map worker; until then a place counts as American only if
// it lies inside a state.
import {stateAt} from './plates.js'

export const american=world=>world.country?/United States/.test(world.country):!world.osm||!Number.isFinite(world.lat)||!!stateAt(world.lat,world.lon)
export const flagOf=world=>american(world)?'us':/^[a-z]{2}$/.test(world.nation)?world.nation:null
