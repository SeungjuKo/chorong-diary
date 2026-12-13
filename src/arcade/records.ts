export const games=['핑크 다락방','하늘섬 링 글라이딩','간식 바구니 디펜스','리듬 콕콕! 씨앗 파티'];
export const goals=[0,1200,1800,2500];
const key='chorong-arcade-v1';
export type RecordBook={seeds:number;best:number[];volume:number};
const valid=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export function readBook():RecordBook{
  try{
    const saved=JSON.parse(localStorage.getItem(key)||'null');
    if(saved&&valid(saved.seeds)&&valid(saved.volume)&&saved.volume<=1&&Array.isArray(saved.best)&&saved.best.length===4&&saved.best.every(valid))return saved;
  }catch{/* Browser storage can be disabled. */}
  return {seeds:0,best:[0,0,0,0],volume:.48};
}
export function saveBook(book:RecordBook){
  try{localStorage.setItem(key,JSON.stringify(book));return true;}catch{return false;}
}
export const trophies=(book:RecordBook)=>book.best.slice(1).map((v,i)=>v>=goals[i+1]);
