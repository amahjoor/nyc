import {doorFrame} from './door-hardware.js';
export const DOOR_TIME={door:1.38,breakIn:1.78,carjack:1.94,getOut:1.23};
const mix=(a,b,t)=>a+(b-a)*t;
export function phase(a,b,t){
  const p=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return p*p*(3-2*p);
}
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function carPoint(car,x,z){
  const c=Math.cos(car.angle),s=Math.sin(car.angle);
  return {x:car.x+x*c+z*s,z:car.z-x*s+z*c};
}
export function localPoint(car,p){
  const c=Math.cos(car.angle),s=Math.sin(car.angle),x=p.x-car.x,z=p.z-car.z;
  return {x:x*c-z*s,z:x*s+z*c};
}

export function parkedExit(sim,car,spot,seatSide,passenger){
  const f=spot.access||doorFrame(sim,car,car.doorSide,seatSide);
  f.exit=true;f.passenger=passenger;
  f.end=localPoint(car,spot);
  f.startOpen=car.doorOpen||0;
  f.angle=Math.atan2(f.end.x-f.standX,f.end.z-f.standZ);
  const from=carPoint(car,f.seatX,f.seatZ);
  return {kind:'getOut',t:0,T:DOOR_TIME.getOut+f.cross,car:car.id,access:f,from,to:{x:spot.x,z:spot.z}};
}

// Walk the same opening in either direction. Release the handle before
// the trailing edge sweeps past the wrist. Lead the hips through ahead
// of the B pillar and only then settle back against the cushion.
export function doorMotion(move){
  const {access:f,t,T,kind}=move;
  const {side,standX,standZ,seatX,seatZ,exit,cross}=f;
  const duration=exit?DOOR_TIME.getOut:DOOR_TIME.door;
  const clock=exit?T-t:t-(T-duration-cross);
  const u=Math.max(0,Math.min(1,clock/duration));
  const swap=cross?phase(duration,duration+cross,clock):1;
  const approach=exit?phase(0,.207,u):phase(0,.189,t/duration);
  const aside=phase(.153,.282,u)*(1-phase(.327,.54,u))*(1-.78*(f.squeeze||0));
  const slide=phase(.39,.841,u);
  const turn=phase(.243,.472,u);
  const settle=phase(.605,.878,u);
  const sway=phase(.31,.581,u)*(1-phase(.61,.853,u));
  const along=f.latch+(f.hinge-f.latch)*.195;
  const initial=exit?f.end:f.start;
  const x=mix(mix(initial.x,standX,approach)+side*.032*aside,mix(side*Math.abs(seatX),seatX,swap),slide);
  const shift=f.squeeze?phase(.478,.79,u):phase(.325,.59,u);
  const z=mix(mix(initial.z,standZ,approach)-.192*aside,along,shift);
  const yaw=side*((exit?.92:-1.06)*(1-turn)+(.252+.36*(f.squeeze||0))*sway);
  const facing=f.angle+delta(yaw,f.angle)*approach;
  const opened=kind==='carjack'?phase(.105,.438,t):phase(.19,.41,u);
  const open=opened*f.swing*(1-phase(.605,.928,u));
  const access=exit?mix(f.startOpen||0,open,phase(0,.164,1-u)):Math.max(open,(f.startOpen||0)*(1-phase(.78,1,u)));
  return {u,x,z:mix(z,seatZ,settle),yaw:facing,open:access,
    approach,slide,turn,swap,seat:phase(.581,.966,u)*(cross?.66+.34*swap:1),
    weight:phase(.136,.98,u),gaze:phase(.116,.824,u)};
}

// The listener and displays travel with the head, not the input mode.
// On exit, control returns to the walker before the door even unlatches.
export function cabinVisit(player){
  if(player.mode==='drive' || player.mode==='passenger')
    return {id:player.vehicleId,roof:1,power:1};
  const door=player.move?.access;
  if(!door)return null;
  const u=door.motion?.u??(door.exit?1:0);
  return {id:player.move.car,roof:phase(.466,.756,u),power:phase(.56,.864,u)};
}

export function stepDoor(player,car,move,hasDoor,dt){
  const f=move.access,m=doorMotion(move);
  const p=carPoint(car,m.x,m.z);
  player.x=p.x;player.z=p.z;
  player.angle=car.angle+m.yaw;
  // Feet that are still approaching the handle follow the locomotion
  // cadence. Once a foot goes over the sill the door pose takes over.
  if(!f.exit && m.approach<1 && dt>0){
    const distance=Math.hypot(f.start.x-f.standX,f.start.z-f.standZ);
    player.speed=Math.min(3.6,distance*(m.approach-(f.last??0))/dt);
    f.last=m.approach;
  }
  f.missing=!hasDoor;
  car.doorOpen=hasDoor?m.open:0;
  f.motion=m;
}
