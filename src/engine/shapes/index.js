// Made by scripts/shapes-index.mjs from the files in this folder. Do not edit.
import * as balconyhouse from './balconyhouse.js'
import * as bassharborlight from './bassharborlight.js'
import * as cablecar from './cablecar.js'
import * as hydrant from './hydrant.js'
import * as schoolentry from './schoolentry.js'
import * as sequoia from './sequoia.js'
import * as stonewall from './stonewall.js'
export const shapes=[
  {id:'balconyhouse',title:balconyhouse.title,group:'National parks',sight:"Balcony House",scale:10,recipe:balconyhouse.default},
  {id:'bassharborlight',title:bassharborlight.title,group:'National parks',sight:"Bass Harbor Head Light",scale:5,recipe:bassharborlight.default},
  {id:'cablecar',title:cablecar.title,group:'Vehicles',recipe:cablecar.default},
  {id:'hydrant',title:hydrant.title,group:'Street props',prop:'hydrant',recipe:hydrant.default},
  {id:'schoolentry',title:schoolentry.title,group:'Public building parts',recipe:schoolentry.default},
  {id:'sequoia',title:sequoia.title,group:'National parks',sight:"General Sherman",scale:28,recipe:sequoia.default},
  {id:'stonewall',title:stonewall.title,group:'National parks',recipe:stonewall.default},
]
