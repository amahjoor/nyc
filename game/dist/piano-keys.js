import {performanceClock,concertProgram,advanceSong,pressedKeys} from './recital.js';
import {roomPoint} from './room.js';
import {BACK,FIRST_KEY} from './piano-layout.js';

export function pianoClock(room,mesh,{marks}){
  const pos=mesh.geometry.attributes.position,xyz=pos.array;
  const start=marks[0],end=marks.at(-1),rest=xyz.slice(start,end);
  const piano=room.things.find(t=>t.shape==='grandPiano');
  const facing=piano.face[0],ux=facing*room.tx,uz=facing*room.tz;
  const [px,pz]=roomPoint(room,piano.a+facing*BACK,piano.b);
  const playhead=performanceClock(),clock={playhead,performer:null};
  clock.program=concertProgram(clock);
  let moving=false;
  function press(n,down){
    const i=n.key-FIRST_KEY;
    const sine=down*n.k.travel/(n.k.front-BACK),cosine=Math.sqrt(1-sine*sine);
    // Rotate the full key around its rear hinge. The notched section of
    // a white key stays attached to the front under the moving sharps.
    const top=rest[marks[i]-start+1]+(n.k.black?.052:.028);
    for(let j=marks[i];j<marks[i+1];j+=3){
      const lever=(xyz[j]-px)*ux+(xyz[j+2]-pz)*uz,height=xyz[j+1]-top;
      const shift=height*sine+lever*(cosine-1);
      xyz[j]+=shift*ux;
      xyz[j+1]=top+height*cosine-lever*sine;
      xyz[j+2]+=shift*uz;
    }
    moving=true;
  }
  clock.step=dt=>{
    if(!(dt>0))return;
    const p=clock.performer;
    playhead.playing=!!(p?.sitting && !p.escape && !p.gone);
    const released=moving;
    if(moving)xyz.set(rest,start);
    moving=false;
    if(playhead.playing){
      advanceSong(playhead,dt);
      pressedKeys(playhead,press);
    }
    if(!released && !moving)return;
    pos.clearUpdateRanges();
    pos.addUpdateRange(start,end-start);
    pos.needsUpdate=true;
  };
  return clock;
}
