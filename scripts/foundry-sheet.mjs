// One picture with every design of the Procedural Asset Foundry, as its terminal shows them.
//   SHOTS=dir node scripts/foundry-sheet.mjs [group or shape or SKU ...]     LARGE=1 for big pictures
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/foundry',groups=process.argv.slice(2);mkdirSync(dir,{recursive:true})
const gpu=process.env.ANYTOWN_GPU==='1'
const browser=await chromium.launch(gpu?{channel:'chromium',args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']}:{args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)))
await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
const url=pathToFileURL(resolve('dist/anytown.html'));url.searchParams.set('qa','1');await page.goto(url.href)
await page.waitForFunction(()=>window.CountyQA?.designs,null,{timeout:60000})
const sheets=await page.evaluate(([groups,large])=>{
  const {view,designs}=window.CountyQA,all=designs.filter(d=>!groups.length||groups.some(g=>[d.group,d.shape,d.sku,d.prop?.type].includes(g))),out=[],broken=[],w=large?960:320,h=large?600:200,cols=Math.min(large?2:6,all.length||1)
  for(let from=0;from<all.length;from+=48){
    const list=all.slice(from,from+48),sheet=document.createElement('canvas');sheet.width=cols*w;sheet.height=Math.ceil(list.length/cols)*(h+22)
    const c=sheet.getContext('2d');c.fillStyle='#16202a';c.fillRect(0,0,sheet.width,sheet.height);c.font='14px Arial'
    list.forEach((d,i)=>{
      const x=i%cols*w,y=Math.floor(i/cols)*(h+22),one=document.createElement('canvas');one.width=w;one.height=h
      try{view.projection.target=null;view.projection.preview(one,d,-.45);c.drawImage(one,x,y)}catch(e){broken.push(d.sku+' '+e.message)}
      c.fillStyle='#dfe8ee';c.fillText(d.group+' · '+d.label,x+6,y+h+15)
    })
    out.push(sheet.toDataURL('image/jpeg',.88))
  }
  return {out,broken,n:all.length}
},[groups,process.env.LARGE==='1'])
sheets.out.forEach((d,i)=>writeFileSync(dir+'/foundry-'+(i+1)+'.jpg',Buffer.from(d.split(',')[1],'base64')))
console.log(sheets.n+' designs, broken: '+JSON.stringify(sheets.broken)+', errors: '+JSON.stringify(errors.slice(0,3)));await browser.close()
