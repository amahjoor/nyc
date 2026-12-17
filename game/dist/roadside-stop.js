import {carPoint,phase} from './car-door.js';
import {doorGrip} from './door-hardware.js';
import {doorPanel} from './vehicle-damage.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const mix=(a,b,t)=>a+(b-a)*t;

// One officer deals with the driver. The others leave the opening clear.
// A stop is contingent on an actual panel and an officer beside it.
function chooseStop(police,car){
  const sim=police.sim;
  let nearest=Infinity,lead;
  for(const officer of police.officers){
    const d=gap(officer,car);
    if(d>17 || d>=nearest || !available(officer,car))continue;
    nearest=d;lead=officer;
  }
  if(!lead || sim.elapsed<police.checkDoorAt)return null;
  police.checkDoorAt=sim.elapsed+.5;
  const spot=sim._exitSpot(car,1,0,false,false);
  if(!spot?.access)return null;
  const f=spot.access,side=f.side;
  // Approach from behind the latch. The door swings forward of the officer.
  for(const [across,along] of [[.57,-.26],[.48,-.43],[.73,-.26],[.6,-.52]]){
    const at=carPoint(car,side*(f.w+across),f.latch+along);
    if(sim.isBlocked(at.x,at.z,.4,{baseHeight:car.y}) || sim._nearCar(at.x,at.z,.4,null,car.y))continue;
    for(const [out,dz] of [[.89,-1.03],[.68,-1.18],[1.42,-.79],[.67,-1.55],[1.7,-.45]]){
      const away=carPoint(car,side*(f.w+out),f.latch+dz);
      if(gap(away,spot)<.77 || sim.isBlocked(away.x,away.z,.4,{baseHeight:car.y}) || sim._nearCar(away.x,away.z,.4,null,car.y))continue;
      nearest=Infinity;
      for(const officer of police.officers){
        const d=gap(officer,at);
        if(d>=nearest || !available(officer,car))continue;
        nearest=d;lead=officer;
      }
      return {id:lead.id,carId:car.id,origin:{x:car.x,z:car.z,angle:car.angle},side,frame:f,
        at,away,stage:'approach',elapsed:0,wait:0,closest:nearest};
    }
  }
  return null;
}

function available(o,car){
  return o.sees && !o.dead && !o.reaction && !o.room && !o.exiting && !o.airborne &&
    !o.returning && Math.abs(o.y-car.y)<1.7;
}

export function roadsideStop(police,dt,speed){
  const sim=police.sim,p=sim.player;
  if(!sim.moves || sim.room || police.state!=='chase' || sim.ending || p.reaction || sim.health<=0)return null;
  const stop=police.roadside;
  const driving=p.mode==='drive',walking=p.mode==='walk';
  if(!driving && !stop)return null;
  if(!walking && !driving || speed>(driving ? .85 : 1.8))return null;
  const car=driving?sim.vehicle:sim.cars.find(c=>c.id===stop.carId);
  if(!car || car.burningSince!=null || car.destroyed || Math.abs(car.speed)>.85)return null;
  if(!stop)return police._stoppedFor>.36 && !p.move?chooseStop(police,car):null;
  const lead=police.officers.find(o=>o.id===stop.id);
  if(!lead || !available(lead,car) || car.id!==stop.carId || gap(car,stop.origin)>.17 ||
    Math.abs(Math.sin(car.angle-stop.origin.angle))>.06)return null;
  if(walking){
    if(p.move?.kind==='getOut' && p.move.car===car.id){
      stop.stage='exit';
      return stop;
    }
    if(p.move || gap(p,lead)>3.5 || gap(p,car)>4.1 || p.armed)return null;
    stop.stage='cuff';
    return stop;
  }
  if(stop.stage==='cuff' || stop.stage==='exit')return null;
  const dist=gap(lead,stop.at);
  if(dist<stop.closest-.09){stop.wait=0;stop.closest=dist;}
  if(dist>.23){
    stop.wait+=dt;
    if(stop.wait>3.5)return null;
    stop.elapsed=0;stop.stage='approach';
    return stop;
  }
  if(!stop.elapsed)sim._say('Police • Step out of the car with your hands visible.',3);
  stop.stage='order';
  stop.elapsed+=dt;
  if(stop.elapsed<2.45)return stop;
  // Recheck a gap that traffic may have closed while the officer walked up.
  const safe=sim._exitSpot(car,1,0,false,false);
  if(safe?.access?.side!==stop.side || gap(safe,stop.away)<.65 || !sim.interact())return null;
  p.move.assisted=true;
  stop.stage='exit';
  sim._say('Police • Keep your hands up.',2);
  return stop;
}

// A world-space contact for the near hand. Take the handle, let it go as
// the door comes around, then support the driver's arm through the opening.
export function extractionGrip(stop,car,move){
  if(!stop || !car || car.missingDoors & doorPanel(stop.side))return null;
  const opening=stop.stage==='exit' && move?.assisted;
  if(stop.stage!=='order' && !opening)return null;
  const f=opening?move.access:stop.frame;
  const t=opening?Math.max(0,move.t-f.cross):0;
  const handle=phase(1.94,2.4,stop.elapsed)*(1-phase(.22,.44,t));
  const support=phase(.39,.73,t)*(1-phase(.86,1.18,t));
  if(!(handle || support))return null;
  const grip=doorGrip(f,car.doorOpen||0);
  const p=carPoint(car,grip.x,grip.z);
  return {x:p.x,y:car.y+grip.y,z:p.z,side:stop.side,handle,support};
}

export function stopTarget(stop,move){
  if(stop.stage!=='exit')return stop.at;
  if(!move?.assisted)return stop.away;
  const step=phase(.015,.356,move.t-move.access.cross);
  return {x:mix(stop.at.x,stop.away.x,step),z:mix(stop.at.z,stop.away.z,step)};
}
