import type {Vector3} from 'three';
export type Strike={p:Vector3;dir:Vector3;kind:'peck'|'dash'|'slam';radius:number;id:number};
export type Hooks={
  hit:(pos:Vector3,text:string,points:number)=>void;
  parry:(pos:Vector3)=>void;
  hurt:(pos:Vector3,text:string)=>void;
  block:()=>void;
  finish:(won:boolean)=>void;
  refresh:()=>void;
};
