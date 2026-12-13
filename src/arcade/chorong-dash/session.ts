import type {Note} from './types'
import type {Result} from './match'
export const defaults={offset:0,speed:1.3,music:72,sfx:65,stop:40,shake:65,hang:420,detail:true}
export type Tune=typeof defaults
export const settingsKey='chorong-dash-options-v1'
export function settings():Tune {
  try{return {...defaults,...JSON.parse(localStorage.getItem(settingsKey)||'{}')}}catch{return {...defaults}}
}
export class Session {
  readonly ctx=new AudioContext({latencyHint:'interactive'})
  readonly sessionGain=this.ctx.createGain()
  readonly bgm=this.ctx.createGain()
  readonly effects=this.ctx.createGain()
  private noise=this.ctx.createBuffer(1,Math.ceil(this.ctx.sampleRate*.4),this.ctx.sampleRate)
  private source?:AudioBufferSourceNode
  private origin=0
  private channel?:GainNode
  private compressor=this.ctx.createDynamicsCompressor()
  closing=false
  cleanupAt=0
  constructor(tune:Tune){
    const c=this.ctx
    this.bgm.connect(this.sessionGain);this.effects.connect(this.sessionGain)
    this.compressor.threshold.value=-10;this.compressor.ratio.value=5
    this.sessionGain.connect(this.compressor).connect(c.destination)
    this.sessionGain.gain.setValueAtTime(0,c.currentTime).linearRampToValueAtTime(.88,c.currentTime+.06)
    const a=this.noise.getChannelData(0)
    for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
    this.adjust(tune)
  }
  adjust(t:Tune){
    this.bgm.gain.setTargetAtTime(t.music/100,this.ctx.currentTime,.009)
    this.effects.gain.setTargetAtTime(t.sfx/100,this.ctx.currentTime,.009)
  }
  play(buffer:AudioBuffer,from:number){
    this.stop()
    const c=this.ctx,s=c.createBufferSource(),g=c.createGain()
    this.origin=c.currentTime-from
    const start=Math.max(c.currentTime,this.origin)
    g.gain.setValueAtTime(0,start).linearRampToValueAtTime(1,start+.012)
    s.buffer=buffer;s.connect(g).connect(this.bgm);s.start(start,Math.max(0,from))
    this.channel=g;this.source=s
    s.onended=()=>{s.disconnect();g.disconnect()}
  }
  get time(){return this.ctx.currentTime-this.origin}
  stop(){
    const now=this.ctx.currentTime
    this.channel?.gain.cancelScheduledValues(now).setTargetAtTime(0,now,.005)
    this.source?.stop(now+.035);this.source=undefined;this.channel=undefined
  }
  tone(hz:number,end:number,length:number,volume:number,at=this.ctx.currentTime){
    const c=this.ctx,g=c.createGain(),s=c.createOscillator()
    s.frequency.setValueAtTime(hz,at).exponentialRampToValueAtTime(end,at+length)
    g.gain.setValueAtTime(0,at).linearRampToValueAtTime(volume,at+.002).exponentialRampToValueAtTime(.0001,at+length)
    s.connect(g).connect(this.effects);s.start(at);s.stop(at+length+.005)
    s.onended=()=>{s.disconnect();g.disconnect()}
  }
  hit(note:Note,g:Result){
    if(g==='MISS'){this.tone(210,55,.15,.23);return}
    if(g==='TICK'||g==='MASH'){this.tone(g==='TICK'?1260:330,150,.06,.18);return}
    const dual=note.kind==='pair'||note.kind==='mash',air=note.lane===0||dual
    if(air){this.tone(1850,1200,.12,.12);this.tone(2950,2440,.15,.055)}
    if(!note.lane||dual)this.tone(460,182,.07,.18)
    if(note.lane||dual)this.tone(195,43,.21,.55)
    const c=this.ctx,t=c.currentTime,len=dual?.38:air?.16:.1
    const s=c.createBufferSource(),f=c.createBiquadFilter(),a=c.createGain()
    f.type=air?'highpass':'bandpass';f.frequency.value=air?5100:1550
    s.buffer=this.noise;s.connect(f).connect(a).connect(this.effects)
    a.gain.setValueAtTime(0,t).linearRampToValueAtTime(.36,t+.001).exponentialRampToValueAtTime(.001,t+len)
    s.start(t);s.stop(t+len);s.onended=()=>{s.disconnect();f.disconnect();a.disconnect()}
  }
  close(after:()=>void){
    if(this.closing)return
    this.closing=true;this.cleanupAt=performance.now()+55
    const t=this.ctx.currentTime,g=this.sessionGain.gain
    g.cancelScheduledValues(t).setValueAtTime(g.value,t).linearRampToValueAtTime(0,t+.04)
    if(this.source)this.source.stop(t+.05)
    setTimeout(()=>{
      for(const n of [this.channel,this.source,this.bgm,this.effects,this.sessionGain,this.compressor])n?.disconnect()
      void this.ctx.close();after()
    },55)
  }
}
