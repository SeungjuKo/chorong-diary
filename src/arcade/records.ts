export const games=['핑크 다락방','하늘섬 링 글라이딩','간식 바구니 디펜스','리듬 콕콕! 씨앗 파티','마카롱 에어하키','버터컵 미니 골프','젤리 블록깨기','별빛 기억판','무지개 발판','선물 미로','혜성 비행대','초롱 대시!'];
export const goals=[0,1200,1800,2500,1200,1400,1800,2000,1650,2000,2200,85000];
export const help=[
  '게임기를 누르거나 전체 게임에서 원하는 게임을 고르세요.',
  '95초 안에 링 12개를 순서대로 통과하세요. 날갯짓을 길게 누르면 활강하고 풍선을 치면 다시 날 수 있어요. 실수하면 2초가 추가돼요.',
  '바구니와 초롱이가 체력 5칸을 함께 써요. 돌진은 옆으로 피하고 방패는 뒤에서 대시하거나 급강하로 깨세요. 충격파는 점프로 넘으세요.',
  'D F J K 네 레인의 판정선에서 누르세요. 긴 노트는 끝에서 떼세요. 빈 입력도 MISS로 처리됩니다.',
  '아래쪽 골문을 몸으로 지키고 쪼기나 대시로 퍽을 위쪽 골문에 넣으세요. 먼저 3골을 넣으면 승리해요.',
  '공 옆에서 쪼면 홀 쪽으로 자동 조준해요. 움직이는 장애물을 피해 각 홀을 5타 안에 끝내세요. 대시는 강타예요.',
  '쪼기로 공을 발사하고 좌우로 움직여 받으세요. 패들 양 끝으로 각도를 바꿔 목숨 3개로 블록 18개를 깨세요.',
  '불이 들어온 순서를 기억한 뒤 버튼 가까이에서 차례로 쪼세요. 5라운드에 도전하세요.',
  '색과 무늬를 보고 같은 발판으로 이동하세요. 시간이 끝날 때 발이 닿아야 해요. 12라운드를 버티세요.',
  '선물을 주워 반짝이는 우편함까지 65초 안에 4번 배달하세요. 가시에 닿으면 3초를 잃어요.',
  '자동으로 위쪽에 발사해요. 빨간 탄을 피하고 J로 부채꼴 사격, K로 회피하세요. 75초 안에 적 두 편대와 대장을 물리치세요.',
  'D·F로 공중, J·K로 지상을 공격하세요. 톱니는 반대편으로 피하고 금빛 피냐타는 연타하세요.',
];
const key='chorong-arcade-v1';
export type RecordBook={seeds:number;best:number[];volume:number;songs:number[];speed:number;offset:number};
const valid=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export function readBook():RecordBook{
  let data;
  try{data=JSON.parse(localStorage.getItem(key)||'null');}catch{/* storage unavailable */}
  const scores=(values:unknown,count:number)=>Array.from({length:count},(_,i)=>Array.isArray(values)&&valid(values[i])?values[i]:0);
  return {seeds:valid(data?.seeds)?data.seeds:0,best:scores(data?.best,games.length),
    volume:valid(data?.volume)&&data.volume<=1?data.volume:.48,songs:scores(data?.songs,3),
    speed:valid(data?.speed)&&data.speed>=1&&data.speed<=3?data.speed:1.4,
    offset:Number.isFinite(data?.offset)&&Math.abs(data.offset)<=100?data.offset:0};
}
export function saveBook(book:RecordBook){
  try{localStorage.setItem(key,JSON.stringify(book));return true;}catch{return false;}
}
export const trophies=(book:RecordBook)=>book.best.slice(1).map((v,i)=>v>=goals[i+1]);
