import {scores} from './recital-scores.js';
import {pianoKey} from './piano-layout.js';

export const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const programs=[],lead=.92,rest=2.26;

// Pitches in a held chord share one wrist until the last finger lifts.
// A note can enter that chord after another finger has already struck.
function hand(rows,left){
  const groups=[];
  for(const [at,up,key,finger,velocity,off] of rows){
    const n={at:at*.001,up:up*.001,key,finger,velocity,off:off*.001,left,k:pianoKey(key)};
    let g=groups.at(-1);
    if(!g || g.up<=n.at){
      g={at:n.at,up:n.up,notes:[],left};
      groups.push(g);
    }
    g.notes.push(n);
    g.up=Math.max(g.up,n.up);
  }
  return groups;
}

export function recital(index=0){
  if(programs[index])return programs[index];
  const s=scores[index],left=hand(s.left,true),right=hand(s.right,false);
  const notes=[...left,...right].flatMap(g=>g.notes).sort((a,b)=>a.at-b.at);
  return programs[index]={title:s.title,composer:s.composer,subtitle:s.key,duration:s.duration*.001,left,right,notes};
}

export function performanceClock(){
  return {index:0,time:-lead,playing:false};
}

function cue(head,index){
  head.previous={index:head.index,time:head.time};
  head.index=index;
  head.time=-lead;
  head.revision=(head.revision||0)+1;
}

export function concertProgram(clock){
  const head=clock.playhead;
  function available(sim){
    const actor=clock.performer,view=sim.doorway;
    if(!sim.room || view?.group?.userData?.recital!==clock || view.closed || view.handoff ||
      sim.player.armed || !actor?.sitting || actor.gone || actor.escape)return false;
    return sim.seat?!sim.seat.leaving:Math.hypot(actor.x-sim.player.x,actor.z-sim.player.z)<2.76;
  }
  function hint(sim){
    if(!available(sim))return '';
    return recital(head.index).title+'   ·   G · Request a piece';
  }
  function request(sim,interaction){
    if(!available(sim))return false;
    const now=recital(head.index);
    const rows=scores.map((score,i)=>({
      name:score.title,note:score.composer.split(' ').at(-1)+(i===head.index?' · Restart':''),index:i
    }));
    interaction.openList('Request a piece',rows,row=>{
      if(available(sim))cue(head,row.index);
    },{message:'Now playing '+now.title+' by '+now.composer,available:()=>available(sim)});
    return true;
  }
  return {hint,request};
}

export function advanceSong(head,dt){
  head.time+=dt;
  while(head.time>=recital(head.index).duration+rest){
    const excess=head.time-recital(head.index).duration-rest;
    cue(head,(head.index+1)%scores.length);
    head.time+=excess;
  }
  if(head.time>=0)head.previous=null;
}

// First event at or after a time. Supports opening a door halfway through
// a passage and resuming after the room has been out of sight.
export function firstAt(events,time){
  let lo=0,hi=events.length;
  while(lo<hi){
    const i=(lo+hi)>>1;
    if(events[i].at<time)lo=i+1;
    else hi=i;
  }
  return lo;
}

export function pressure(note,time){
  const rise=Math.min(.044,.35*(note.up-note.at));
  return ease((time-note.at+.033)/.033)*ease((note.up-time)/rise);
}

export function handFrame(groups,t){
  const i=firstAt(groups,t);
  const from=groups[Math.max(0,i-1)],to=groups[Math.min(i,groups.length-1)];
  const interval=to.at-from.at;
  const end=to.at-Math.min(.028,interval*.2);
  const start=Math.max(from.at+Math.min(.031,interval*.23),Math.min(from.up-.112,end-.107),end-.556);
  const motion=from===to?0:ease((t-start)/(end-start));
  return {from,to,motion};
}

export function pressedKeys(head,apply){
  const song=recital(head.index),t=head.time;
  for(const groups of [song.left,song.right]){
    const index=firstAt(groups,t+.033);
    for(let j=Math.max(0,index-2);j<index;j++){
      const group=groups[j];
      if(group.up<=t)continue;
      for(const note of group.notes){
        const down=pressure(note,t);
        if(down>0)apply(note,down);
      }
    }
  }
}
