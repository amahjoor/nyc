import {roomLocal,roomPoint} from './room.js';
import {shopAisle,turnInPlace} from './room-walk.js';
import {followFloor} from './character-physics.js';
import {waitForTraffic} from './vehicle-path.js';
import {canStepOver} from './pedestrian-motion.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Choose the first person's working side toward the door and the second
// across the patient. Only use cells that can be reached from the shop door.
export function workPosition(police,person,at,view,partner=null) {
  const {sim}=police, from=view?.plan || person;
  const toward=partner?Math.atan2(at.x-partner.x,at.z-partner.z):Math.atan2(from.x-at.x,from.z-at.z);
  const occupants=police._nearbyPeople(at,4);
  if(view)for(const a of view.actors||[])if(!a.gone && !canStepOver(a))occupants.push(a);
  const floor=view?.floor ?? at.y ?? sim.groundHeight(at.x,at.z);
  let best=null,score=Infinity;
  function consider(point,d,obstructed=false) {
    if(d<.48 || d>3.6)return;
    const angle=Math.atan2(point.x-at.x,point.z-at.z);
    let cost=Math.abs(d-.97)+.58*(1-Math.cos(angle-toward))+(obstructed?2:0);
    if(cost>=score)return;
    if(partner && gap(partner,point)<1.1)cost+=4;
    if(occupants.some(a=>a!==person && a!==at && gap(a,point)<.77 && Math.abs((a.y??floor)-floor)<1.3))cost+=4;
    if(cost<score){best=point;score=cost;}
  }
  if(view){
    const local=roomLocal(view.plan,at.x,at.z), aisle=shopAisle(view);
    for(const {a,b} of aisle.nodes){
      if(b<.6 || Math.abs(a-local.a)>5 || Math.abs(b-local.b)>3.6)continue;
      const [x,z]=roomPoint(view.plan,a,b),p={x,z,y:floor,a,b};
      consider(p,gap(p,at),!aisle.clear(p,local,.05));
    }
  }else{
    for(const d of [.97,1.32,.7,1.8,2.4])for(let i=0;i<16;i++){
      const angle=toward+i*Math.PI/8,x=at.x+Math.sin(angle)*d,z=at.z+Math.cos(angle)*d;
      if(!sim.isBlocked(x,z,.4,{baseHeight:floor}) && !sim._nearCar(x,z,.4,null,floor))consider({x,z,y:floor},d);
      if(score<.01)return best;
    }
  }
  return best;
}

export function pose(actor,clip,dt,face=null) {
  if(face && gap(actor,face)>.01)turnInPlace(actor,Math.atan2(face.x-actor.x,face.z-actor.z),dt);
  actor.angle=actor.heading;
  if(clip!==actor.clip){
    actor.from=actor.clip;actor.fromTime=actor.time;actor.fade=actor.from?1:0;
    actor.clip=clip;actor.time=0;
  }
  actor.time+=dt;
  actor.fade=Math.max(0,(actor.fade||0)-dt*4.5);
  if(clip!=='walk' && clip!=='jog' && clip!=='soccerShuffleLeft' && clip!=='soccerShuffleRight')
    actor.speed=actor.stride=actor.gaitX=actor.gaitZ=0;
}

export function stepPace(actor,previous,dt,face=null) {
  const moved=gap(previous,actor);
  // Carriers can be backing up or side-stepping while facing the patient.
  actor.gaitX=(actor.x-previous.x)/dt;actor.gaitZ=(actor.z-previous.z)/dt;
  actor.speed=moved/dt;actor.stride=Math.min(1,actor.speed/1.3);
  const along=face && moved>.001 ?
    (Math.sin(actor.heading)*(actor.x-previous.x)+Math.cos(actor.heading)*(actor.z-previous.z))/moved : 1;
  const across=along!==1 && Math.abs(along)<.45;
  const left=across && Math.cos(actor.heading)*(actor.x-previous.x)-Math.sin(actor.heading)*(actor.z-previous.z)>0;
  const clip=actor.speed>2.32?'jog':actor.speed<=.07?'idle':
    across?(left?'soccerShuffleLeft':'soccerShuffleRight'):'walk';
  const toward=face || moved>.001 && {x:2*actor.x-previous.x,z:2*actor.z-previous.z};
  pose(actor,clip,dt,toward);
  if(clip!=='idle'){
    actor.time+=(along<-.45?-moved:moved)/(clip==='jog'?3.05:1.4)-dt;
    actor.phase+=moved*3.3;
  }
}

// A null view means a pavement destination. Always leave via the actual
// threshold before switching back to street collision and terrain sampling.
export function reachPosition(police,actor,dest,view,pace,dt,reach=.19) {
  const {sim}=police;
  const previous={x:actor.x,z:actor.z,heading:actor.heading,phase:actor.phase};
  let street=dest,arrived=false;
  if(actor.room){
    const room=actor.room,at=roomLocal(room.plan,actor.x,actor.z);
    const goal=room===view?dest:police._planExit(actor,room,at);
    const done=police._walkInside(actor,room,at,goal,pace,dt);
    arrived=room===view && (done || gap(actor,dest)<reach);
    street=null;
  }else if(view){
    street=police._approachRoom(actor,view,dt,pace);
    if(actor.room)actor.landing=null;
  }
  if(street){
    const d=gap(actor,street);
    const speed=Math.min(pace,d*5);
    if((d>reach || view) && !waitForTraffic(sim,actor,actor.footRoute?.path[0]||street,speed))
      police._streetStep(actor,street,speed,dt);
    const h=sim._sampleSurface?.(actor.x,actor.z,{mode:'walk',referenceHeight:actor.y})?.elevation ??
      sim.groundHeight(actor.x,actor.z);
    followFloor(actor,h,dt);
    arrived=!view && gap(actor,dest)<reach;
  }
  actor.heading=previous.heading;actor.phase=previous.phase;
  stepPace(actor,previous,dt);
  return arrived;
}
