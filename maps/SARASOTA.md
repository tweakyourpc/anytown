# Sarasota sample

Press F2 and choose Webber Street or I-75. Streets still stream from OpenFreeMap.
The county sample and terrain are built into the HTML. No player requests to the county,
Google Street View or listing sites are needed.

## Sources and limits

- Sarasota County Enterprise GIS [AddressPoint](https://www.arcgis.com/home/item.html?id=e152b7e75fef41788905846c03906305), [BuildingFootprint](https://www.arcgis.com/home/item.html?id=6c679d2949544274aee3bee8182c5611) and [ParcelAppraisal](https://www.arcgis.com/home/item.html?id=2669dbbfc00343afb0d1ab80ae4fd93b), sampled December 12, 2026. The county provides these public data as is, disclaims accuracy and liability, and says they are unsuitable as legal documents. See each source's terms. Use at your own risk.
- [USGS 3DEP](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer) ground surface averaged to roughly 62 by 70 metres, smoothed, and tapered at the edges. Scene zero is 8 m. OSM bridge layers control the modeled 6.9 m rise. Clearances are illustrative.
- [County 2023 counts](https://www.scgov.net/home/showpublisheddocument/70783/638894857645100000), rows 34-36 and 316-318 inform daytime vehicle spacing on Bee Ridge and Webber. Traffic is simulated. [FDOT](https://www.fdot.gov/traffic/TrafficServices/exitnumb/i-75.shtm) identifies Exit 207. [AARoads](https://www.aaroads.com/guides/i-075-north-sarasota-fl) supplied sign context.
- The six Webber references are [4060](https://www.realtor.com/realestateandhomes-detail/4060-Webber-St_Sarasota_FL_34232_M66982-10381), [4328](https://www.redfin.com/FL/Sarasota/4328-Webber-St-34232/home/47641343), [4343](https://www.zillow.com/homedetails/4343-Webber-St-Sarasota-FL-34232/47493529_zpid/), [4444](https://www.preferredshore.com/property/175-2026018397-4444-Webber-Street-Sarasota-FL-34232), [4504](https://www.redfin.com/FL/Sarasota/4504-Webber-St-34232/home/47643885) and [4550](https://www.redfin.com/FL/Sarasota/4550-Webber-St-34232/home/47643839). Other lots reuse designs by frontage, roof and parking. [Beneva Village](https://www.zillow.com/b/beneva-village-sarasota-fl-5XsqKk/) and [Publix at Bee Ridge](https://www.publix.com/locations/1267-publix-at-bee-ridge) informed galleries and arcades. No photos or downloaded logos ship. Facades, signs, yards, driveways, parking, mailboxes and decorations are artistic approximations.
- [This Old House](https://www.thisoldhouse.com/gutters/holiday-lights-survey) informed the 64% winter rate and staggered dates. [HalloweenCostumes.com](https://www.halloweencostumes.com/2025-halloween-survey.html) reported 68% outdoors. Display sizes are estimates inspired by [BC Hydro](https://www.bchydro.com/content/dam/BCHydro/customer-portal/documents/corporate/media/bchydro-lights-for-likes-report-2025-dec.pdf). Timing, night timers and intensity are simulated household preferences, with no observations of individual residents.

## Rebuilding

Run `node scripts/sarasota.mjs /tmp/sarasota-cache --fetch` once from web. Omit
`--fetch` for a cached rebuild. Edit the areas for local expansion. Each single-family
number must be active, numeric, suffix-free, alone in one footprint and agree
with its building ID. The compiler drops parcel IDs. Rows contain use, street
number, street index, exterior codes, then quantized longitude and southward
latitude deltas. Exterior codes encode roof, covering, wall, parking size and
stories. Missing characteristics use defaults. No number interpolation.

For terrain save the [3DEP float export](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?bbox=-82.52,27.27,-82.41,27.34&bboxSR=4326&imageSR=4326&size=352,224&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&compression=LZ77&f=image) and run
`python3 scripts/terrain.py /tmp/terrain.tif` with Pillow installed. Then run `npm run build`.

## Interstate markers

The [FDOT sign inventory](https://services1.arcgis.com/O1JpcwDW8sjYuddV/ArcGIS/rest/services/Mile_Markers_TDA/FeatureServer/0)
and [interstate sections](https://services1.arcgis.com/O1JpcwDW8sjYuddV/ArcGIS/rest/services/Interstates_TDA/FeatureServer/0)
provide 1,664 mile stations on seven Florida interstates. Run
`node scripts/mileposts.mjs /tmp/fdot-cache --fetch` to rebuild. Signs snap
to matching carriageways. Coverage is incomplete. Exit numbers can also
come from mapped motorway junctions outside Florida.
