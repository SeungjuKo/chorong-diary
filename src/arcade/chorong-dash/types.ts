export type Lane=0|1
export type Note={lane:Lane,time:number,end?:number,kind:'tap'|'pair'|'saw'|'hold'|'mash'|'curve'|'heal'}
