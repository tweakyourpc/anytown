import {hash} from './math.js'

// Every trackable thing in Anytown carries a deterministic SKU, derived
// from what it is and where it sits, so the same object gets the same SKU
// in every session and every district load. SKUs are how walk-up issue
// reports reference objects in GitHub (see FEATURES.md, "Tracking work").
const PREFIXES={building:'AT-B',house:'AT-B',bank:'AT-B',hero:'AT-M',obelisk:'AT-M',lincoln:'AT-M',whitehouse:'AT-M',pool:'AT-W',flag:'AT-S',pylon:'AT-S',distancesign:'AT-S',lotteryboard:'AT-S',limit:'AT-S',gore:'AT-S',flockcam:'AT-S',sign:'AT-S',lamp:'AT-S'}
export function skuFor(obj){
  const kind=obj?.type||obj?.role||'prop'
  const prefix=PREFIXES[kind]||(obj?.wheels||obj?.animal||obj?.size&&obj?.type==='ride'?'AT-V':'AT-P')
  const identity=[kind,obj.name||obj.role||'',obj.title||'',
    Math.round((obj.x||0)*2)/2,Math.round((obj.z||0)*2)/2].join('|')
  const n=Math.abs(hash(identity))%60466176 // 36^5
  return `${prefix}-${n.toString(36).toUpperCase().padStart(5,'0')}`
}
export function issueUrl(sku,name,detail='',where='',labels='triage,sku'){
  const title=`[${sku}] ${name}: `
  const body=[
    `**SKU:** ${sku}`,
    `**Object:** ${name}${detail?' — '+detail:''}`,
    where?`**Where:** ${where}`:'',
    '',
    '## What I see',
    '<!-- describe the problem or the change you want -->',
    '',
    '## What it should be',
    '<!-- the redesign / fix, ideally with a reference photo -->',
    '',
    '- [ ] Reproduced in Anytown (prototype) or note the district:',
    '- [ ] Reference photo or dimensions attached',
    '- [ ] I can prototype this myself as a PR',
    '',
    '_Filed in-world from Anytown. Sign-in required; triage by repo owner/collaborators._',
  ].filter(Boolean).join('\n')
  return `https://github.com/tweakyourpc/anytown/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}&labels=${encodeURIComponent(labels)}`
}
