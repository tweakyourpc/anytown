// The famous sights of the national parks. One line each:
// park | name | latitude, longitude | kind (sights.js builds it) | sizes in metres | where a visitor stands: compass direction, metres
// The positions are checked against the map by scripts/sights-check.mjs. The sizes are the published ones.
// These are bones: right place, right size, right kind. How far each one is along is told by nobody but its maker.
const table=`
Yellowstone|Old Faithful|44.46046,-110.82814|geyser|high 40 wide 18 every 600 lasts 150|180,75
Yellowstone|Castle Geyser|44.46376,-110.83655|geyser|high 27 wide 14 cone 3.6 every 900 lasts 240|90,55
Yellowstone|Steamboat Geyser|44.72355,-110.70336|geyser|high 60 wide 12 cone 1.4 every 2400 lasts 200|180,50
Yellowstone|Grand Prismatic Spring|44.52506,-110.83819|spring|wide 100|180,78
Yellowstone|Morning Glory Pool|44.47499,-110.84349|spring|wide 9|200,12
Yellowstone|Mammoth Hot Springs|44.96840,-110.70773|terraces|high 14 wide 70|60,70
Yellowstone|Lower Falls|44.71805,-110.49610|falls|high 94 wide 21|60,190
Arches|Landscape Arch|38.79047,-109.60718|arch|span 88 high 23.6 thick 3.4|60,75
Arches|Double Arch|38.69160,-109.54050|doublearch|span 44 high 34 thick 7|130,70
Arches|Balanced Rock|38.70130,-109.56450|balanced|high 39 wide 17|270,75
Arches|Double O Arch|38.79900,-109.62100|arch|span 21 high 14 thick 4|45,40
Canyonlands|Mesa Arch|38.38900,-109.86800|arch|span 27 high 3.4 thick 2.6|270,14
Capitol Reef|Hickman Bridge|38.29130,-111.22500|arch|span 40 high 38 thick 6|135,60
Capitol Reef|Chimney Rock|38.31570,-111.30450|spire|high 90 wide 40 count 1|180,190
Zion|Angels Landing|37.26930,-112.94780|view||0,8
Bryce Canyon|Thor's Hammer|37.62279,-112.16494|hoodoos|high 34 wide 90 count 46|260,85
Yosemite|Yosemite Falls|37.75660,-119.59690|falls|high 290 wide 14|160,420
Yosemite|Bridalveil Fall|37.71670,-119.64650|falls|high 188 wide 12|10,260
Yosemite|Glacier Point|37.73060,-119.57370|view||0,8
Yosemite|Grizzly Giant|37.50330,-119.60100|tree|high 64 wide 8.4|180,30
Sequoia|General Sherman|36.58175,-118.75130|tree|high 83.8 wide 11.1|90,36
Kings Canyon|General Grant|36.74820,-118.97110|tree|high 81.7 wide 12.3|180,36
Redwood|Tall Trees Grove|41.20810,-124.00580|grove|high 105 wide 4.6 count 12|180,24
Lassen Volcanic|Bumpass Hell|40.45790,-121.50140|spring|wide 26|60,34
Death Valley|Zabriskie Point|36.42010,-116.81220|view||90,8
Death Valley|Badwater Basin|36.22990,-116.76740|view||90,8
Joshua Tree|Skull Rock|33.99776,-116.05941|boulders|high 7 wide 24 count 16|0,22
Pinnacles|High Peaks|36.48577,-121.19834|spire|high 55 wide 110 count 9|90,150
Channel Islands|Anacapa Light|34.01570,-119.35970|lighthouse|high 12 wide 5|270,40
Crater Lake|Watchman Lookout|42.94570,-122.16880|cabin|high 5 wide 9 stone 1|90,20
Crater Lake|Phantom Ship|42.92220,-122.06360|spire|high 52 wide 90 count 7|180,260
Mount Rainier|Narada Falls|46.77520,-121.74550|falls|high 51 wide 10|180,75
Olympic|Marymere Falls|48.05000,-123.78900|falls|high 27 wide 3|0,40
Olympic|Hurricane Ridge|47.96920,-123.49850|view||0,8
North Cascades|Diablo Lake Overlook|48.70981,-121.09715|view||180,8
Black Canyon of the Gunnison|Painted Wall View|38.58094,-107.71820|view||180,8
Great Sand Dunes|Dunes Overlook|37.73960,-105.51800|view||150,8
Mesa Verde|Cliff Palace|37.16680,-108.47330|dwelling|high 11 wide 88|270,60
Mesa Verde|Balcony House|37.16170,-108.46470|dwelling|high 7 wide 44|90,34
Rocky Mountain|Alluvial Fan|40.41130,-105.63650|falls|high 30 wide 12|180,60
Glacier|Logan Pass|48.69660,-113.71810|view||90,8
Grand Teton|Chapel of the Transfiguration|43.66013,-110.71537|chapel|high 7 wide 7.5|110,28
Great Basin|Lehman Caves|39.00550,-114.22030|cave|high 3 wide 5|90,18
Grand Canyon|Desert View Watchtower|36.04400,-111.82600|watchtower|high 21 wide 9|200,45
Grand Canyon|Mather Point|36.06170,-112.10770|view||180,8
Petrified Forest|Jasper Forest|34.88847,-109.80754|logs|wide 60 count 34|180,24
Saguaro|Signal Hill|32.29109,-111.20844|boulders|high 5 wide 20 count 22|180,18
Chiricahua|Echo Canyon|32.01190,-109.31540|hoodoos|high 38 wide 130 count 60|180,100
Carlsbad Caverns|Carlsbad Natural Entrance|32.17680,-104.44060|cave|high 15 wide 27|90,44
White Sands|Alkali Flat Trailhead|32.81997,-106.27163|view||90,8
Big Bend|Santa Elena Canyon|29.16849,-103.60411|view||60,8
Guadalupe Mountains|Guadalupe Peak|31.89140,-104.86070|marker|high 1.9|180,7
Indiana Dunes|Mount Baldy|41.70824,-86.92733|view||180,8
Isle Royale|Rock Harbor Light|48.08960,-88.57900|lighthouse|high 15 wide 5|180,34
Voyageurs|Ellsworth Rock Gardens|48.52700,-92.98500|boulders|high 3 wide 40 count 40|180,24
Gateway Arch|The Gateway Arch|38.62466,-90.18477|steelarch|high 192|270,260
Theodore Roosevelt|Maltese Cross Cabin|46.91560,-103.52600|cabin|high 5.4 wide 9|180,18
Cuyahoga Valley|Brandywine Falls|41.27685,-81.53885|falls|high 18 wide 15|340,45
Badlands|Pinnacles Overlook|43.86927,-102.23459|spire|high 32 wide 240 count 26|180,150
Wind Cave|Wind Cave Entrance|43.55650,-103.47800|cave|high 3 wide 4|90,16
Hot Springs|Hot Springs Mountain Tower|34.51160,-93.04490|steeltower|high 66 wide 11|180,60
Biscayne|Boca Chita Lighthouse|25.52390,-80.17520|lighthouse|high 20 wide 7|90,40
Dry Tortugas|Fort Jefferson|24.62830,-82.87320|fort|high 14 wide 250|150,190
Everglades|Shark Valley Tower|25.65608,-80.76643|ramptower|high 14 wide 8|0,50
Mammoth Cave|Historic Entrance|37.18720,-86.10320|cave|high 6 wide 11|300,26
Congaree|Boardwalk Loop|33.82900,-80.82350|grove|high 42 wide 1.6 count 22|0,16
Great Smoky Mountains|Kuwohi Tower|35.56280,-83.49850|ramptower|high 14 wide 9|80,45
Great Smoky Mountains|John Oliver Cabin|35.60850,-83.80000|cabin|high 6 wide 8|180,26
Shenandoah|Dark Hollow Falls|38.52000,-78.42200|falls|high 21 wide 6|90,34
New River Gorge|New River Gorge Bridge|38.06900,-81.08260|steelbridge|high 267 span 518|84,560
New River Gorge|Sandstone Falls|37.75900,-80.90600|falls|high 7 wide 90|0,70
Acadia|Bass Harbor Head Light|44.22248,-68.33787|lighthouse|high 10 wide 4.6|190,30
Acadia|Thunder Hole|44.32090,-68.18880|view||270,8
Denali|Polychrome Overlook|63.53568,-149.83005|view||0,8
Gates of the Arctic|Anaktuvuk Pass View|68.14620,-151.72488|view||0,8
Glacier Bay|Bartlett Cove|58.45500,-135.88500|view||60,8
Kobuk Valley|Kobuk River View|67.08500,-157.86030|view||0,8
Katmai|Brooks Falls|58.55490,-155.79230|falls|high 2.4 wide 60|90,40
Kenai Fjords|Exit Glacier View|60.18014,-149.64536|view||90,8
Lake Clark|Proenneke's Cabin|60.56500,-153.80800|cabin|high 4 wide 5|180,20
Wrangell–St. Elias|Kennecott Mill|61.48650,-142.88800|mill|high 58 wide 44|270,130
Haleakalā|Haleakalā Summit|20.70970,-156.25330|view||270,8
Hawaiʻi Volcanoes|Halemaʻumaʻu|19.40216,-155.28033|lava|wide 260|45,330
Hawaiʻi Volcanoes|Hōlei Sea Arch|19.29511,-155.09866|arch|span 18 high 27 thick 9|250,60
American Samoa|Pola Tai|-14.24400,-170.65400|spire|high 120 wide 60 count 2|200,220
Virgin Islands|Annaberg Windmill|18.36400,-64.72900|windmill|high 11 wide 10|180,34
`
export const sightList=table.trim().split('\n').map(line=>{
  const [park,name,at,kind,sizes,stand]=line.split('|'),[lat,lon]=at.split(',').map(Number),[from,away]=stand.split(',').map(Number),size={}
  const words=sizes.split(' ').filter(Boolean);for(let i=0;i<words.length;i+=2)size[words[i]]=+words[i+1]
  return {park,name,at:[lat,lon],kind,size,from,away}
})
// The spot of the visitor on the globe, for the list of places.
export function visitorAt({at:[lat,lon],from,away}){
  const a=from*Math.PI/180
  return [lat+Math.cos(a)*away/110950,lon+Math.sin(a)*away/(111320*Math.cos(lat*Math.PI/180))]
}
