// Radial dead zone keeps the centre still. Snap only very close to a cardinal axis.
export function steerStick(pad:HTMLElement,clientX:number,clientY:number){
  const r=pad.getBoundingClientRect()
  let x=clientX-r.left-r.width/2,y=clientY-r.top-r.height/2
  if(Math.abs(x)<Math.abs(y)*.115)x=0
  if(Math.abs(y)<Math.abs(x)*.115)y=0
  const distance=Math.hypot(x,y),dead=r.width*.038
  const strength=Math.min(1,Math.max(0,(distance-dead)/(r.width*.225)))
  const scale=strength/Math.max(1,distance)
  const knob=pad.firstElementChild as HTMLElement
  const travel=(pad.clientWidth-knob.offsetWidth)/2
  knob.style.transform='translate3d('+travel*x*scale+'px,'+travel*y*scale+'px,0)'
  return {x:x*scale,z:y*scale}
}
