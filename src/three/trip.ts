import type { Place } from './landscape';

export const destinations = {
  mountain:{name:'시냇물 산', activities:['시냇물 건너기','나무 전망대','짚라인']},
  park:{name:'꽃잎 공원', activities:['공 던지기','미끄럼틀','그네']},
  fair:{name:'놀이공원', activities:['관람차','회전목마','자이로드롭']},
};
export const places = Object.keys(destinations) as Place[];
export const names = {bird:'초롱이',big:'큰 후추',small:'작은 후추'};
export const stars = [[0,8],[-8,10],[8,10],[-12,-12],[12,-12],[0,-13],[-6,0],[6,0]];
export const gates = [[-14,5],[14,5]];
export const stations = [[0,4],[-10,-6],[10,-6]];
export const nextPlace=(p:Place,i:number)=>places[(places.indexOf(p)+(i?1:2))%3];
export const skies = {sun:'맑음',pink:'노을',night:'별밤',snow:'눈',rain:'비'};
export const trails = ['없음','꽃잎','무지개','별빛'];
export const costs = [0,3,10,18];
export const moves = ['춤추기','인사하기','낮잠 자기','불꽃놀이'] as const;
export type Trick = typeof moves[number];
export type Sky = keyof typeof skies;
export type Trip = {
  place:Place; sky:Sky; trail:number; auto:boolean; sound:boolean;
  found:string[]; stamps:string[]; visited:Place[];
};
export const starId=(p:Place,i:number)=>p+'-'+i;
export const counts=(trip:Trip,p:Place)=>trip.found.filter(s=>s.startsWith(p+'-')).length;
const storageKey='chorong-trip-v1';
export function readTrip():Trip {
  const base:Trip={place:'mountain',sky:'sun',trail:0,auto:true,sound:false,found:[],stamps:[],visited:['mountain']};
  try{
    const data=JSON.parse(localStorage.getItem(storageKey)||'null');
    if(data && places.includes(data.place) && Object.hasOwn(skies,data.sky) &&
      [data.found,data.stamps,data.visited].every(Array.isArray))return {...base,...data};
  }catch { /* Private mode still supports this visit. */ }
  return base;
}
export function saveTrip(t:Trip) {
  try {
    const old=readTrip();
    const merged={...t,
      visited:[...new Set([...old.visited,...t.visited])],
      found:[...new Set([...old.found,...t.found])],
      stamps:[...new Set([...old.stamps,...t.stamps])],
    };
    localStorage.setItem(storageKey,JSON.stringify(merged));
    return true;
  }catch{return false;}
}
export type Position = { x:number; z:number; angle:number };
