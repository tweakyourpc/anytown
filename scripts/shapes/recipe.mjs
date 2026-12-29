import {transformSync} from 'esbuild'

export function recipeSource(source){
  const body=transformSync(source,{minifyWhitespace:true,minifySyntax:true,target:'es2022'}).code
  const inside=body.slice(body.indexOf('{')+1,body.lastIndexOf('}')).trim().replace(/;$/,'')
  let depth=0,quote='',text=''
  for(let i=0;i<inside.length;i++){
    const c=inside[i]
    if(quote){if(c===quote)quote=''}else if(c==='"'||c==="'")quote=c
    else if('([{'.includes(c))depth++
    else if(')]}'.includes(c))depth--
    if(c===';'&&!depth&&!quote){
      text+='\n  '
      // Keep the separator if the next line could continue this expression.
      if('[(`+-/'.includes(inside[i+1]))text+=';'
    }else text+=c
  }
  return `k=>{\n  ${text.replace(/"/g,"'")}\n}`
}
