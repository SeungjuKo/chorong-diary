import type {Lane,Note} from './types'
export type Result='PERFECT'|'GREAT'|'MISS'|'DODGE'|'MASH'|'TICK'
type Emit=(note:Note,grade:Result,ms:number,time:number)=>void
export const grade=(ms:number)=>Math.abs(ms)<=32.000001?'PERFECT':Math.abs(ms)<=65.000001?'GREAT':'MISS'
export class Match {
  hp=250; combo=0; best=0; score=0; energy=0; feverEnd=-Infinity
  perfect=0; great=0; missed=0; passes=0; extra=0
  index=0; mash=0; holding=false
  private up=-Infinity
  private ascent=-Infinity
  private first?:{lane:Lane,t:number}
  private nextTick=0
  private head=0
  private lastEmpty=-Infinity
  readonly notes:Note[]
  private emit:Emit
  private beat:number
  constructor(notes:Note[],bpm:number,emit:Emit){
    this.notes=notes;this.emit=emit;this.beat=60/bpm
  }
  get current(){return this.notes[this.index]}
  get accuracy(){return 100*(this.perfect+this.great*.7+this.passes)/Math.max(1,this.notes.length+this.extra)}
  get rank(){const a=this.accuracy;return !this.hp?'F':a>=98?'S+':a>=94?'S':a>=87?'A':a>=78?'B':a>=65?'C':'F'}
  get badge(){return !this.hp||this.index!==this.notes.length||this.missed?'':this.great?'FULL COMBO':'ALL PERFECT'}
  get quota(){const n=this.current;return n?.kind==='mash'?Math.ceil((n.end!-n.time)*5):0}
  y(t:number,hang:number){
    if(this.holding)return this.current.lane===0?1.85:-1.15
    const age=t-this.up
    return -1.15+3*Math.max(0,Math.min(1,(t-this.ascent)/.025,1-(age-hang/1000)/.085))
  }
  private award(n:Note,g:Result,t:number,ms=0){
    if(g==='MISS'){
      this.combo=0;this.missed++
      this.hp=Math.max(0,this.hp-(n.kind==='saw'?35:25))
    }else{
      if(g==='PERFECT')this.perfect++
      if(g==='GREAT')this.great++
      if(g==='DODGE')this.passes++
      if(n.kind==='heal')this.hp=Math.min(250,this.hp+15)
      this.best=Math.max(this.best,++this.combo)
      if(t>=this.feverEnd){
        this.energy+=g==='TICK'||g==='MASH'?1:4
        if(this.energy>=100){this.feverEnd=t+8;this.energy=0}
      }
      const base={PERFECT:500,GREAT:320,DODGE:650,TICK:60,MASH:80}[g]
      this.score+=Math.round((base+Math.min(this.combo,100))*(t<this.feverEnd?1.5:1))
    }
    this.emit(n,g,ms,t)
  }
  private finish(g:Result,t:number,ms=0){
    const n=this.current
    this.index++;this.holding=false;this.first=undefined;this.mash=0
    this.award(n,g,t,ms)
  }
  update(t:number,hang:number){
    while(this.hp&&this.current){
      const n=this.current
      if(n.kind==='saw'){
        if(t<n.time)break
        this.finish((this.y(n.time,hang)>.35?0:1)===n.lane?'MISS':'DODGE',t)
      }else if(n.kind==='mash'){
        if(t<n.end!)break
        this.finish(this.mash>=this.quota?'PERFECT':this.mash>=this.quota*.65?'GREAT':'MISS',t)
      }else if(this.holding){
        while(this.nextTick<=t&&this.nextTick<n.end!-.001){
          this.award(n,'TICK',this.nextTick);this.nextTick+=this.beat/4
        }
        if(t<n.end!)break
        this.finish(grade(this.head),t,this.head)
      }else if(t>n.time+.075000001||this.first&&t>this.first.t+.035000001)this.finish('MISS',t,(t-n.time)*1000)
      else break
    }
  }
  press(lane:Lane,t:number,hang:number){
    // At the exact hazard crossing, a ground snap changes lanes before collision.
    if(this.current?.kind==='saw'&&this.current.time===t&&lane===1)this.up=-Infinity
    this.update(t,hang)
    if(!this.hp)return
    const n=this.current
    if(lane===1)this.up=-Infinity
    else {
      if(t-this.up>hang/1000)this.ascent=t
      this.up=t
    }
    if(!n)return
    if(this.holding){
      if(lane!==n.lane)this.finish('MISS',t,(t-n.end!)*1000)
      return
    }
    const ms=(t-n.time)*1000
    if(n.kind==='saw'&&ms>=-hang){
      if(n.lane===lane&&ms>=-65)this.finish('MISS',t,ms)
      return
    }
    if(n.kind==='mash'&&ms>=-65){
      this.mash++;this.award(n,'MASH',t);return
    }
    if(grade(ms)!=='MISS'){
      if(n.kind==='pair'){
        if(!this.first){this.first={lane,t};return}
        if(this.first.lane===lane)return
        const other=(this.first.t-n.time)*1000
        const worst=Math.abs(other)>Math.abs(ms)?other:ms
        this.finish(grade(worst),t,worst);return
      }
      if(n.lane===lane){
        if(n.kind==='hold'){
          this.holding=true;this.nextTick=n.time+this.beat/4;this.head=ms
          this.award(n,'TICK',t,ms)
        }else this.finish(grade(ms),t,ms)
        return
      }
    }
    // Allow a free lane change before a hazard, penalize repeated empty attacks.
    if(t>=0&&t-this.lastEmpty<.14){
      this.extra++;this.award({time:t,lane,kind:'tap'},'MISS',t,ms)
    }
    this.lastEmpty=t
  }
  release(lane:Lane,t:number,hang:number){
    this.update(t,hang)
    if(this.holding&&lane===this.current.lane){
      const early=(t-this.current.end!)*1000
      const ms=Math.abs(early)>Math.abs(this.head)?early:this.head
      this.finish(grade(ms),t,ms)
    }
  }
}
