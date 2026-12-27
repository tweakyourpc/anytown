// What Nominatim says about a point, in the words the rest of the game uses.
export function nationIn(answer){
  const a=answer?.address
  return a?.country_code?{country:a.country_code==='us'?'United States':a.country,nation:a.country_code,region:a.state||a.region}:null
}
