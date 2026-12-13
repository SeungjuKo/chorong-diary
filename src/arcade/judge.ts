export type Note={lane:number;time:number;end?:number};
export const verdicts=['PERFECT','GREAT','GOOD','MISS'];
export function grade(diff:number){
  const d=Math.abs(diff);
  return d<=32+1e-8?0:d<=62+1e-8?1:d<=95+1e-8?2:3;
}
export class Judge {
  lanes=Array.from({length:4},()=>new Array<Note>());
  indices=[0,0,0,0];
  holds=[false,false,false,false];
  counts=[0,0,0,0];
  bias=0;sampleCount=0;
  life=100;combo=0;maxCombo=0;total=0;earned=0;extras=0;
  private emit:(lane:number,grade:number,ms:number)=>void;
  constructor(notes:readonly Note[],emit:Judge['emit']){
    this.emit=emit;
    for(const note of notes){
      this.lanes[note.lane].push(note);
      this.total+=note.end===undefined?1:2;
    }
  }
  get accuracy(){return 100*this.earned/(this.total+this.extras);}
  get rank(){
    const a=this.accuracy;
    return !this.life?'F':a>=98?'S+':a>=94?'S':a>=87?'A':a>=78?'B':a>=65?'C':'F';
  }
  get badge(){return this.counts[0]===this.total&&!this.extras?'ALL PERFECT':this.maxCombo===this.total&&!this.extras?'FULL COMBO':'';}
  result(i:number,g:number,diff:number){
    if(!this.life)return;
    if(g<3){
      this.sampleCount++;
      this.bias+=(diff-this.bias)/this.sampleCount;
    }
    this.counts[g]++;
    this.earned+=[1,.75,.35,0][g];
    this.combo=g<2?this.combo+1:0;
    this.maxCombo=Math.max(this.maxCombo,this.combo);
    this.life=Math.min(100,Math.max(0,this.life+[1.5,.5,-2,-15][g]));
    this.emit(i,g,diff);
  }
  expire(i:number,t:number){
    while(this.life){
      const n=this.lanes[i][this.indices[i]];
      if(!n)return;
      const diff=(t-(this.holds[i]?n.end!:n.time))*1000;
      if(diff<=95+1e-8)return;
      const missedHead=n.end!==undefined&&!this.holds[i];
      this.indices[i]++;this.holds[i]=false;
      this.result(i,3,diff);
      if(missedHead)this.counts[3]++;
    }
  }
  input(i:number,down:boolean,t:number){
    const before=this.indices[i];
    this.expire(i,t);
    if(!this.life)return;
    const n=this.lanes[i][this.indices[i]];
    if(!down){
      if(!this.holds[i])return;
      const ms=(t-n.end!)*1000;
      this.holds[i]=false;this.indices[i]++;
      this.result(i,grade(ms),ms);
    }else if(!this.holds[i]){
      const ms=n?(t-n.time)*1000:Infinity;
      if(grade(ms)===3){
        if(before===this.indices[i]&&t>=-.095){
          this.extras++;this.result(i,3,n?ms:Math.max(96,(t-(this.lanes[i].at(-1)?.time??0))*1000));
        }
        return;
      }
      if(n.end!==undefined)this.holds[i]=true;else this.indices[i]++;
      this.result(i,grade(ms),ms);
    }
  }
}
