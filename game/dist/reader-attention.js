import {seatHeight} from './seating.js';
import {readerScroll} from './handset-scroll.js';
import {messages,spacePoint,typeReply} from './handset-text.js';

const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const clamp=(x,max)=>Math.max(-max,Math.min(max,x));

// Don't leave a finger pressed on a moving feed or a key half struck.
// Stop at the first release. Let a reply keep enough of its original
// break to send and get both hands down before the next sip.
function pauseAt(cue){
  const {time,mode,rhythm,left,thread}=cue;
  let ready=time,end=time;
  if(mode==='scroll')ready=readerScroll(cue).free;
  if(mode==='text'){
    const {taps}=messages[thread];
    for(const key of taps)if(time>key.at-.069 && time<key.at+.092)ready=key.at+.092;
    end=taps.at(-1).at+.17;
  }
  const spare=time+left-Math.max(ready,end)-.89;
  if(spare>=.82)return {at:ready,duration:Math.min(spare,.93+.417*rhythm)};
}

// Pick a fixation on the same 352 x 740 display the hand is using.
// Glance at the next key a little ahead of the finger. At a space
// check the word just written, and after sending read the answer.
export function readingPoint(cue,touch){
  const {mode,reread,thread,rose}=cue;
  const time=cue.screenTime??cue.time;
  if(mode==='text'){
    const {taps,delay}=messages[thread];
    if(time<taps[0].at-.17)return [time<1.02?74:155,276];
    for(let i=0;i<taps.length;i++){
      const {at,point}=taps[i];
      if(time<at+.112)return point===spacePoint?[41+14*(i-1),441]:point;
    }
    const age=time-taps.at(-1).at;
    if(age<.65)return [272,333];
    if(age<delay+.24)return [53,388];
    return [age<delay+.49?92:125,388];
  }
  if(reread){
    const k=Math.floor(time/.83)%4;
    return k===0?[109,277]:k===1?[276,334]:[k===2?64:116,386];
  }
  // Keep the line under the eye while the page glides, then read
  // further down. The dark handset carries an album list, the light
  // one a map and directions to the bookstore.
  const shift=(touch.panel||0)*204;
  const step=Math.floor(time/(.64+.33*cue.seed));
  if(rose)return [step%2?151:218,187+(2+step%3)*99-shift];
  const row=step%4;
  return row===0?[232,326-shift]:row===1?[96,405-shift]:[160,519-shift];
}

// One short acknowledgment per check. Only the screen clock stops,
// never the table service, the breathing cycle or the seat reservation.
export function createReaderAttention(listenerEye){
  const memory=new WeakMap();
  let player=null,currentRoom=-1,eye;
  // The camera and player can be a handspan ahead of the floor marker.
  // Read the posed eyes only for a real exchange, once per frame.
  function target(x,y,z,c,s,there){
    if(eye===undefined)eye=listenerEye?.()||null;
    const valid=eye && Math.hypot(eye.x-player.x,eye.z-player.z)<.7 && Math.abs(eye.y-there)<.63;
    const dx=(valid?eye.x:player.x)-x,dz=(valid?eye.z:player.z)-z;
    return [dx*c-dz*s,(valid?eye.y:there)-y,dx*s+dz*c];
  }
  function begin(listener,room){
    player=listener;currentRoom=room;eye=undefined;
  }
  function notice(actor,cue,x,y,z,heading,height,room){
    glance(actor,cue,x,y,z,heading,height,room);
    const turn=actor.cafeQuestion;
    if(!turn)return;
    const time=cue.screenTime??cue.time;
    if(!turn.reading){
      turn.touching=cue.mode==='text'?typeReply(time,cue.thread).contact>0:
        cue.mode==='scroll' && cue.typing!==0 && readerScroll(cue).contact>0;
      return;
    }
    if(!player || currentRoom!==room)return;
    // An answer counts as the acknowledgment for this break. Keep the
    // pause already spent on eye contact, and retire the rest of it so
    // the guest doesn't look up twice when the held clock runs again.
    if(turn.last==null){
      memory.set(actor,{rhythm:cue.rhythm,last:cue.time,pause:{at:time,duration:cue.time-time}});
      turn.initialEyes=cue.glance?.eyes||0;
      turn.initialHead=cue.glance?.head||0;
    }
    const dx=player.x-x,dz=player.z-z,c=Math.cos(heading),s=Math.sin(heading);
    const here=y+.49*height,there=(player.y??0)+.928*(player.look?.height||player.height||1.735);
    // Leave a frame at rest before the screen clock starts again.
    const remaining=turn.duration-turn.age-.078;
    const eyes=Math.max(turn.initialEyes,ease(turn.age/.13))*ease((remaining-.13)/.23);
    const head=Math.max(turn.initialHead,ease((turn.age-.047)/.33))*ease(remaining/.377);
    const yaw=clamp(Math.atan2(dx*c-dz*s,dx*s+dz*c),1.21);
    const pitch=Math.atan2(here-there,Math.hypot(dx,dz));
    const limit=1.95*Math.max(0,turn.age-(turn.last??turn.age));
    turn.last=turn.age;
    turn.yaw=(turn.yaw??yaw)+clamp(yaw-(turn.yaw??yaw),limit);
    turn.pitch=(turn.pitch??pitch)+clamp(pitch-(turn.pitch??pitch),limit);
    cue.glance={eyes,head,release:turn.release,target:target(x,y,z,c,s,there),
      yaw:turn.yaw,pitch:turn.pitch,ending:ease(remaining/.39),
      answer:!turn.patio?turn.age:turn.started==null?undefined:turn.age-turn.started};
  }
  function glance(actor,cue,x,y,z,heading,height,room){
    const {time,rhythm,seed}=cue;
    if(actor.busTrip || actor.subway || actor.talkingTo && !actor.cafeQuestion?.patio || cue.greeted || rhythm<.19)return;
    let m=memory.get(actor);
    if(m && (m.rhythm!==rhythm || time<m.last)){
      memory.delete(actor);m=null;
    }
    const elapsed=m?time-m.last:0;
    if(m)m.last=time;

    // Look at somebody who has slowed down in front of the seat. People
    // passing the window or jogging through an aisle don't get a greeting.
    const here=y+.49*height;
    let nearby=false,yaw,pitch,level;
    if(player && room===currentRoom && time>.84 && cue.lift>.96 &&
        Math.hypot(player.velocityX||0,player.velocityZ||0)<.92){
      const dx=player.x-x,dz=player.z-z,d=Math.hypot(dx,dz);
      const c=Math.cos(heading),s=Math.sin(heading),ahead=dx*s+dz*c;
      if(d>.42 && d<1.93 && ahead>.51*d){
        const tall=player.look?.height||player.height||1.735;
        const seated=player.seat && !player.seat.leaving;
        const there=(player.y??0)+(seated?seatHeight(player.seat)+.49*tall:.928*tall);
        if(Math.abs(there-here)<.875){
          nearby=true;level=there;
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
      m.target=target(x,y,z,Math.cos(heading),Math.sin(heading),level);
    }
    const eyes=ease(age/.145)*ease((remaining-.16)/.226);
    const head=ease((age-.06)/.33)*ease(remaining/.351);
    cue.glance={head,eyes,yaw:m.yaw,pitch:m.pitch,target:m.target};
  }
  function listener(actor,x,y,z,heading){
    if(!player || actor.talkingTo!==player)return;
    return target(x,y,z,Math.cos(heading),Math.sin(heading),(player.y??0)+.928*(player.look?.height||player.height||1.735));
  }
  return {begin,notice,listener};
}
