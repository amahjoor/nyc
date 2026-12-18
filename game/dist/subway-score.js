// Original two-hand parts. One score drives the contact points, the
// mallet rebounds and the sample clock. Positions are relative to the
// player of the instrument, facing +Z, left hand on the positive X side.
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
export const PAN_FRONT=.548;
export const PAN_ROWS=[
  [.181,.382],[.082,.464],[.222,.538],[.071,.601],[.177,.693],[.071,.747]
];
export const PAILS=[[.149,.538,.871],[.416,.476,.804],[.361,.718,.989]];
export function drumPoint(kind,sign,n){
  if(kind==='pan'){
    const [x,z]=PAN_ROWS[n],r=Math.hypot(x,z-PAN_FRONT);
    return [sign*x,.852+r*r*1.35+.036,z];
  }
  const [x,z,y]=PAILS[n];
  return [sign*x,y,z];
}

// Chromatic spelling is in MIDI note numbers. A pair of ascending
// whole-tone runs alternate across the bowl. The tune answers the lead
// with lower offbeats and opens out into a second eight-bar phrase.
const tune=[
  '4..76.49..7.6.4.', '2.4..6.4...2.4..', '7.9.7..6.4.1.4..', '2...2.4.6..7.9..',
  'b.9.7..6.4..2.4.', '1...4.2..1..7.9.', '6..4.2..4..6.4.2', '1....2.4...1....',
  '7.6.4..1.2.4..6.', '9..b..9.7..4.6..', '6.7..4.6.4.2.4..', '1.4..7..9..b.9..',
  'b..9.7.6..4.2.1.', '2.4.6..9...7.4..', '6.4..2.1.2..4.2.', '2...............'
];
const roots=[2,9,7,11,7,9,2,9,7,4,11,9,7,2,9,2];
const backbeats=[
  '0..2.0..1.20.0.2', '0.22..0.1..20.21', '0.2.0.021.20..2.', '0.2.0.1.1.2.1011',
  '0..20.2.12.0.2.0', '0.2.0..21..20.21', '0.02..0.1.20.021', '0..2.0..11021010'
];

export function subwayScore(kind,variation=0){
  const pan=kind==='pan',bpm=(pan?96:108)+[0,6,-4,9][variation%4];
  const step=60/(bpm*4),duration=step*16*32;
  const notes=[],hands=[[],[]];
  function note(cell,key,sign,strength){
    const at=(cell+(cell%2?.104:0))*step;
    const pad=pan?Math.floor(key/2):key;
    const row={at,pad,sign,strength,tone:pan?60+key+[0,2,5,-2][variation%4]:key};
    notes.push(row);hands[sign===1?1:0].push(row);
  }
  for(let i=0;i<32;i++){
    const bar=(i+variation*4)%16;
    const phrase=pan?tune[bar]:backbeats[bar%8];
    for(let k=0;k<16;k++){
      const cell=i*16+k;
      const mark=phrase[k],down=k%4===0;
      if(pan){
        const key=mark==='.'?null:parseInt(mark,12);
        const root=roots[bar];
        if(key!==null)note(cell,key,key%2?1:-1,down?.96:.79);
        if(k%8===0 && key!==root && (key===null || (key%2)!==(root%2))){
          note(cell,root,root%2?1:-1,.59);
        }else if(i>=16 && k%4===2 && key===null){
          const fifth=(root+7)%12;
          note(cell,fifth,fifth%2?1:-1,.49);
        }
      }else if(mark!=='.'){
        const pad=Number(mark);
        const sign=pad===2?1:pad===1?-1:k%2?1:-1;
        note(cell,pad,sign,down?1:.67+(cell*17%5)*.043);
        if(i>=16 && down)note(cell,pad===2?0:2,-sign,.64);
      }
    }
  }
  return {notes,hands,duration,bpm,kind};
}

export function malletAt(score,time,sign){
  const {kind,duration}=score;
  const hand=score.hands[sign===1?1:0];
  const t=time%duration;
  // Binary search also handles approaching a show midway through a song.
  let lo=0,hi=hand.length;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(hand[mid].at<=t)lo=mid+1;
    else hi=mid;
  }
  const last=hand[(lo+hand.length-1)%hand.length],next=hand[lo%hand.length];
  const age=t-last.at+(lo===0?duration:0),until=next.at-t+(lo===hand.length?duration:0);
  const u=ease(age/(age+until));
  const a=drumPoint(kind,sign,last.pad),b=drumPoint(kind,sign,next.pad);
  const up=Math.min(ease(age/.112),ease(until/.087));
  const y=mix(a[1],b[1],u),z=mix(a[2],b[2],u);
  const x=mix(a[0],b[0],u);
  const lift=up*(.202+.054*next.strength);
  const tip=[x,y+lift,z-.043*up];
  const reach=kind==='pan'?.279:.321;
  const roll=x-.199*sign;
  const dy=Math.max(-.068,Math.min(.222,1.087+up*.067-tip[1]));
  const dz=Math.sqrt(Math.max(.01,reach*reach-dy*dy));
  const twist=roll*2.17;
  return {tip,grip:[x-dz*Math.sin(twist),tip[1]+dy,tip[2]-dz*Math.cos(twist)]};
}
