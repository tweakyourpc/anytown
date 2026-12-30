// Renews docs/energy: every large wind turbine and solar farm in the United States, one small file per degree.
//   node scripts/energy.mjs uswtdbCSV.zip uspvdbGeoJSON.zip
// Data: U.S. Wind Turbine Database and U.S. Large-Scale Solar Photovoltaic Database, U.S. Geological Survey,
// Lawrence Berkeley National Laboratory and partners, public domain. The files come from
// https://energy.usgs.gov/uswtdb/assets/data/uswtdbCSV.zip and https://energy.usgs.gov/uspvdb/assets/data/uspvdbGeoJSON.zip
import {execFileSync} from 'node:child_process'
import {mkdirSync,rmSync,writeFileSync} from 'node:fs'

const [windFile,solarFile]=process.argv.slice(2),out='docs/energy/'
if(!windFile||!solarFile)throw Error('name both files')
const unzip=(file,what)=>execFileSync('unzip',['-p',file,what],{encoding:'utf8',maxBuffer:1e9})
const cells=new Map(),cell=(lat,lon)=>{const key=Math.floor(lat)+'_'+Math.floor(lon);if(!cells.has(key))cells.set(key,{farms:[],wind:[],solar:[]});return cells.get(key)}
const fields=line=>[...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m=>m[1]!=null?m[1].replaceAll('""','"'):m[2])

const [head,...lines]=unzip(windFile,'*.csv').replace(/^\uFEFF/,'').split(/\r?\n/).filter(Boolean),names=fields(head)
let turbines=0
for(const line of lines){
  const v=fields(line),t=Object.fromEntries(names.map((n,i)=>[n,v[i]])),lat=+t.ylat,lon=+t.xlong
  if(!lat||!lon)continue
  const c=cell(lat,lon),num=k=>+t[k]>0?+t[k]:0,farm=[t.p_name.slice(0,60),num('p_year'),num('p_tnum'),Math.round(num('p_cap')*10)/10]
  let i=c.farms.findIndex(f=>f[0]===farm[0]&&f[1]===farm[1])
  if(i<0)i=c.farms.push(farm)-1
  // Where the list has no size, an old small turbine is assumed for early years and a usual one for later ones.
  const early=farm[1]&&farm[1]<2000,rotor=num('t_rd')||(early?22:90)
  c.wind.push([+lat.toFixed(5),+lon.toFixed(5),Math.round(num('t_hh')||(early?24:80)),Math.round(rotor),num('t_cap'),i]);turbines++
}
// An outline keeps the corners that matter: a point goes when it is within `most` metres of the line past it.
// It is written as a first corner and steps from corner to corner, in hundred-thousandths of a degree.
function simple(ring,most=7){
  const k=Math.cos(ring[0][1]*Math.PI/180)*111320,p=ring.map(([x,y])=>[x*k,y*111130])
  const keep=(a,b)=>{let far=0,at=0;for(let i=a+1;i<b;i++){const [x,y]=p[a],dx=p[b][0]-x,dy=p[b][1]-y,l=Math.hypot(dx,dy),d=l?Math.abs(dx*(p[i][1]-y)-dy*(p[i][0]-x))/l:Math.hypot(p[i][0]-x,p[i][1]-y);if(d>far){far=d;at=i}}return far>most?[...keep(a,at),...keep(at,b)]:[a]}
  let y=0,x=0
  return keep(0,ring.length-1).flatMap(i=>{const v=Math.round(ring[i][1]*1e5),u=Math.round(ring[i][0]*1e5),step=[v-y,u-x];y=v;x=u;return step})
}
const size=r=>{const k=Math.cos(r[0][1]*Math.PI/180)*111320*111130;return Math.abs(r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+(p[0]-r[0][0])*(q[1]-r[0][1])-(q[0]-r[0][0])*(p[1]-r[0][1])},0))/2*k}
let farms=0
for(const {geometry:g,properties:q} of JSON.parse(unzip(solarFile,'*.geojson')).features){
  const polygons=(g.type==='Polygon'?[g.coordinates]:g.coordinates).map(rings=>rings.filter((r,i)=>!i||size(r)>900).map(r=>simple(r)).filter(r=>r.length>5)).filter(r=>r.length)
  if(!polygons.length)continue
  // Kept in every degree it reaches.
  const at=new Set((g.type==='Polygon'?[g.coordinates]:g.coordinates).flatMap(p=>p[0].map(([lon,lat])=>Math.floor(lat)+'_'+Math.floor(lon)))),axis=/single|dual/.test(q.p_axis||'')?1:0
  for(const key of at){const [lat,lon]=key.split('_').map(Number);cell(lat,lon).solar.push([String(q.p_name||'').slice(0,60),+q.p_year||0,+q.p_cap_ac||0,axis,+q.p_tilt>0?Math.round(q.p_tilt):0,+q.p_azimuth>0?Math.round(q.p_azimuth):180,polygons])}
  farms++
}
if(turbines<7e4||farms<5e3)throw Error('only '+turbines+' turbines and '+farms+' solar farms: the old files stay')
rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true})
const list=(name,rows)=>'"'+name+'":['+(rows.length?'\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n':'')+']'
for(const [key,c] of cells)writeFileSync(out+key+'.json','{'+list('farms',c.farms)+',\n'+list('wind',c.wind)+',\n'+list('solar',c.solar)+'}\n')
writeFileSync(out+'list.json',JSON.stringify([...cells.keys()].sort())+'\n')
console.log(turbines+' turbines and '+farms+' solar farms in '+cells.size+' files')
