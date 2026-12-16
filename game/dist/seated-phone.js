import {sipElapsed} from './service-timing.js';

const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
const mix=i=>{
  i=Math.imul(i^(i>>>16),0x7feb352d);
  i=Math.imul(i^(i>>>15),0x846ca68b);
  return (i^(i>>>16))>>>0;
};

// The choice belongs to the guest. It mustn't advance the shop random
// stream, change the next purchase or depend on when the camera got here.
function identity(look){
  return mix(Math.round(look.height*1e7)+13133*(look.member||0));
}

const hasRoseCase=key=>key%7<3;
export const roseCase=look=>hasRoseCase(identity(look));

function action(hash,longEnough){
  const choice=(hash>>>9)%10;
  return choice<2?'read':choice<6 && longEnough?'text':'scroll';
}
const chat=hash=>(hash>>>14)&1;

// Short stays can have just one free interval, unlike the regulars
// already in the room. Reserve it only after the staff member is free.
export function phoneBreak(visit,betweenBites=false){
  const look=visit.person.look;
  if(!(look?.height>1.46))return;
  const hash=mix(identity(look)+visit.number);
  // Pick one moment during a meal. Someone who checked over the
  // kitchen wait will leave the phone alone once the food arrives.
  const choice=hash%100;
  if(betweenBites){
    if(visit.mode!=='restaurant' || choice<55 || choice>=88)return;
  }else if(choice>=(visit.mode==='cafe'?78:55))return;
  const start=visit.view.lastServiceTime;
  const duration=6.43+4.56*(hash/4294967296);
  return {start,end:start+duration,duration,hash};
}

export function pocketPhone(visit){
  const pause=visit.phoneBreak;
  if(pause)pause.end=Math.min(pause.end,visit.view.lastServiceTime+.65);
}

// A reaction, an actual conversation or a prop in either hand takes
// priority in the figure renderer. An unrelated seated task is never
// inferred to be a break (e.g. an interview or a visit to the barber).
export function seatedCheck(actor,look,time){
  const {seat,visit,tableGlass:mark,busTrip}=actor;
  if(!seat || seat.leaving || (seat.weight??1)<.999 || actor.rising || actor.player ||
    (actor.onTransport || actor.contactActor) && !busTrip || actor.busPassenger || actor.onPhone ||
    actor.suspendCarry || actor.escape || actor.gone || actor.talkingTo && !actor.cafeQuestion?.patio || actor.reaction ||
    actor.serviceOwner || actor.piano || actor.laptop || actor.reading || actor.manicure || !(look?.height>1.46))return;
  const key=identity(look);
  let age,left,hash,duration,cycle=0,chance=73;
  if(visit){
    const pause=visit.phoneBreak;
    // If the player spoke during the bite, wait for the answer before
    // taking the phone out, even when several service steps precede a draw.
    if(!pause || visit.bailed || visit.interrupted || actor.cafeQuestion?.waitingForBreak ||
      visit.task?.sip || visit.task?.meal)return;
    hash=pause.hash;
    duration=pause.duration;
    age=visit.view.lastServiceTime-pause.start;
    left=pause.end-visit.view.lastServiceTime;
  }else if(actor.patioStop){
    // Short rests have room for one check, with a moment to settle
    // and another to pocket the phone before standing.
    const stop=actor.patioStop;
    hash=mix(key);
    if(hash%100>=78)return;
    duration=6.6+hash/4294967296*4.1;
    const sip=stop.sip||0;
    age=stop.age-sip-.74-(key%202)*.01;
    left=Math.min(duration-age,stop.duration-stop.age-sip-.68);
  }else if(busTrip){
    // The ride clock pauses with the game, including outside the camera.
    // Leave a moment to settle and put the phone away ahead of this
    // rider's own stop. Passing a different stop never restarts a reply.
    const period=16.7+key/4294967296*11.3;
    const elapsed=busTrip.age-.72-(key%311)*.01;
    if(!(elapsed>0))return;
    cycle=Math.floor(elapsed/period);
    hash=mix(key+cycle);
    if(hash%100>=chance)return;
    age=elapsed-period*cycle;
    // Use the original allotment for a new check. A delay in traffic
    // can lengthen the ride without revealing a half-typed text.
    if(busTrip.scheduled-(busTrip.age-age)<4.72)return;
    duration=6.6+hash/4294967296*4.1;
    left=Math.min(duration-age,busTrip.remaining-.42);
  }else if(mark){
    if(mark.timed)return;
    const elapsed=sipElapsed(mark,time);
    age=elapsed-mark.duration-.24;
    left=mark.interval-elapsed-.34;
    chance=66;
    cycle=Math.floor(((mark.heldAt??time)+mark.offset)/mark.interval);
    hash=mix(key+cycle);
    if(hash%100>=chance)return;
  }else{
    if(!actor.subway && (!actor.spot || actor.spot.treadmill || actor.spot.station || actor.spot.fixture?.spa))return;
    const period=16.7+13.9*(key/4294967296);
    const phase=time/period+(key%343)/343;
    cycle=Math.floor(phase);
    hash=mix(key+cycle);
    if(hash%100>=chance)return;
    age=(phase-cycle)*period;
    left=6.6+hash/4294967296*4.1-age;
  }
  if(!(age>0 && left>0))return;
  const seed=key/4294967296;
  const longEnough=(duration??age+left)>=5.7;
  let mode=action(hash,longEnough);
  // On a second check show the message they just exchanged. Derive
  // that history from the same schedule even after leaving the room.
  // One-off customers and newly boarded riders have no earlier checks.
  let reread=false;
  if(mode!=='scroll' && longEnough){
    for(let back=1;back<=3 && back<=cycle;back++){
      const previous=mix(key+cycle-back);
      if(previous%100<chance && chat(hash)===chat(previous) && action(previous,longEnough)==='text'){
        mode='read';
        reread=true;
        break;
      }
    }
  }
  const pocket=ease(Math.min(age/.24,left/.18));
  const lift=ease(Math.min((age-.24)/(.57+.15*seed),(left-.18)/.47));
  const typing=mode==='read'?0:ease(Math.min((age-.74)/.45,(left-.44)/.41));
  const rose=hasRoseCase(key);
  const thread=(rose?2:0)+chat(hash);
  const greeted=visit ? !!visit.recess?.answered : actor.patioStop ? !!actor.patioStop.answered : mark?.answered===cycle;
  // The grip is a habit. Keep it stable across different feeds and seats.
  const oneHand=!actor.tablePhone && mode==='scroll' && (key>>>17)%5<3;
  const plannedLeft=visit?duration-age:left;
  return {seated:true,oneHand,plannedLeft,atTable:!!mark || !!actor.patioStop || !!visit?.pastry,greeted,seed,time:age,lift,typing,pocket,mode,rose,thread,reread,rhythm:hash/4294967296,left};
}
