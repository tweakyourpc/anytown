// Real Wall names (58,151) distilled from the vietvet.org alphabetical lists:
// "FIRST MIDDLE LAST|BRANCHCODE|STATECODE". Replaced at build time by the
// gzip-packed table (see scripts/build.mjs assets plugin), like the other maps.
import names from '../maps/vietnam-names.json' with {type: 'json'}
export {names}
