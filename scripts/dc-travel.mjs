// F2 now finds both destinations through town search.
async function find(page,query,name){
  await page.keyboard.press('F2')
  const input=page.locator('#panel form input').first()
  await input.fill(query)
  await input.press('Enter')
  await page.getByRole('button',{name,exact:true}).click()
}

export async function toMetro(page){
  await find(page,'Washington Metro','Washington Metro')
  await page.getByRole('button',{name:'Go there',exact:true}).click()
  await page.waitForFunction(()=>window.CountyQA.game.prompt()?.object?.metro?.name==='Smithsonian')
}

export async function toWall(page){
  await find(page,'Wall','Vietnam Veterans Memorial Wall')
  await page.waitForFunction(()=>window.CountyQA.game.prompt()?.kind==='directory')
  await page.evaluate(()=>{
    const q=window.CountyQA
    q.game.setHour(13)
    q.frame(.1)
  })
}
