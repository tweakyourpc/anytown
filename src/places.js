import {sightList,visitorAt} from './sights-data.js'
import {progress,sights} from './sights.js'
// The catalog behind "Places to explore". To add a place, add a line: PLACES.md says how.
// Each line: region | kind | state | name | latitude, longitude of the arrival point (a road
// with a view) | how far along it is | English Wikipedia article | a note, if one is needed.
// The stars only compare places with each other. None of them is finished: PLACES.md says what they mean.
export const regions=['Pacific Coast','Rocky Mountains','Southwest','Midwest & Plains','South','Northeast','Alaska','Hawaii & islands']
export const kinds={park:'National parks',sight:'Sights in national parks',landmark:'Landmarks & buildings',water:'Water & coast',town:'Towns'}
export const stages=['Early version','Taking shape','Most detailed so far']
const zones={A:'America/Anchorage',P:'America/Los_Angeles',M:'America/Denver',Z:'America/Phoenix',C:'America/Chicago',E:'America/New_York',H:'Pacific/Honolulu',S:'Pacific/Pago_Pago',V:'America/St_Thomas'}
const np=' National Park'
const table=`
0|park|P|California|Channel Islands|34.2486,-119.2667||${np}|No bridge goes there. You start at the visitor center in Ventura Harbor.
0|park|P|California|Death Valley|36.4205,-116.8118||${np}|
0|park|P|California|Joshua Tree|34.0128,-116.1680||${np}|
0|park|P|California|Kings Canyon|36.7470,-118.9730||${np}|
0|park|P|California|Lassen Volcanic|40.4750,-121.5060||${np}|
0|park|P|California|Pinnacles|36.4935,-121.1465||${np}|
0|park|P|California|Redwood|41.3647,-124.0230|*|Redwood National and State Parks|
0|park|P|California|Sequoia|36.5647,-118.7727||${np}|
0|park|P|California|Yosemite|37.7415,-119.5925|*|${np}|
0|park|P|Oregon|Crater Lake|42.9104,-122.1420|*|${np}|
0|park|P|Washington|Mount Rainier|46.7860,-121.7350|*|${np}|
0|park|P|Washington|North Cascades|48.7105,-121.1000||${np}|
0|park|P|Washington|Olympic|47.9692,-123.4985||${np}|
1|park|M|Colorado|Black Canyon of the Gunnison|38.5550,-107.6866||${np}|
1|park|M|Colorado|Great Sand Dunes|37.7396,-105.5180||Great Sand Dunes National Park and Preserve|
1|park|M|Colorado|Mesa Verde|37.1690,-108.4730||${np}|
1|park|M|Colorado|Rocky Mountain|40.3900,-105.6860||${np}|
1|park|M|Montana|Glacier|48.6960,-113.7180||Glacier National Park (U.S.)|
1|park|M|Wyoming|Grand Teton|43.7522,-110.7220||${np}|
1|park|M|Wyoming|Yellowstone|44.4590,-110.8300||${np}|Forests, hills and lodges are there. The geysers are still to be made.
1|park|P|Nevada|Great Basin|39.0055,-114.2200||${np}|
2|park|Z|Arizona|Grand Canyon|36.0590,-112.1090|*|${np}|
2|park|Z|Arizona|Petrified Forest|35.0838,-109.7890||${np}|
2|park|Z|Arizona|Saguaro|32.2545,-111.1970|*|${np}|
2|park|Z|Arizona|Chiricahua|32.0057,-109.3567||${np}|
2|park|M|New Mexico|Carlsbad Caverns|32.1753,-104.4439||${np}|
2|park|M|New Mexico|White Sands|32.8130,-106.2650||${np}|
2|park|M|Utah|Arches|38.7010,-109.5650||${np}|Delicate Arch stands. The other arches are still to be made.
2|park|M|Utah|Bryce Canyon|37.6230,-112.1660||${np}|
2|park|M|Utah|Canyonlands|38.3895,-109.8680||${np}|
2|park|M|Utah|Capitol Reef|38.2880,-111.2440||${np}|
2|park|M|Utah|Zion|37.2514,-112.9570|*|${np}|
2|park|C|Texas|Big Bend|29.2700,-103.3005||${np}|
2|park|M|Texas|Guadalupe Mountains|31.8935,-104.8220||${np}|
3|park|C|Indiana|Indiana Dunes|41.6600,-87.0630||${np}|
3|park|E|Michigan|Isle Royale|47.1230,-88.5660||${np}|An island without roads. You start at its visitor center in Houghton.
3|park|C|Minnesota|Voyageurs|48.5840,-93.1610||${np}|
3|park|C|Missouri|Gateway Arch|38.6255,-90.1893||${np}|The Arch itself is still to be made.
3|park|M|North Dakota|Theodore Roosevelt|46.9520,-103.5050||${np}|
3|park|E|Ohio|Cuyahoga Valley|41.2765,-81.5400||${np}|
3|park|M|South Dakota|Badlands|43.7460,-101.9590||${np}|
3|park|M|South Dakota|Wind Cave|43.5564,-103.4787||${np}|
4|park|C|Arkansas|Hot Springs|34.5136,-93.0536||${np}|
4|park|E|Florida|Biscayne|25.4640,-80.3350||${np}|Nearly all of it is water. Take a boat from the shore.
4|park|E|Florida|Dry Tortugas|24.5595,-81.8050||${np}|A fort far out at sea. You start in Key West, where the ferry leaves.
4|park|E|Florida|Everglades|25.3828,-80.6097||${np}|
4|park|C|Kentucky|Mammoth Cave|37.1869,-86.1011||${np}|
4|park|E|South Carolina|Congaree|33.8295,-80.8235||${np}|
4|park|E|Tennessee|Great Smoky Mountains|35.6112,-83.4249|*|${np}|
4|park|E|Virginia|Shenandoah|38.5222,-78.4369||${np}|
4|park|E|West Virginia|New River Gorge|38.0700,-81.0770||New River Gorge National Park and Preserve|
5|park|E|Maine|Acadia|44.3520,-68.2260||${np}|
6|park|A|Alaska|Denali|63.7300,-148.9150||Denali National Park and Preserve|
6|park|A|Alaska|Gates of the Arctic|68.1431,-151.7336||Gates of the Arctic National Park and Preserve|No road leads there. You start in Anaktuvuk Pass, the village inside the park.
6|park|A|Alaska|Glacier Bay|58.4550,-135.8820||Glacier Bay National Park and Preserve|
6|park|A|Alaska|Katmai|58.5561,-155.7789||Katmai National Park and Preserve|
6|park|A|Alaska|Kenai Fjords|60.1880,-149.6310||${np}|
6|park|A|Alaska|Kobuk Valley|67.0850,-157.8603||${np}|No road leads there. You start in Ambler, just east of the park.
6|park|A|Alaska|Lake Clark|60.2025,-154.3130||Lake Clark National Park and Preserve|No road leads there. You start in Port Alsworth, on the lake.
6|park|A|Alaska|Wrangell–St. Elias|61.4860,-142.8880||Wrangell–St. Elias National Park and Preserve|
7|park|H|Hawaii|Haleakalā|20.7140,-156.2510||${np}|
7|park|H|Hawaii|Hawaiʻi Volcanoes|19.4290,-155.2570||${np}|
7|park|S|American Samoa|American Samoa|-14.2510,-170.6700||National Park of American Samoa|
7|park|V|U.S. Virgin Islands|Virgin Islands|18.3520,-64.7700||${np}|
2|landmark|M|Utah|Delicate Arch|38.74373,-109.49963|*|=|You start on foot, where the trail ends. Your car waits on the nearest road.
0|landmark|P|California|Golden Gate Bridge|37.8199,-122.4783|**|=|
0|landmark|E|Florida|Sunshine Skyway Bridge|27.6352,-82.6672|**|=|Lit from below after dark, in the colors of the season.
0|water|P|Oregon|Horsetail Falls|site:horsetail|*|=|
0|water|P|Oregon|Stonefield Beach|site:stonefield|*||
0|water|P|Oregon|Thor's Well|site:thors-well|*|=|
0|water|P|Oregon|Otter Rock tide pools|site:otter-rock|*|Otter Rock, Oregon|
0|town|P|California|San Francisco hills|37.8021,-122.4187|*|Lombard Street (San Francisco)|
3|water|C|Minnesota|Minnehaha Falls|site:minnehaha|*|Minnehaha Park (Minneapolis)|
3|water|C|South Dakota|Falls Park, Sioux Falls|falls|*|Falls Park|
3|landmark|M|South Dakota|Mount Rushmore|43.8767,-103.4560||=|The road and the forest are there. The four faces are still to be made.
3|town|C|Iowa|Anytown|home|**||
3|town|C|Iowa|Tipton|map:tipton|*|Tipton, Iowa|
4|town|E|Florida|Sarasota|27.3364,-82.5307|*|Sarasota, Florida|
4|water|E|Florida|Key West harbor|24.5571,-81.8069|*|Mallory Square|
5|landmark|E|Washington, DC|National Mall|map:washington|**|=|
5|landmark|E|Washington, DC|Vietnam Veterans Memorial|wall|**|=|
5|landmark|E|Washington, DC|Washington Metro|metro|*|=|
5|landmark|E|New York|Times Square|40.7580,-73.9855|**|=|
5|landmark|E|New York|Statue of Liberty|40.6892,-74.0445|**|=|
5|landmark|E|New York|Brooklyn Bridge|40.7057,-73.9964|*|=|An early version from the bridge kit: towers, cables and hangers at their published sizes. The roadway, stonework and lights come next.
5|landmark|E|New York|Manhattan Bridge|40.7070,-73.9905|*|=|An early version from the bridge kit: towers, cables and hangers at their published sizes. The roadway, stonework and lights come next.
5|landmark|E|New York|George Washington Bridge|40.8517,-73.9527|*|=|An early version from the bridge kit: towers, cables and hangers at their published sizes. The roadway, stonework and lights come next.
5|landmark|E|New York|Verrazzano-Narrows Bridge|40.6064,-74.0456|*|=|An early version from the bridge kit: towers, cables and hangers at their published sizes. The roadway, stonework and lights come next.
3|landmark|E|Michigan|Mackinac Bridge|45.8171,-84.7278|*|=|An early version from the bridge kit: towers, cables and hangers at their published sizes. The roadway, stonework and lights come next.
5|landmark|E|New York|The Oculus|40.7113,-74.0110|*|World Trade Center station (PATH)|
5|water|E|New York|Niagara Falls|site:niagara||=|The falling water does not look right yet. It is being rebuilt, with mist and boat tours.
`
// Every park sight of sights-data.js is a place too. It takes the state and the time zone of its park.
const lines=table.trim().split('\n'),sightLines=sightList.map(s=>{
  const [region,,zone,state]=lines.map(l=>l.split('|')).find(l=>l[1]==='park'&&l[4]===s.park)
  return [region,'sight',zone,state,s.name,visitorAt(s).map(v=>v.toFixed(5)).join(','),'','','In '+s.park+np+'.'].join('|')
})
export const places=[...lines,...sightLines].map(line=>{
  const [region,kind,zone,state,name,at,stars,wiki,note]=line.split('|'),spot=/^(-?[\d.]+),(-?[\d.]+)$/.exec(at)
  // A sight tells how far it is by itself. A park takes shape with its first model and leads with all of them.
  const own=sights.filter(s=>kind==='sight'?s.name===name:kind==='park'&&s.park===name),made=own.filter(s=>/phase[23]/.test(s.far)).length
  const stage=Math.max(stars.length,made&&kind==='park'&&made===own.length&&made>1?2:made?1:0)
  return {name:name+(kind==='park'&&!/National/.test(name)?np:''),short:name,region:regions[region],kind,state,zone:zones[zone],stage,label:kind==='sight'?progress[own[0].far].label:stages[stage],note,
    wikipedia:wiki&&'en:'+(wiki==='='?name:wiki===np?name+np:wiki),...(spot?{lat:+spot[1],lon:+spot[2]}:{open:at})}
}).sort((a,b)=>a.short.localeCompare(b.short))
// What the map loader needs to know about a place.
export const metaOf=p=>({name:p.name+(p.state===p.short?'':', '+p.state),lat:p.lat,lon:p.lon,zone:p.zone,region:p.state,country:'United States',nation:'us',...(p.kind==='park'&&{park:p.name})})

export const repository='https://github.com/tweakyourpc/anytown'
export const guideUrl=repository+'/blob/main/PLACES.md'
// A form on GitHub with the place already filled in.
export const suggestUrl=(fields={})=>repository+'/issues/new?'+new URLSearchParams({template:'place.yml',...fields})
