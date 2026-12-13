import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {Note} from './types';

export const cyan=0x27cdff, pink=0xff528c, gold=0xffbb29, mint=0x25eead, ink=0x362052;
export const colorOf=(lane:number)=>lane===0?cyan:pink;
const tau=Math.PI*2;

export function confetti(shape:'star'|'heart'|'feather'){
  const s=new T.Shape();
  if(shape==='star'){
    for(let i=0;i<10;i++){
      const a=i*tau/10, r=i%2?.46:1;
      const x=Math.sin(a)*r,y=Math.cos(a)*r;
      if(i===0)s.moveTo(x,y);else s.lineTo(x,y);
    }
  }else if(shape==='heart'){
    s.moveTo(0,-.86);
    for(const k of [1,-1]){
      if(k>0)s.bezierCurveTo(2,.4,.56,1.3,0,.43);
      else s.bezierCurveTo(-.56,1.3,-2,.4,0,-.86);
    }
  }else{
    s.moveTo(-1,-.5);
    s.quadraticCurveTo(.25,-.78,1,.63);
    s.quadraticCurveTo(-.22,.65,-.6,.04);
    s.lineTo(-.22,.08);s.lineTo(-.7,-.1);
  }
  return new T.ShapeGeometry(s);
}

// Bake each toy into one vertex-coloured geometry shared by all its notes.
export function toy(kind:Note['kind'],lane:number){
  const parts:T.BufferGeometry[]=[];
  function add(g:T.BufferGeometry,color:number,x:number,y:number,z:number,w:number,h=w,d=w,angle=0){
    g.scale(w,h,d).rotateZ(angle).translate(x,y,z);
    const rgb=new T.Color(color), count=g.getAttribute('position').count;
    const attr=new T.BufferAttribute(new Float32Array(count*3),3);
    for(let i=0;i<count;i++)attr.setXYZ(i,rgb.r,rgb.g,rgb.b);
    g.setAttribute('color',attr);
    parts.push(g);
  }
  const ball=(color:number,x:number,y:number,z:number,w:number,h=w,d=w,a=0)=>
    add(new T.SphereGeometry(1,16,10),color,x,y,z,w,h,d,a);
  const white=0xffffff, accent=colorOf(lane);
  let face=.52;
  if(kind==='saw'){
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      add(new T.ConeGeometry(.18,.39,5),0xf32d50,-Math.sin(a)*.57,Math.cos(a)*.57,0,1,1,1,a+.35);
    }
    ball(ink,0,0,0,.56,.56,.22);
    ball(0xe92044,0,0,.21,.41,.41,.08);
    ball(white,0,.08,.3,.064,.21,.035);
    ball(white,0,-.23,.3,.066);
  }else if(kind==='heal'){
    ball(mint,0,0,0,.55,.55,.36);
    for(const k of [-1,1])ball(white,k*.52,.2,0,.29,.13,.14,k*.6);
    add(confetti('heart'),white,0,0,.38,.44);
    add(confetti('heart'),pink,0,0,.4,.33);
  }else if(kind==='curve'){
    ball(ink,0,-.13,0,.84,.29,.45);
    ball(0x956afa,0,.18,0,.48,.52,.43);
    ball(cyan,0,-.15,.32,.81,.11,.16);
    for(let i=-2;i<=2;i++)ball(gold,i*.31,-.16,.49,.065);
    for(const k of [-1,1])ball(gold,k*.23,.6,.04,.11);
    face=.46;
  }else if(kind==='mash'){
    ball(ink,0,0,0,.7,.68,.52);
    ball(0xff792d,0,0,.14,.63,.6,.47);
    for(const k of [-1,1]){
      ball(gold,k*.62,0,.23,.14,.35,.28);
      add(new T.ConeGeometry(.19,.41,8),gold,k*.35,.59,0,1,1,1,-k*.5);
    }
    add(confetti('star'),white,0,.35,.59,.14);
    face=.64;
  }else if(kind==='hold'){
    ball(ink,0,0,0,.61,.62,.45);
    ball(0xa572ff,0,-.06,.11,.56,.54,.41);
    for(const k of [-1,1])ball(accent,k*.56,0,.18,.145,.28,.21);
    add(new T.TorusGeometry(.52,.065,6,24),gold,0,.13,.04,1,1,1);
    add(new T.BoxGeometry(),white,0,.29,.51,.31,.08,.05);
  }else{
    for(const k of [-1,1]){
      if(kind==='pair')ball(0xa875fc,k*.24,.48,0,.15,.37,.14,-k*.35);
      else if(lane===0)ball(white,k*.5,.15,0,.32,.145,.14,k*.68);
      else ball(ink,k*.26,-.46,0,.21,.11,.16);
    }
    ball(kind==='pair'?0xa875fc:accent,0,0,0,.55,.54,.51);
    if(kind==='pair')add(confetti('star'),gold,0,.35,.46,.17);
    else ball(white,-.21,.34,.35,.12,.05,.05,.45);
  }
  if(kind!=='saw'&&kind!=='heal'){
    const y=kind==='curve'?.22:0;
    for(const k of [-1,1]){
      ball(ink,k*.18,y,face,.065,.112,.046);
      ball(white,k*.18-.015,y+.046,face+.04,.023);
      ball(0xffadc5,k*.32,y-.115,face-.055,.084,.045,.04);
    }
    ball(ink,0,y-.127,face,.055,.043,.033);
  }
  return mergeGeometries(parts);
}
