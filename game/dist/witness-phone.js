import {roomHasSight,roomOccupants} from './room.js';

export function availableWitness(person){
  return person && !person.dead && !person.out && !person.gone && !person.grappled && !person.hostage &&
    !person.escape && !person.reaction && !person.driverEjected && person.state!=='down' &&
    person.state!=='fight' && !person.onlinePeer;
}

// A local report stays attached to one person. The clerk or server who
// saw a walkout can now be outside, away from the original doorway.
export function shopWitness(view,at,reach,victim,reporter){
  if(!view?.plan)return;
  const people=reporter?[reporter]:roomOccupants(view);
  return people.find(a=>a!==victim && availableWitness(a) && !a.calling && !a.sitting && !a.visit &&
    !a.carry && !a.piano && !a.machine && !a.spot?.treadmill && !a.serviceOwner &&
    (reporter || Math.hypot(a.x-at.x,a.z-at.z)<reach && roomHasSight(view,a,at)));
}

export function startReport(person,now,seconds){
  const ring={shop:true,active:false,done:false,dropped:false,start:now+.38,
    talk:Math.max(3.6,seconds-.38),spoken:0,returning:person.returning};
  person.calling=person.serviceOwner=ring;
  person.returning=null;
  person.clip='idle';person.stride=0;
  return ring;
}

export function stepReport(person,ring,now){
  if(person.calling!==ring || !availableWitness(person) || person.serviceOwner!==ring)ring.dropped=true;
  ring.spoken=Math.max(0,now-ring.start);
  ring.done=!ring.dropped && ring.spoken>=ring.talk;
  ring.active=!ring.dropped && !ring.done && now>=ring.start;
  person.time=now;
}

export function releaseReport(call){
  const {caller,ring}=call;
  if(!ring)return;
  ring.active=false;
  if(caller.calling===ring)caller.calling=null;
  if(caller.serviceOwner===ring){
    caller.serviceOwner=null;
    caller.returning=ring.returning;
    caller.clip=null;
  }
}
