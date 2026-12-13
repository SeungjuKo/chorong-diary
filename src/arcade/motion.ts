export const bufferTime=.13;
export const moveSpeed=7;
export function approach(v:number,target:number,dt:number){
  if(v*target<0)return target;
  const step=dt*moveSpeed/(target===0?.025:.035);
  return v+Math.sign(target-v)*Math.min(Math.abs(target-v),step);
}
export const hurtRadius=.4*.65;
export const strikeRadius=(dash:boolean)=>(dash?1.14:.94)*1.3;
