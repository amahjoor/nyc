import {carPoint,doorMotion,parkedExit} from './car-door.js';
import {clearDoor,canStepOut} from './door-clearance.js';
import {doorPanel} from './vehicle-damage.js';
import {hasStandingRoom} from './pedestrian-motion.js';

function landing(sim,car,frame,people) {
  const {side,standX,standZ}=frame;
  for(const [out,along] of [[.22,.23],[.25,-.25],[.42,.48],[.12,-.57],[0,0]]){
    const p=carPoint(car,standX+out*side,standZ+along);
    p.y=sim._sampleSurface?.(p.x,p.z,{mode:'walk',referenceHeight:car.y})?.elevation ?? sim.groundHeight(p.x,p.z);
    if(Math.abs(p.y-(car.y??p.y))>.56 || sim.isBlocked(p.x,p.z,.32,{baseHeight:p.y}) ||
       sim._nearCar(p.x,p.z,.28,car.id,p.y) || !canStepOut(sim,car,frame,p) || !hasStandingRoom(p,people))continue;
    return p;
  }
  return null;
}

// Plan both paths before hiding either occupant. If only one side opens,
// let its occupant step away before the other slides across the bench.
export function crewExits(sim,car,crew,people){
  const exits=[];
  for(const side of crew){
    const frame=clearDoor(sim,car,-side,-side);
    const spot=frame && landing(sim,car,frame,people);
    if(!spot)continue;
    exits.push({...spot,side,frame});
    people.push(spot);
  }
  if(!exits.length && crew.length>1)return null;
  if(exits.length<crew.length){
    const side=exits.length?-exits[0].side:crew[0];
    const frame=clearDoor(sim,car,side,-side);
    const spot=frame && landing(sim,car,frame,people);
    if(!spot)return null;
    exits.push({...spot,side,frame});
  }
  for(const exit of exits){
    const {side,frame}=exit;
    const move=parkedExit(sim,car,{...exit,access:frame},-side,side>0);
    move.floor=exit.y;
    frame.startOpen=0;
    frame.missing=Boolean(car.missingDoors & doorPanel(frame.side));
    frame.motion=doorMotion(move);
    move.delay=frame.cross ? (exits[0].exiting?.T||0)+(exits[0].exiting?.delay||0) : side>0 ? .105 : 0;
    Object.assign(exit,move.from,{exiting:move,y:car.y??exit.y});
  }
  return exits;
}

function setAngle(car,side,open){
  if(!open && !car.crewDoors)return;
  const doors=car.crewDoors??={left:0,right:0};
  doors[side===1?'left':'right']=open;
  if(!doors.left && !doors.right)car.crewDoors=null;
}

export function finishExit(officer,car){
  const move=officer.exiting;
  if(!move)return;
  if(car && !move.delay)setAngle(car,move.access.side,0);
  officer.exiting=null;
}

export function stepCrewExit(officer,car,dt){
  const move=officer.exiting;
  if(!car || officer.reaction){finishExit(officer,car);return;}
  if(move.delay){
    const wait=Math.min(dt,move.delay);
    move.delay-=wait;
    dt-=wait;
    if(!dt)return;
  }
  move.t=move.returning?Math.max(0,move.t-dt):Math.min(move.T,move.t+dt);
  const frame=move.access,m=frame.motion=doorMotion(move);
  const p=carPoint(car,m.x,m.z);
  officer.x=p.x;
  officer.z=p.z;
  officer.y=(car.y??officer.y)*m.slide+move.floor*(1-m.slide);
  officer.angle=car.angle+m.yaw;
  frame.missing=Boolean(car.missingDoors & doorPanel(frame.side));
  setAngle(car,frame.side,frame.missing?0:m.open);
  if(move.returning?move.t<=0:move.t>=move.T)finishExit(officer,car);
}
