// Shared display state for LED bank time/temperature signs. Tiles redraw
// when rebuilt, so the sign shows the time/temperature at build time.
export const clockSign={time:'',temp:''}
export function setClockSign(time,temp){
  clockSign.time=time||''
  clockSign.temp=temp||''
}
