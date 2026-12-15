import {readFileSync,writeFileSync} from 'node:fs';
import {readScore} from './midi.mjs';
import {assignFingers} from './fingering.mjs';

// LilyPond's MIDI contains both endings in written order, with no repeats.
// Sixteenth positions are counted from the pickup. Play the first ending,
// go back to the sign, then skip that ending on the way through.
const eliseSections=[[0,48],[0,44],[48,138],[54,132],[138,626]];
const phrases=[
  {id:'elise',title:'Für Elise',composer:'Ludwig van Beethoven',key:'WoO 59',sections:eliseSections,bpm:72},
  {id:'bach',title:'Prelude in C major',composer:'Johann Sebastian Bach',key:'BWV 846',sections:[[0,560]],bpm:60}
];

function expand(track,piece){
  let shift=0;
  const notes=[];
  for(const [a,b] of piece.sections){
    const delta=(shift-a)*96;
    for(const e of track.events){
      if(e.at<a*96 || e.at>=b*96)continue;
      if(e.end>b*96)throw Error('Note crosses ending');
      notes.push({at:e.at+delta,end:e.end+delta,key:e.key});
    }
    shift+=b-a;
  }
  return notes;
}

// Shape phrase endings and take a little time over the return of the
// melody. Both hands share this map, even in the grace notes and triplets.
function timing(piece,n){
  const elise=piece.id==='elise',beat=15000/piece.bpm;
  const clock=[0];
  for(let j=0;j<n;j++){
    const phrase=j%(elise?24:32);
    const hesitation=elise?Math.max(0,1-Math.abs(phrase-21)/3):Math.max(0,(phrase-27)/4);
    const breathe=.018*Math.sin(j*.084)+.012*Math.cos(j*.19);
    const rit=Math.max(0,1-(n-j)/20);
    const pace=1+breathe+.056*hesitation+rit*rit*.65;
    clock.push(clock[j]+beat*pace);
  }
  return tick=>{
    const t=tick/96,i=Math.floor(t),u=t-i;
    return Math.round(clock[i]*(1-u)+(clock[i+1]||0)*u);
  };
}

function compile(piece){
  const tracks=readScore(new URL(piece.id+'.mid',import.meta.url));
  const n=piece.sections.reduce((k,[a,b])=>k+b-a,0);
  const ms=timing(piece,n),elise=piece.id==='elise',duration=ms(n*96);
  function staff(left){
    const track=tracks.find(t=>(left?/^(down|lower)/:/^(up|upper)/).test(t.info[0]));
    const notes=expand(track,piece);
    if(elise && !left){
      for(let i=0;i<notes.length;i++){
        const start=[76,75,76,75,76,71,74,72,69];
        if(start.every((m,j)=>notes[i+j]?.key===m))
          [5,4,5,4,5,2,4,3,1].forEach((f,k)=>notes[i+k].force=f);
      }
    }
    assignFingers(notes,left);
    // Give the short appoggiatura time to sound, stealing from the
    // preceding sustained note without displacing the following beat.
    const grace=notes.find(e=>e.end-e.at<15);
    const graceTime=grace?ms(grace.end)-61:null;
    return notes.map(e=>{
      const t=e.at/96,at=e===grace?graceTime:ms(e.at);
      const end=grace && Math.abs(e.end-grace.at)<=1?graceTime:ms(e.end);
      const phrase=t/(elise?48:64);
      const bar=elise?6:16;
      const accent=(t+(elise?4:0))%bar===0?9:0;
      const peak=elise?(t>292&&t<376||t>457&&t<557?12:0):Math.min(13,t/41);
      const quiet=Math.max(0,1-(n-t)/45)*16;
      const velocity=Math.round(74+accent+peak+6*Math.sin(phrase*3.142-.418)+
        3*Math.cos(t*.57)-quiet-(left?10:0));
      // Brief articulation between consecutive attacks. Sustain the bass
      // through its broken chord even when the finger has already lifted.
      const hold=end-at;
      const lifted=end-Math.round(Math.min(hold*.158,hold>319?53:33));
      const pedal=elise && left && hold<329?Math.round((15000/piece.bpm)*(.74+(bar-(t+4)%bar)*.46)):0;
      const ring=Math.max(lifted+75,at+pedal);
      return [at,lifted,e.key,e.finger,velocity,ring];
    });
  }
  const {id,title,composer,key}=piece;
  return {id,title,composer,key,duration,left:staff(true),right:staff(false)};
}

const scores=phrases.map(compile);
const path=new URL('../../dist/recital-scores.js',import.meta.url);
let source='// Generated from two public-domain Mutopia scores by scripts/recital/build.mjs.\n';
source+='// Each note is [strike ms, lift ms, MIDI pitch, finger, velocity, damp ms].\n';
source+='export const scores=[\n';
for(const {left,right,...info} of scores){
  const format=notes=>notes.map(n=>JSON.stringify(n)).join(',\n    ');
  source+='  '+JSON.stringify(info).slice(0,-1)+',\n  left:[\n    '+format(left)+'\n  ],\n  right:[\n    '+format(right)+'\n  ]},\n';
  console.log(info.title,info.duration+'ms',left.length+' left',right.length+' right');
}
source+='];\n';
if(process.argv.includes('--check')){
  if(readFileSync(path,'utf8')!==source)throw Error('Piano score out of date');
}else writeFileSync(path,source);
