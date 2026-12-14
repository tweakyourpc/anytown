// Offline, read-only audit of the issue links used by the Workshop.
import {catalog,ranked} from '../src/workshop.js'
import {community,issueLink} from '../src/community.js'

community.load(catalog)
if(process.argv.includes('--create'))throw Error('Open an issue manually after review, then record its number in docs/community.json.')
for(const item of ranked()){
  const matched=community.snapshot.feedback[item.sku]
  console.log(item.sku,item.label,matched?'linked':'search',issueLink(item.sku))
}
