// Real harbors by what they are used for. The map says where water is, not which ships call there,
// so a ship appears only close to a place of its own kind. Positions are the middle of the harbor.
//   cargo  big freighters and the tugs that turn them      cruise  ocean cruise ships, with the months of the season
//   ferry  passenger ferries that cross the harbor          beach   resorts where parasail boats go out
//   drift  rivers known for float fishing                   swamp   airboat country
const table=`
New York|40.665,-74.045|cargo ferry cruise
Boston|42.350,-71.035|cargo ferry cruise@4-10
Portland, Maine|43.655,-70.243|cargo ferry cruise@5-10
Bar Harbor|44.393,-68.200|cruise@5-10
Philadelphia|39.905,-75.130|cargo
Baltimore|39.255,-76.570|cargo cruise
Norfolk|36.850,-76.310|cargo ferry cruise
Wilmington, North Carolina|34.190,-77.955|cargo
Charleston|32.790,-79.920|cargo ferry cruise
Savannah|32.085,-81.095|cargo ferry
Jacksonville|30.395,-81.500|cargo cruise
Port Canaveral|28.410,-80.615|cargo cruise
Fort Lauderdale|26.090,-80.115|cargo cruise ferry
Miami|25.775,-80.170|cargo cruise
Key West|24.560,-81.808|cruise
Tampa|27.930,-82.445|cargo cruise
Mobile|30.690,-88.035|cargo cruise
New Orleans|29.945,-90.055|cargo ferry cruise
Houston|29.735,-95.125|cargo
Galveston|29.312,-94.790|cargo ferry cruise
Corpus Christi|27.815,-97.400|cargo
San Diego|32.710,-117.175|cargo ferry cruise
Long Beach|33.750,-118.200|cargo ferry cruise
Los Angeles|33.740,-118.265|cargo ferry cruise
San Francisco|37.803,-122.395|ferry cruise
Oakland|37.800,-122.310|cargo ferry
Seattle|47.600,-122.350|cargo ferry cruise@4-10
Tacoma|47.265,-122.420|cargo ferry
Portland, Oregon|45.600,-122.760|cargo
Juneau|58.297,-134.405|cruise@4-10
Ketchikan|55.341,-131.650|cruise@4-10 ferry
Skagway|59.449,-135.325|cruise@4-10 ferry
Anchorage|61.240,-149.890|cargo
Honolulu|21.303,-157.868|cargo cruise
Detroit|42.320,-83.055|cargo
Cleveland|41.508,-81.705|cargo
Chicago|41.730,-87.540|cargo
Duluth|46.770,-92.095|cargo
Clearwater Beach|27.975,-82.835|beach@3-10
Bradenton Beach|27.465,-82.705|beach@3-10
Fort Myers Beach|26.450,-81.955|beach@2-11
Key West beaches|24.545,-81.790|beach
Miami Beach|25.790,-80.122|beach
Fort Lauderdale Beach|26.120,-80.100|beach
Panama City Beach|30.175,-85.805|beach@4-9
Destin|30.380,-86.495|beach@4-9
Gulf Shores|30.243,-87.700|beach@4-9
Myrtle Beach|33.690,-78.878|beach@5-9
Virginia Beach|36.850,-75.970|beach@6-8
Ocean City, Maryland|38.330,-75.080|beach@6-8
South Padre Island|26.100,-97.160|beach@3-10
Waikiki|21.272,-157.832|beach
Madison River|45.350,-111.720|drift@4-10
Snake River at Jackson|43.500,-110.840|drift@4-10
Yellowstone River at Livingston|45.660,-110.560|drift@4-10
Bighorn River|45.310,-107.930|drift@4-10
Missouri River at Craig|47.075,-111.960|drift@4-10
Green River below Flaming Gorge|40.915,-109.400|drift@4-10
Deschutes River|45.170,-121.080|drift@4-10
Rogue River|42.430,-123.320|drift@4-11
McKenzie River|44.060,-122.900|drift@4-10
Kenai River|60.480,-150.460|drift@5-9
Everglades, Tamiami Trail|25.762,-80.650|swamp
Everglades City|25.858,-81.385|swamp
Everglades, Sawgrass|26.145,-80.445|swamp
Upper St. Johns marsh|28.200,-80.800|swamp
Lake Tohopekaliga|28.200,-81.380|swamp
Barataria marsh|29.700,-90.110|swamp
Atchafalaya|30.300,-91.650|swamp
`
export const ports=table.trim().split('\n').map(line=>{
  const [name,at,uses]=line.split('|'),[lat,lon]=at.split(',').map(Number)
  return {name,lat,lon,uses:Object.fromEntries(uses.split(' ').map(u=>{
    const [use,months]=u.split('@')
    return [use,months?months.split('-').map(Number):[1,12]]
  }))}
})
