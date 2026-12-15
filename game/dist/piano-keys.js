// One clock drives both hands and the wooden levers. X increases towards
// the bass. The world-space line of the keys can skew with the shop.
export const keyX=i=>(25.5-i)*.0235;
export const TOUCH=.864, KEY_TOP=.744, TRAVEL=.009;
// Sixteen bars. An eight-bar theme returns over the same changes, then
// the right hand answers it with a descending variation.
const part=[17,21,19,23,16,20,18,22,15,19,17,21,18,22,16,20,
  19,23,17,21,18,22,16,20,17,21,18,22,16,20,18,20];
const bass=[...part,...part];
const treble=[
  29,31,33,34,35,34,33,31,30,31,32,34,32,30,28,30,
  31,30,29,27,29,31,33,34,35,33,34,32,31,30,28,29,
  30,33,35,34,33,31,30,31,32,30,29,28,30,32,34,32,
  31,29,28,29,32,34,35,32,30,28,27,30,32,31,30,28,
  33,31,29,31,33,35,34,31,32,30,28,30,32,34,32,31,
  29,31,33,31,29,28,27,29,32,34,35,32,34,32,30,29,
  28,30,33,35,34,33,31,29,32,34,32,31,30,28,27,29,
  31,28,29,31,32,34,35,32,30,32,34,32,30,28,27,28
];
export const PHRASE=bass.length*.615;
const fingers=['ring','middle','index'];
const curve=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};

export function note(time,left){
  const score=left?bass:treble;
  const t=time/(left?.615:.3075)+(left?0:.263);
  const slot=Math.floor(t),u=t-slot;
  const key=score[slot%score.length],next=score[(slot+1)%score.length];
  const motion=curve((u-.488)/.512);
  const down=curve(u/.113)*(1-curve((u-.384)/.186));
  const lift=Math.sin(motion*Math.PI)*(.018+.005*Math.abs(key-next));
  // Crossing the run, lead with the finger nearer the next note.
  const finger=i=>fingers[Math.floor((left?i-15:35-i)/3)];
  return {key,slot:slot%score.length,progress:u,x:keyX(key+motion*(next-key)),down,lift,motion,finger:finger(key),next:finger(next)};
}

export function pianoClock(mesh,{start,end}){
  const pos=mesh.geometry.attributes.position,xyz=pos.array;
  const rest=xyz.slice(start,end),stride=rest.length/52;
  const clock={playhead:{time:0},performer:null};
  let changed=false;
  clock.step=dt=>{
    if(!(dt>0))return;
    const p=clock.performer,playing=p?.sitting && !p.escape && !p.gone;
    if(!playing && !changed)return;
    xyz.set(rest,start);
    if(playing){
      clock.playhead.time=(clock.playhead.time+dt)%PHRASE;
      for(const left of [true,false]){
        const {key,down}=note(clock.playhead.time,left),index=start+stride*key;
        for(let i=index+1;i<index+stride;i+=3)xyz[i]-=down*TRAVEL;
      }
    }
    changed=!!playing;
    // All moving positions are contiguous, even in a worker-built room.
    pos.clearUpdateRanges();
    pos.addUpdateRange(start,end-start);
    pos.needsUpdate=true;
  };
  return clock;
}
