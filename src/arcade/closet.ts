import {db} from '../lib/db.ts';

export const racks = [
  ['머리','보석 왕관','딸기 베레모','토끼 모자','여름 밀짚모자','마법사 모자','곰돌이 비니','체리 캡','파티 고깔'],
  ['눈','동글 안경','하트 선글라스','별빛 안경','탐험 고글','햇살 선글라스','외알 안경','나비 가면','고양이 안경'],
  ['볼','복숭아 홍조','별 스티커','하트 타투','꽃송이','고양이 수염','무대 반짝이','주근깨','날개 페인팅'],
  ['목','새틴 나비넥타이','진주 목걸이','방울 초커','줄무늬 목도리','별 펜던트','꽃 화관','정장 넥타이','하트 리본'],
  ['몸통','멜빵 바지','세일러복','하트 니트','단추 조끼','꽃 앞치마','럭비 유니폼','별 잠옷','무도회 드레스'],
  ['날개','별 훈장','꽃 팔찌','하트 패치','비행사 줄무늬','진주 장식','천사 깃털','날개 리본','보석 브로치'],
  ['등','피크닉 가방','천사 날개','나비 날개','슈퍼 망토','꽃 배낭','풍선 다발','미니 로켓','악마 날개'],
  ['발','운동화','장화','리본 구두','곰 발바닥','꽃 슬리퍼','롤러스케이트','별 부츠','토끼 실내화'],
  ['꼬리','큰 리본','별 참','하트 참','데이지','깃털 부채','진주 고리','꼬마 방울','공작 깃털'],
  ['오라','별 궤도','하트 샤워','꽃잎 바람','비눗방울','천사 링','달빛 보석','솜사탕 구름','햇살 왕관'],
];
export const colors=['#ff729b','#ff443f','#ff9744','#ffd047','#5edbaf','#55bafa','#af86fc','#fff6df','#805541','#303151'];
export const tones=['딸기','체리','살구','레몬','민트','하늘','라일락','크림','코코아','밤하늘'];
export type Outfit=number[];
export const bare=()=>racks.map(()=>-1);
export const price=(id:number)=>[550,400,250,350,650,350,700,400,300,650][Math.floor(id/8)]+id%8*25;
export const selection=(look:Outfit)=>look.flatMap((v,i)=>v<0?[]:[i*8+Math.floor(v/10)]);
const storage='chorong-closet-v1';
export const funds=(seeds:number)=>50000+seeds*50;
export type Pet='bird'|'big'|'small';
export type Looks=Record<Pet,Outfit>;
export const dogRacks=racks.map((rack,i)=>i===5
  ?['앞다리','별 훈장','꽃 팔찌','하트 패치','줄무늬 밴드','진주 장식','천사 깃털','리본 밴드','보석 브로치']
  :rack);

export type SavedCloset={owned:number[];look:Outfit;big?:Outfit;small?:Outfit;revision?:number};
const validId=(v:number)=>Number.isInteger(v)&&v>=0&&v<80;
function valid(data:unknown):data is SavedCloset{
  const s=data as SavedCloset;
  return Array.isArray(s?.owned)&&s.owned.every(validId)&&Array.isArray(s.look)
    &&[s.look,s.big,s.small].every(a=>a===undefined||(
      Array.isArray(a)&&a.length<=racks.length&&a.every((v,i)=>
        v===-1||(validId(v)&&s.owned.includes(i*8+Math.floor(v/10))))))
    &&(s.revision===undefined||(Number.isSafeInteger(s.revision)&&s.revision>=0));
}

// Keep the original v1 shape. The in-memory copy is never handed to the preview.
let cached:SavedCloset|undefined;
function local():SavedCloset|undefined{
  try{
    const data=JSON.parse(localStorage.getItem(storage)||'null');
    if(valid(data))return data;
  }catch{/* Try the IndexedDB copy. */}
}
function latest(a?:SavedCloset,b?:SavedCloset){
  if(!a||!b)return a??b;
  return (a.revision??0)>=(b.revision??0)?a:b;
}
function writeLocal(data:SavedCloset){
  try{localStorage.setItem(storage,JSON.stringify(data));return true;}catch{return false;}
}
async function writeDB(data:SavedCloset){
  try{await db.kv.put({key:storage,value:data});return true;}catch{return false;}
}
export async function loadCloset(){
  let saved:unknown;
  try{saved=(await db.kv.get(storage))?.value;}catch{/* localStorage may still work. */}
  const legacy=local();
  cached=latest(legacy,valid(saved)?saved:undefined);
  if(!cached)return;
  if(cached!==legacy)writeLocal(cached);
  else if(JSON.stringify(cached)!==JSON.stringify(saved))await writeDB(cached);
}
export function savedCloset(){return latest(local(),cached);}
export function closet(){
  const data=savedCloset();
  const owned=new Set(data?.owned);
  const expand=(look?:Outfit)=>bare().map((_,i)=>look?.[i]??-1);
  const looks:Looks={bird:expand(data?.look),big:expand(data?.big),small:expand(data?.small)};
  return {owned,looks,look:looks.bird};
}
export const spent=(items:Iterable<number>)=>Array.from(items).reduce((sum,id)=>sum+price(id),0);
export const orderFor=(looks:Looks,owned:Set<number>)=>
  [...new Set(Object.values(looks).flatMap(selection))].filter(id=>!owned.has(id));
async function save(data:SavedCloset){
  const next={...data,revision:Math.max(Date.now(),(savedCloset()?.revision??0)+1)};
  const written=writeLocal(next);
  if(!await writeDB(next)&&!written)return false;
  cached=next;
  return true;
}
export async function restoreCloset(data:unknown){
  if(!valid(data)||!data.owned.length||closet().owned.size)return false;
  if(!await save(data))throw new Error('옷장을 복원하지 못했어요. 저장 공간을 확인해 주세요.');
  return true;
}
export async function purchase(looks:Looks,seeds:number){
  const {owned}=closet();
  for(const id of orderFor(looks,owned))owned.add(id);
  if(spent(owned)>funds(seeds))return false;
  const {bird:look,big,small}=looks;
  const data={owned:[...owned],look,big,small};
  return valid(data)&&save(structuredClone(data));
}
