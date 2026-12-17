import {activeDJ} from './record-player.js';
import {danceStep} from './music-motion.js';
import {qslerp} from './body.js';

// The final local skeleton already travels with the multiplayer pose.
// Use the playing record's beat, including its measured downbeat offset.
export function createClubDance(){
  let current=null,step=0,weight=0,playing=false;
  function deckAt(sim){
    const r=sim.room,p=sim.player;
    if(!r?.finish?.dance || !r.finish.console || sim.seat || sim.ending ||
      p.mode!=='walk' || p.armed || p.move || p.reaction || p.swing || p.stealth || p.guard>0 ||
      p.grounded===false || p.speed>.45 || sim.shopping?.eating || sim.shopping?.stockInHand ||
      r.b<1.84 || r.b>r.depth-1.72 || Math.abs(r.a)>Math.min(1.82,r.width*.5-1.83))return null;
    return activeDJ(sim.doorway);
  }
  function toggle(sim){
    if(playing){playing=false;return true;}
    const deck=deckAt(sim);
    if(!deck)return false;
    const style=step++%3;
    current={deck,style,lead:step%2?1:-1,bpm:deck.bpm,delay:0,energy:[.85,.98,.71][style]};
    playing=true;
    return true;
  }
  function apply(sim,rig,pose,dt,free){
    if(!current)return;
    if(!free || current.deck!==deckAt(sim))playing=false;
    // A fall, weapon or grab immediately owns the hands. The ordinary
    // start and stop ease from the current animation for a quarter beat.
    if(sim.player.reaction || sim.player.armed || !sim.room || sim.seat){current=null;weight=0;return;}
    weight=Math.min(1,Math.max(0,weight+(playing?3.64:-5)*dt));
    if(weight===0){if(!playing)current=null;return;}
    if(weight===1){danceStep(rig,pose,current,sim.elapsed);return;}
    const mix=weight*weight*(3-2*weight);
    const q=pose.q.map(b=>b.slice()),hips=pose.pelvis.slice();
    danceStep(rig,pose,current,sim.elapsed);
    for(let i=0;i<q.length;i++)pose.q[i]=qslerp(q[i],pose.q[i],mix);
    for(let i=0;i<3;i++)pose.pelvis[i]=hips[i]+(pose.pelvis[i]-hips[i])*mix;
  }
  return {toggle,apply,available:sim=>!!deckAt(sim),get playing(){return playing;}};
}
