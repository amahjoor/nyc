import {roomLocal,roomPoint} from './room.js';
import {customerApproach} from './shop-entrance.js';
import {floorAt,followRoute,roomPose,roomWalkStep,serviceAisle,turnInPlace,walkingPose} from './room-walk.js';
import {temperament} from './street-threat.js';
import {availableWitness} from './witness-phone.js';

const route=(phase,path)=>({phase,path,at:0,stuck:0});
const nearDoor=room=>({a:-(room.skew||0)*.42,b:.42});
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const price=amount=>'$'+amount.toFixed(2);

// A server owns this trip in exactly the same way they own a trip to a
// table. They remain an occupant of the shop, even out on the sidewalk.
export function followCheck(bag,view,actor,amount){
  if(!actor || actor.serviceOwner || actor.carry || actor.sitting || actor.escape ||
    bag.collection || view.collection || bag.sim.player.armed || bag.sim.ending)return false;
  const nerve=temperament(actor).nerve;
  if(!actor.bold && nerve<.34)return false;
  const {plan:room}=view;
  const path=serviceAisle(view,actor).route(floorAt(view,actor),nearDoor(room));
  if(!path)return false;
  const stairs=view.entry?.stairs;
  if(stairs){
    if(stairs.turn)path.push(roomLocal(room,...stairs.point(0,0)));
    path.push(roomLocal(room,...stairs.point(stairs.toe+.35,0)));
  }else path.push({a:(room.skew||0)*.94,b:-.94});
  const {sim,basket}=bag;
  const trip={actor,view,basket,amount,last:sim.elapsed,stage:'leaving',
    task:route('back to sidewalk',path),pace:2.55+nerve*1.5,trail:[]};
  view.collection=actor.serviceOwner=bag.collection=trip;
  actor.returning=null;
  basket.until=sim.elapsed+16;
  sim._say(nerve>.52?'Hey! You’re short '+price(amount)+'. Hold up!':'Excuse me! Your check’s still open. Wait up!',4);
  return true;
}

export function canCollect(bag){
  const c=bag.collection;
  if(!c || c.basket!==bag.basket || c.stage==='back')return false;
  const {player:p,room}=bag.sim;
  return !room && p.mode==='walk' && !p.armed && !p.reaction && !p.move && !bag.sim.ending &&
    availableWitness(c.actor) && floorAt(c.view,c.actor).b<-.05 && gap(c.actor,p)<2.25 &&
    Math.abs((c.actor.y??0)-(p.y??0))<1.2 && (!bag.sim._hasSight || bag.sim._hasSight(c.actor,p));
}

function release(bag,c){
  if(c.actor.serviceOwner===c){
    c.actor.serviceOwner=null;
    if(!c.actor.escape && !c.actor.dead)c.actor.returning=true;
  }
  c.view.collection=null;
  bag.collection=null;
}

export function returnToShop(bag){
  const c=bag.collection;
  if(!c || c.stage==='back')return;
  const {actor,view}=c,here=floorAt(view,actor);
  if(here.b>.06 || !availableWitness(actor))return release(bag,c);
  c.stage='back';
  // Retrace the pursuit to the bottom of the stairs. Approach the front
  // from the same side as a customer to clear the jamb and the landing.
  const tail=c.trail[0]||here;
  const walker={...actor};
  [walker.x,walker.z]=roomPoint(view.plan,tail.a,tail.b);
  const approach=customerApproach(view,walker,tail,true);
  c.task=route('entering',[...c.trail.reverse(),...(approach||[]),nearDoor(view.plan)]);
}

export function stepCollection(bag){
  const c=bag.collection;
  if(!c)return;
  const {sim}=bag,{actor,view}=c,{plan:room}=view,p=sim.player;
  const dt=Math.min(.1,Math.max(0,sim.elapsed-c.last));
  c.last=sim.elapsed;
  if(!availableWitness(actor) || view.closed || view.handoff || sim.ending){
    if(c.basket===bag.basket)c.basket.report=false;
    return release(bag,c);
  }
  if(c.stage!=='back' && (c.basket!==bag.basket || sim.room?.place.id===room.place.id)){
    returnToShop(bag);return;
  }
  if(actor.calling || !dt)return;
  if(!actor.serviceOwner)actor.serviceOwner=c;
  if(actor.serviceOwner!==c)return release(bag,c);
  if(c.stage==='follow'){
    const target=roomLocal(room,p.x,p.z),d=gap(p,actor);
    if(p.mode!=='walk' || p.armed || sim.room || d>14 || target.b>-.1 || target.b< -6 ||
       Math.hypot(p.x-room.x,p.z-room.z)>14 || sim._hasSight && !sim._hasSight(actor,p)){
      // A busy street, a weapon or a car changes the decision. Stop here
      // and make the report instead of following someone into traffic.
      c.basket.until=Math.min(c.basket.until,sim.elapsed+.45);
      c.stage='waiting';
    }else if(d>1.22){
      const step=Math.min(d-1.22,dt*c.pace),x=actor.x+(p.x-actor.x)*step/d,z=actor.z+(p.z-actor.z)*step/d;
      const clear=!sim.isBlocked?.(x,z,.23,{baseHeight:actor.y,height:1.7}) &&
        !sim._nearCar?.(x,z,.24,null,actor.y);
      const moved=clear?roomWalkStep(view,actor,p.x,p.z,step,undefined,null,null,dt):0;
      if(moved>dt*2.2){roomPose(actor,'jog',dt,moved/3.3);actor.stride=1;}
      else walkingPose(actor,moved,dt);
      if(gap(actor,c.mark)>.6){
        c.trail.push(floorAt(view,actor));c.mark={x:actor.x,z:actor.z};
      }
    }else{
      turnInPlace(actor,Math.atan2(p.x-actor.x,p.z-actor.z),dt);
      roomPose(actor,'idle',dt);
    }
    if(canCollect(bag) && !c.asked){
      c.asked=true;
      c.basket.until=Math.max(c.basket.until,sim.elapsed+6);
      sim._say('I can take it right here.   E · Pay '+price(c.amount),5);
    }
    return;
  }
  if(c.stage==='waiting'){roomPose(actor,'idle',dt);return;}
  const {x,z}=actor;
  const done=followRoute(view,actor,c.task,c.stage==='leaving'?dt*1.42:dt);
  walkingPose(actor,Math.hypot(actor.x-x,actor.z-z),dt);
  if(done){
    if(c.stage==='back')return release(bag,c);
    c.stage='follow';c.mark={x:actor.x,z:actor.z};
    c.trail.push(floorAt(view,actor));
  }
}
