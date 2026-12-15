import {seatHeight} from './seating.js';
import {scrollPage} from './handset-scroll.js';
import {messages} from './handset-text.js';

const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const clamp=(x,max)=>Math.max(-max,Math.min(max,x));

// Don't leave a finger pressed on a moving feed or a key half struck.
// Stop at the first release. Let a reply keep enough of its original
// break to send and get both hands down before the next sip.
function pauseAt(cue){
  const {time,mode,rhythm,left,thread}=cue;
  let ready=time,end=time;
  if(mode==='scroll')ready=scrollPage(time,rhythm).free;
  if(mode==='text'){
    const {taps}=messages[thread];
    for(const key of taps)if(time>key.at-.069 && time<key.at+.092)ready=key.at+.092;
    end=taps.at(-1).at+.17;
  }
  const spare=time+left-Math.max(ready,end)-.89;
  if(spare>=.82)return {at:ready,duration:Math.min(spare,.93+.417*rhythm)};
}

// One short acknowledgment per check. Only the screen clock stops,
// never the table service, the breathing cycle or the seat reservation.
export function createReaderAttention(){
  const memory=new WeakMap();
  let player=null,currentRoom=-1;
  function begin(listener,room){
    player=listener;currentRoom=room;
  }
  function notice(actor,cue,x,y,z,heading,height,room){
    const {time,rhythm,seed}=cue;
    if(actor.busTrip || actor.subway || actor.talkingTo || rhythm<.19)return;
    let m=memory.get(actor);
    if(m && (m.rhythm!==rhythm || time<m.last)){
      memory.delete(actor);m=null;
    }
    const elapsed=m?time-m.last:0;
    if(m)m.last=time;

    // Look at somebody who has slowed down in front of the seat. People
    // passing the window or jogging through an aisle don't get a greeting.
    const here=y+.49*height;
    let nearby=false,yaw,pitch;
    if(player && room===currentRoom && time>.84 && cue.lift>.96 &&
        Math.hypot(player.velocityX||0,player.velocityZ||0)<.92){
      const dx=player.x-x,dz=player.z-z,d=Math.hypot(dx,dz);
      const c=Math.cos(heading),s=Math.sin(heading),ahead=dx*s+dz*c;
      if(d>.42 && d<1.93 && ahead>.51*d){
        const tall=player.look?.height||player.height||1.735;
        const seated=player.seat && !player.seat.leaving;
        const there=(player.y??0)+(seated?seatHeight(player.seat)+.49*tall:.928*tall);
        if(Math.abs(there-here)<.875){
          nearby=true;
          yaw=Math.atan2(dx*c-dz*s,ahead);
          pitch=Math.atan2(here-there,d);
        }
      }
    }
    if(!m?.pause){
      if(!nearby || cue.left<1.71){if(m)memory.delete(actor);return;}
      if(!m || elapsed>.3){
        memory.set(actor,{rhythm,since:time,last:time});
        return;
      }
      if(time-m.since<.18+.27*seed)return;
      m.pause=pauseAt(cue);
      if(!m.pause)return;
      m.yaw=yaw;m.pitch=pitch;
    }
    const {pause}=m;
    const age=time-pause.at;
    if(age<0){
      if(!nearby)memory.delete(actor);
      return;
    }
    const remaining=Math.min(pause.duration-age,cue.left-.39);
    cue.screenTime=time-Math.min(age,pause.duration);
    if(remaining<=0)return;
    if(nearby){
      m.yaw+=clamp(yaw-m.yaw,elapsed*1.54);
      m.pitch+=clamp(pitch-m.pitch,elapsed*1.19);
    }
    const eyes=ease(age/.145)*ease((remaining-.16)/.226);
    const head=ease((age-.06)/.33)*ease(remaining/.351);
    cue.glance={head,eyes,yaw:m.yaw,pitch:m.pitch};
  }
  return {begin,notice};
}
