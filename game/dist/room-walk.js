import { AISLE_RADIUS, crossesFixture, DOOR, roomLocal, roomPoint } from './room.js';
import { treadHeight } from './shop-entrance.js';
import { canStepOver, clearTravel, shoulderStep, pedestrianRadius, walkTowards } from './pedestrian-motion.js';
import { stepSeating } from './seating.js';
import { walkingPace } from './body-motion.js';
import { castGait } from './human-cast.js';

const paceOf=actor=>walkingPace(castGait(actor.look?.member))*(actor.look?.height||1.76)/1.76;

export function pathsFromDoor(room, step, radius, solids = room.things.filter(t => t.solid)) {
  // Shops open onto the sidewalk. Home guests enter at the back of
  // the hall, a couple of steps behind the player arrival point.
  const hall=room.venue?.level?{a:room.stairs.portal}:room.style==='residence' && room.entry;
  const root=hall?{a:Math.round(hall.a/step)*step,b:Math.floor((room.depth-.45)/step)*step}:{a:0,b:.5};
  const queue = [{...root,prev:null}], seen = new Set([root.a+','+root.b]);
  if (solids.some(t => crossesFixture(root,hall?root:{a:0,b:-1.25},t,radius))) return [];
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    for (const [da, db] of [[0,step],[step,0],[-step,0],[0,-step]]) {
      const a = node.a + da, b = node.b + db, key = a + ',' + b;
      if (seen.has(key) || Math.abs(a) > room.width/2-radius || b < radius || b > room.depth-radius) continue;
      const next = {a, b, prev:node};
      if (solids.some(t => crossesFixture(node,next,t,radius))) continue;
      seen.add(key); queue.push(next);
    }
  }
  return queue;
}

const distance=(a,b)=>Math.hypot(a.a-b.a,a.b-b.b);
export function shopAisle(view) {
  if(view.aisle)return view.aisle;
  const room=view.plan, solids=room.things.filter(t=>t.solid), nodes=pathsFromDoor(room,.25,.18,solids);
  const clear=(a,b,radius=.18,except=null)=>!solids.some(t=>t!==except && crossesFixture(a,b,t,radius));
  function nearest(point, visible=false, open=null) {
    let best=null, gap=Infinity;
    for(const node of nodes) {
      const d=distance(point,node);
      if(d<gap && (!visible || clear(point,node,.14)) && (!open || open(point,node))) {best=node;gap=d;}
    }
    return best;
  }
  // The original tree records paths from the front door. Two nearby
  // stations on different branches can share an aisle much closer to
  // the kitchen than their common ancestor. Search just that part of
  // the floor, reusing the connected edges for subsequent trips.
  const grid=new Map(nodes.map(n=>[n.a+','+n.b,n])),links=new Map();
  function adjacent(node){
    let next=links.get(node);
    if(next)return next;
    next=[];
    for(const [a,b] of [[.25,0],[-.25,0],[0,.25],[0,-.25]]){
      const n=grid.get((node.a+a)+','+(node.b+b));
      if(n && (node.prev===n || n.prev===node || clear(node,n)))next.push(n);
    }
    links.set(node,next);
    return next;
  }
  const previous=new Map(),queue=[];
  function route(start,end,open=null) {
    if(clear(start,end) && (!open || open(start,end)))return [end];
    const from=nearest(start,true,open),to=nearest(end,true,open);
    if(!from || !to)return null;
    previous.clear();previous.set(from,null);
    queue.length=0;queue.push(from);
    for(let i=0;i<queue.length && !previous.has(to);i++){
      const node=queue[i];
      for(const n of adjacent(node))if(!previous.has(n) && (!open || open(node,n))){
        previous.set(n,node);queue.push(n);
      }
    }
    if(!previous.has(to))return null;
    const path=[];
    for(let n=to;n;n=previous.get(n))path.push(n);
    path.reverse();path.push(end);
    const result=[];
    for(let i=0;i<path.length;i++) {
      const anchor=result.at(-1)||start;
      while(i+1<path.length && clear(anchor,path[i+1]) && (!open || open(anchor,path[i+1])))i++;
      result.push(path[i]);
    }
    return result;
  }
  return view.aisle={nodes,clear,nearest,route,adjacent};
}

// Treat people as temporary circles in the orthonormal floor plane.
// Leave the static aisle graph alone so the next visitor can still use it.
export function aroundPeople(view,others,start){
  const room=view.plan,skew=room.skew||0;
  const obstacles=others.map(p=>{
    const {a,b}=roomLocal(room,p.x,p.z);
    return {x:a+b*skew,z:b,r:pedestrianRadius(p)+.405};
  });
  return (a,b)=>{
    const x=a.a+skew*a.b,z=a.b,dx=b.a+skew*b.b-x,dz=b.b-z;
    const len=dx*dx+dz*dz;
    for(const p of obstacles){
      const u=p.x-x,v=p.z-z,t=len?Math.max(0,Math.min(1,(u*dx+v*dz)/len)):0;
      if((u-t*dx)**2+(v-t*dz)**2>=p.r*p.r)continue;
      // A walk can start inside the planning margin. The first waypoint
      // must get all the way out or every subsequent edge will be closed.
      if(a===start && t===0 && len>0 && (u-dx)**2+(v-dz)**2>=p.r*p.r)continue;
      return false;
    }
    return true;
  };
}

export const floorAt=(view,actor)=>roomLocal(view.plan,actor.x,actor.z);
export function facePoint(view,actor,point,dt) {
  const [x,z]=roomPoint(view.plan,point.a,point.b),target=Math.atan2(x-actor.x,z-actor.z);
  return turnInPlace(actor,target,dt);
}

export function turnInPlace(actor,target,dt){
  if(dt!==undefined && Number.isFinite(actor.heading)){
    const delta=target-actor.heading,arc=Math.atan2(Math.sin(delta),Math.cos(delta));
    const limit=(actor.peel?4.63:6.13)*dt;
    if(Math.abs(arc)>limit){
      actor.heading+=Math.sign(arc)*limit;
      return false;
    }
  }
  actor.heading=target;
  return true;
}

export function peopleInRoom(view,actor) {
  const people = [...(view.actors || []),...(view.visitors || [])];
  if(view.visitor && !people.includes(view.visitor))people.push(view.visitor);
  if(view.companion && !people.includes(view.companion))people.push(view.companion);
  for(const p of view.nearbyPeople?.(actor) || [])if(!people.includes(p))people.push(p);
  const player=view.player;
  if(player?.mode==='walk' && !people.includes(player))people.push(player);
  const at=floorAt(view,actor);
  const others=people.filter(p=>p!==actor && !p.gone && !canStepOver(p) && Math.abs((p.y??view.floor)-(actor.y??view.floor))<1.6 &&
    // A shoulder in the door still occupies the pavement on the other side.
    (Math.abs(at.b)<.9 && Math.abs(at.a+(view.plan.skew||0)*at.b)<1.05 ||
      insideWalls(view.plan,at,floorAt(view,p),0)));
  const bodyCount=others.length;
  for(let i=0;i<bodyCount;i++){
    const p=others[i];
    if(p.sitting && p.seat?.clearance)others.push(...p.seat.clearance);
  }
  return others;
}

// A collision interrupts sitting but leaves the chair claimed. A fleeing
// or incapacitated actor relinquishes it through the usual escape path.
export function displaceFromSeat(view,person){
  const spot=person.visit?.spot??person.spot,room=view?.plan;
  if(!spot || !person.sitting || !view?.occupied)return;
  if(!room || !view.occupied.has(spot) || person.seat?.leaving || person.wound || person.escape ||
    person.dead || view.closed || view.handoff){
    view.occupied.delete(spot);person.backToSeat=null;
  }else{
    const [x,z]=roomPoint(room,spot.a,spot.b);
    const [fx,fz]=roomPoint(room,spot.a+(spot.da||0),spot.b+(spot.db||0));
    const original=person.backToSeat?.original || person.seat;
    const heading=original?.heading??(fx===x && fz===z?person.heading:Math.atan2(fx-x,fz-z));
    const fixture=spot.fixture??original?.fixture??room.things.find(t=>t.solid && t.a===spot.a && t.b===spot.b);
    const seat={...spot,x,z,y:view.floor,heading,fixture,fromY:view.floor,weight:0,progress:0};
    person.backToSeat={view,person,room,seat,spot,original,lift:person.backToSeat?.lift??person.lift??0,wait:.26};
  }
  person.sitting=false;person.seat=null;person.lift=0;
}

// A newly arrived walker can interrupt a seat animation, including a hurried exit.
export function roomSeatStep(view,actor,seat,dt) {
  const pose={x:actor.x,z:actor.z}, progress=seat.progress, weight=seat.weight;
  seat.alignAtSeat=true;
  stepSeating(pose,seat,dt);
  const dx=pose.x-actor.x,dz=pose.z-actor.z,step=Math.hypot(dx,dz);
  if(step && clearTravel(actor,dx/step,dz/step,step,peopleInRoom(view,actor))<step){
    seat.progress=progress;seat.weight=weight;seat.stepSpeed=0;return false;
  }
  Object.assign(actor,pose);
  actor.heading=pose.angle;
  seat.stepTime=(seat.stepTime || 0)+seat.stepSpeed*dt/paceOf(actor);
  return true;
}

function insideWalls(room,at,p,radius=.15) {
  if(room.venue?.level && p.b<radius)return false;
  if (p.b > 0 && (Math.abs(p.a) > room.width/2-radius || p.b > room.depth-radius)) return false;
  return (at.b > 0) === (p.b > 0) || Math.abs(at.a + (p.a-at.a)*at.b/(at.b-p.b)) <= DOOR/2-radius;
}

export function clipRoomWalk(view,actor,x,z,contact){
  const dx=x-actor.x,dz=z-actor.z,step=Math.hypot(dx,dz);
  if(step<.00001)return [x,z];
  const room=view.plan;
  return shoulderStep(actor,dx,dz,step,peopleInRoom(view,actor),contact,(sx,sz)=>{
    const p=roomLocal(room,sx,sz),r=AISLE_RADIUS;
    if(p.b<.4 && (p.b<0 || Math.abs(p.a+(room.skew||0)*p.b)<DOOR/2)){
      if(view.privateRoom || view.closed && p.b>=0)return false;
      const gap=p.b<=-.4?DOOR/2+.19:DOOR/2-Math.sqrt(.16-p.b*p.b);
      if(Math.abs(p.a+(room.skew||0)*p.b)>gap)return false;
    }else if(p.b<r || Math.abs(p.a)>room.width/2-r*Math.hypot(1,room.skew||0) || p.b>room.depth-r)return false;
    return !room.things.some(t=>t.solid && crossesFixture(p,p,t,r));
  }) || [x,z];
}

export function roomWalkStep(view, actor, x, z, budget, others = peopleInRoom(view,actor), except = null, blocker = null, dt = 0) {
  const room = view.plan, at = floorAt(view,actor);
  const inside = (wx,wz) => {
    const p = roomLocal(room,wx,wz);
    // A sidestep around someone waiting beside the door should not
    // strand a customer outside the front wall on the way to a seat.
    if(p.b<=0 && at.b>0 && actor.visit?.task?.phase==='walking to seat' && !leavingRoom(actor))return false;
    if (!insideWalls(room,at,p)) return false;
    // A customer is already on the store's route while still outside.
    // Keep patio planters and chairs solid on both legs of the visit.
    if(p.b<0 && view.streetObjects){
      const street=view.streetObjects,r=pedestrianRadius(actor);
      if(street.contact(wx,wz,r,actor.y,null,0,1.6,actor))return false;
    }
    const obstructs = t => crossesFixture(at,p,t,.15) && !crossesFixture(at,at,t,.15);
    return !(blocker && obstructs(blocker)) && !room.things.some(t=>t!==except && t.solid && obstructs(t));
  };
  const heading = actor.heading;
  const walked = walkTowards(actor,x,z,budget,others,inside);
  if(walked && dt && Number.isFinite(heading)){
    const turn = Math.atan2(Math.sin(actor.heading-heading),Math.cos(actor.heading-heading));
    actor.heading = heading+Math.max(-6*dt,Math.min(6*dt,turn));
  }
  const b=floorAt(view,actor).b;
  if(b<0 && view.groundAt)actor.y=Math.max(view.groundAt(actor.x,actor.z),treadHeight(view.entry?.stairs,actor.x,actor.z)??-Infinity);
  else if(b>-.6)actor.y=view.floor;
  actor.phase = (actor.phase || 0)+walked*4.6;
  actor.stride = budget > 0 ? walked/budget : 0;
  return walked;
}

// Counter gestures are timed against the drawer and the other person's hand.
// Blend from the frame in progress without starting either clip over.
export function counterGesture(actor,clip,time,dt,duration,clock) {
  if(actor.clip!==clip){
    actor.from=actor.clip || 'idle';
    actor.fromTime=actor.clip?actor.time||0:clock-dt+(actor.x+actor.z)%2;
    actor.blendAge=0;
    actor.clip=clip;
  }
  const t=Math.min(1,((actor.blendAge??duration)+dt)/duration);
  actor.blendAge=t*duration;
  actor.fade=1-t*t*(3-2*t);
  if(!actor.fade)actor.from=null;
  else if(actor.from==='idle')actor.fromTime+=dt;
  actor.time=time;
  actor.stride=0;
}

// The shop clock owns both actors while a service is in progress, even
// on frames when one of them just watches the other. Never leave a blend
// from the sidewalk at a fixed weight for the duration of a visit.
export function roomPose(actor,clip,dt,advance=dt) {
  if(actor.clip!==clip){
    actor.from=actor.clip;actor.fromTime=actor.time||0;
    actor.fade=actor.from && (clip==='walk' || clip==='idle')?1:0;
    actor.clip=clip;
  }
  actor.fade=Math.max(0,(actor.fade||0)-dt*5.5);
  if(actor.fade && actor.from==='idle')actor.fromTime=(actor.fromTime||0)+dt;
  actor.time=(actor.time||0)+advance;
  if(clip!=='walk')actor.stride=0;
}

export function walkingPose(actor,metres,dt) {
  const walking=metres>dt*.08, pace=paceOf(actor);
  roomPose(actor,walking?'walk':'idle',dt,walking?metres/pace:dt);
  actor.stride=walking?Math.min(1,metres/(dt*pace)):0;
}

const leavingRoom=person=>person.escape || person.visit?.task?.phase==='leaving' ||
  person.visit?.task?.phase==='back to sidewalk' || person.visit?.interrupted || person.visit?.at>person.visit?.counter;

// A player has no visit itinerary. If they reach the same narrow opening
// from outside, an exiting shopper steps back into the aisle to let them
// by, then lines up with the jamb before resuming the original route.
export function shareDoorway(view,actor,route,dt) {
  const player=view.player, room=view.plan;
  if(player?.mode!=='walk' || actor===player || !route.path?.[route.at] ||
     Math.abs((player.y??view.floor)-view.floor)>1.3)return false;
  const at=floorAt(view,actor), next=route.path[route.at];
  if(!route.yieldInside && (next.b>.56 || at.b<=0 || at.b>1.62))return false;
  const p=floorAt(view,player), skew=room.skew||0;
  const a=p.a+skew*p.b;
  const approaching=p.b> -1.82 && p.b<(route.yieldInside?1.36:.11) && Math.abs(a)<.73;
  if(!route.yieldInside && !approaching)return false;
  if(!route.yieldInside){
    const first=Math.sign(at.a+skew*at.b-a)||1;
    const clear=shopAisle(view).clear;
    choose: for(const side of [first,-first])for(const b of [.88,1.18,.58]){
      const spot={a:.973*side-skew*b,b};
      if(!insideWalls(room,at,spot,.32)||!clear(at,spot,.26))continue;
      route.yieldInside=spot;break choose;
    }
    if(!route.yieldInside)return false;
  }
  const aim=approaching?route.yieldInside:{a:-skew*.51,b:.51};
  const [x,z]=roomPoint(room,aim.a,aim.b);
  const gap=Math.hypot(x-actor.x,z-actor.z);
  if(gap<.04){
    if(!approaching){delete route.yieldInside;return false;}
    actor.stride=0;
  }else{
    const step=roomWalkStep(view,actor,x,z,Math.min(gap,(actor.look?.pace||1.35)*dt),undefined,null,null,dt);
    if(!approaching && step<.0001){delete route.yieldInside;return false;}
    if(view.door && at.b<.86){
      const moved=floorAt(view,actor);
      view.door.push(at.a+skew*at.b,at.b,moved.a+skew*moved.b,moved.b,.25,dt);
    }
  }
  return true;
}

// An arriving customer waits beside the approach while someone comes out.
// Keep the original route intact so the customer resumes as soon as it clears.
export function yieldShopDoor(view,actor,dt){
  const room=view.plan,at=floorAt(view,actor),stairs=view.entry?.stairs;
  if(at.b>.14 || (!stairs && at.b<-2.4))return false;
  const player=view.player;
  // A runner approaching along the block can cover the whole landing
  // between two decisions. Someone already past their line finishes going
  // inside. Everyone else waits on the outer side of the approach.
  let passing=false;
  if(player?.mode==='walk' && Math.abs((player.y??view.floor)-view.floor)<1.3){
    const vx=player.velocityX||0,vz=player.velocityZ||0;
    const along=vx*room.tx+vz*room.tz,out=vx*room.nx+vz*room.nz;
    const dx=actor.x-player.x,dz=actor.z-player.z;
    if(Math.abs(along)>1.5 && Math.abs(out)<.29*Math.abs(along)){
      const gap=(dx*room.tx+dz*room.tz)*Math.sign(along);
      const time=gap/Math.abs(along);
      const lane=at.b+dx*room.nx+dz*room.nz-out*Math.max(0,time);
      passing=gap> -1.25 && time<.92 && lane<0 && lane> -2.35;
      if(passing && at.b<=lane){
        const wait=Math.max(-1.58,lane-.83);
        actor.stride=0;
        if(at.b>wait){
          const x=actor.x+(at.b-wait)*room.nx,z=actor.z+(at.b-wait)*room.nz;
          roomWalkStep(view,actor,x,z,dt*(actor.look?.pace||1.35),undefined,null,null,dt);
        }
        return true;
      }
    }
  }
  const traffic=[...(view.visitors||[]),...(view.actors||[]),view.visitor,player];
  if(!traffic.some(person=>{
    if(!person || person===actor || person.gone)return false;
    const onFoot=person===player;
    if(onFoot){
      if(passing || player.mode!=='walk' || Math.abs((player.y??view.floor)-view.floor)>1.3)return false;
    }else if(!leavingRoom(person))return false;
    const p=floorAt(view,person),a=p.a+(room.skew||0)*p.b;
    // The player has no route. Reserve just the doorway and landing, so
    // someone browsing a window or walking past won't stop the whole queue.
    if(onFoot && p.b>=0)return p.b<1.42 && Math.abs(a)<.72;
    if(p.b>=0)return p.b<2 && Math.abs(a)<1.05;
    if(!stairs)return p.b>(onFoot?-1.65:-1.2) && Math.abs(a)<.75;
    const {s,t}=stairs.local(person.x,person.z);
    return s>=stairs.back && s<stairs.toe+.75 && Math.abs(t)<stairs.half;
  }))return false;
  actor.stride=0;
  const a=at.a+(room.skew||0)*at.b,side=Math.sign(a)||1;
  let goal;
  if(stairs){
    const {s,t}=stairs.local(actor.x,actor.z);
    if(Math.abs(t)>stairs.half)return true;
    const foot=stairs.toe+.12;
    goal=s<stairs.toe-.02?stairs.point(foot,0):stairs.point(Math.max(foot,s),Math.sign(t||a||1)*(stairs.half+.28));
  }else if(Math.abs(a)<.88 || at.b>=0){
    const b=Math.min(-.85,at.b);
    goal=roomPoint(room,side*.95-(room.skew||0)*b,b);
  }
  if(goal)roomWalkStep(view,actor,...goal,dt*(actor.look?.pace||1.35),undefined,null,null,dt);
  return true;
}

// If someone stops in a narrow aisle, search the connected floor around them.
// Leave occupied service marks within reach and keep through traffic on the floor.
function roomSearch(view,actor,others,start=floorAt(view,actor)) {
  const aisle=shopAisle(view), room=view.plan;
  const clear=(a,b)=>{
    if(!insideWalls(room,a,b) || !aisle.clear(a,b,.15))return false;
    const [x,z]=roomPoint(room,a.a,a.b), [ex,ez]=roomPoint(room,b.a,b.b);
    const gap=Math.hypot(ex-x,ez-z);
    return gap<.00001 || clearTravel(actor,(ex-x)/gap,(ez-z)/gap,gap,others,x,z)>=gap;
  };
  const queue=[], previous=new Map();
  for(const node of aisle.nodes)if(distance(start,node)<.85 && clear(start,node)){
    queue.push(node);previous.set(node,null);
  }
  function expand(node){
    for(const next of aisle.adjacent(node))if(!previous.has(next) && clear(node,next)){
      previous.set(next,node);queue.push(next);
    }
  }
  function pathTo(best,goal){
    const path=[];
    for(let p=best;p;p=previous.get(p))path.push(p);
    path.reverse();
    if(goal && best!==goal)path.push(goal);
    const route=[];
    for(let i=0;i<path.length;i++){
      while(i+1<path.length && clear(route.at(-1)||start,path[i+1]))i++;
      route.push(path[i]);
    }
    return route;
  }
  return {queue,clear,expand,pathTo,start};
}

function roomDetour(view, actor, goal, others, exact=false) {
  const {queue,clear,expand,pathTo}=roomSearch(view,actor,others);
  let best=null, bestGap=Infinity;
  for(let i=0;i<queue.length;i++){
    const node=queue[i], gap=distance(node,goal);
    if(gap<1 && clear(node,goal))return pathTo(node,goal);
    if(!exact && gap<bestGap && gap<1.4 && goal.b>0 && shopAisle(view).clear(node,goal,.12)){
      bestGap=gap;best=node;
    }
    expand(node);
  }
  return best?pathTo(best):null;
}

// Use the part of the floor this server can reach, including the
// occupied chairs. An empty gap behind a booth can be sealed on both
// ends by other guests. Reuse the search for the check and the walk.
export function serviceAisle(view,actor,origin){
  const aisle=shopAisle(view),others=peopleInRoom(view,actor).filter(p=>
    p.sitting || p.reservedSpace || p.visit && !p.visit.task?.point);
  if(!others.length)return aisle;
  const {queue,clear,expand,pathTo,start}=roomSearch(view,actor,others,origin);
  for(let i=0;i<queue.length;i++)expand(queue[i]);
  function route(_,end){
    if(clear(start,end))return [end];
    for(const node of queue)if(distance(node,end)<.87 && clear(node,end))return pathTo(node,end);
    return null;
  }
  function available(a,b,radius){
    if(!aisle.clear(a,b,radius))return false;
    const [x,z]=roomPoint(view.plan,b.a,b.b);
    const r=pedestrianRadius(actor);
    return !others.some(p=>Math.hypot(p.x-x,p.z-z)<r+pedestrianRadius(p)+.025);
  }
  return {nodes:queue,clear:available,route};
}

// In a one-person aisle the guest being served may be standing in the worker's
// only way out. Let a waiting guest step to a free spot beside the route.
function canStepAside(guest){
  const visit=guest.visit;
  if(visit?.pickupSpot)return false;
  return visit && !guest.sitting && !guest.escape &&
    (visit.task?.actor!==guest || visit.task.phase==='waiting for staff' || visit.task.phase==='waiting for equipment' ||
     visit.mode==='cafe' && visit.task.phase==='queuing' && !visit.task.point);
}
function makeRoom(view, actor, goal, others) {
  const aisle=shopAisle(view);
  const [gx,gz]=roomPoint(view.plan,goal.a,goal.b);
  const length=Math.hypot(gx-actor.x,gz-actor.z);
  if(length<.01)return null;
  const ux=(gx-actor.x)/length, uz=(gz-actor.z)/length;
  for(const guest of others){
    if(!canStepAside(guest) ||
        clearTravel(actor,ux,uz,Math.min(length,1.4),[guest])>=Math.min(length,1.4))continue;
    const from=floorAt(view,guest), bystanders=peopleInRoom(view,guest);
    let best=null, cost=Infinity;
    for(const node of aisle.nodes){
      const d=distance(from,node);
      if(d<.35 || d>1.65 || d>=cost || !aisle.clear(from,node,.15) || !insideWalls(view.plan,from,node))continue;
      const [x,z]=roomPoint(view.plan,node.a,node.b), dx=x-guest.x, dz=z-guest.z, step=Math.hypot(dx,dz);
      if(clearTravel(guest,dx/step,dz/step,step,bystanders)<step)continue;
      const ahead=Math.max(0,Math.min(length,(x-actor.x)*ux+(z-actor.z)*uz));
      if(Math.hypot(x-actor.x-ux*ahead,z-actor.z-uz*ahead)<pedestrianRadius(actor)+pedestrianRadius(guest)+.22)continue;
      best={guest,x,z};cost=d;
    }
    if(best)return best;
  }
  return null;
}

export function followRoute(view,actor,task,dt) {
  let left=dt*(actor.look?.pace||1.35);
  const room=view.plan;
  if(task.phase==='entering' && yieldShopDoor(view,actor,dt))return false;
  if((task.phase==='leaving'||task.phase==='back to sidewalk') && shareDoorway(view,actor,task,dt))return false;
  if(task.yielding){
    const {guest,x,z}=task.yielding;
    if(canStepAside(guest) && Math.hypot(guest.x-x,guest.z-z)>.04){
      const walked=roomWalkStep(view,guest,x,z,dt*(guest.look?.pace||1.35),undefined,null,null,dt);
      walkingPose(guest,walked,dt);
      if(walked>.001)return false;
    }
    task.yielding=null;
  }
  while(task.at<task.path.length) {
    const point=task.path[task.at], [x,z]=roomPoint(room,point.a,point.b);
    const stairs=view.entry?.stairs;
    if(stairs && task.phase==='entering' && point.b<0 && task.at+1<task.path.length){
      const mark=stairs.local(x,z),at=stairs.local(actor.x,actor.z);
      // An arrival already on the flight can continue toward the landing.
      if(mark.s>stairs.toe && Math.abs(mark.t)<.1 && at.s<mark.s && at.s>=stairs.back && Math.abs(at.t)<.25){
        task.at++;task.bestGap=undefined;
        continue;
      }
    }
    const dx=x-actor.x,dz=z-actor.z,gap=Math.hypot(dx,dz);
    if(gap>.0001){
      const at=floorAt(view,actor);
      const others=peopleInRoom(view,actor);
      const machine=task.rise===undefined ? null : actor.visit?.display;
      // Someone queued at the threshold can push an outgoing walker
      // alongside the jamb. Recover the opening before heading outside.
      let wx=x,wz=z;
      if(task.phase==='back to sidewalk' && at.b>0 && point.b<0 && !insideWalls(room,at,point)){
        [wx,wz]=roomPoint(room,-.29*(room.skew||0),.29);
      }
      const step=roomWalkStep(view,actor,wx,wz,Math.min(left,gap),others,machine,null,dt);
      const next=floorAt(view,actor), skew=room.skew||0;
      if(Math.abs(next.b)<.85)view.door?.push(at.a+skew*at.b,at.b,next.a+skew*next.b,next.b,.25,dt);
      left-=step;
      const remaining=Math.hypot(x-actor.x,z-actor.z);
      if(remaining>.0001 && remaining<=.035 && step>0 && task.phase==='back to sidewalk' && task.at===task.path.length-1){
        const free=clearTravel(actor,(x-actor.x)/remaining,(z-actor.z)/remaining,remaining,others);
        if(free>=remaining)return false;
      }
      if(remaining>.035){
        // A meeting ends at arm's length when another person occupies its mark.
        // An outgoing customer temporarily occupies the next one's
        // place. Keep walking to the counter as soon as they move.
        const corner=task.at<task.path.length-1 && (task.phase==='leaving' || task.contact ||
          !shopAisle(view).clear(next,task.path[task.at+1],.15));
        const far=task.contact && Math.hypot(actor.x-task.contact.x,actor.z-task.contact.z)>.872;
        const beside = other => !corner && !far && !(task.phase==='at the counter' && other.visit?.phase==='leaving') &&
          (next.b>.18 && point.b>0 ||
          task.phase==='back to sidewalk' && next.b<-.65 && point.b<0 &&
            (!other.visit || task.at===task.path.length-1 && task.stuck>.42 && leavingRoom(other))) &&
          other!==actor && !other.gone && remaining<1 &&
          Math.hypot(x-other.x,z-other.z)<pedestrianRadius(actor)+pedestrianRadius(other)+.04 &&
          Math.hypot(other.x-actor.x,other.z-actor.z)<pedestrianRadius(actor)+pedestrianRadius(other)+.15;
        if(!others.some(beside)){
          if(task.bestGap===undefined || remaining < task.bestGap-.04){task.bestGap=remaining;task.stuck=0;task.delay=0;}
          else task.stuck+=dt;
          if(task.stuck>.55+(task.delay||0) && point.b>=0 && task.rise===undefined){
            task.yielding=makeRoom(view,actor,point,others);
            // A person beside an elbow in the aisle can be within
            // reach through the back of a chair. Replan to the door
            // itself before discarding the turn around that chair.
            const exit=corner && !task.yielding && roomDetour(view,actor,task.path.at(-1),others,true);
            if(exit){
              task.path=exit;task.at=0;task.bestGap=undefined;task.stuck=0;
              return false;
            }
            const route=!task.yielding && roomDetour(view,actor,point,others,corner||far);
            // Wait for a crossing server before taking a long route
            // behind the counter. Re-evaluate once the lane can clear.
            if(route && !task.delay && task.phase==='leaving' &&
                route.some(p=>distance(p,point)>distance(next,point)+.72)){
              task.delay=1.18;
              return false;
            }
            if(route)task.path=[...task.path.slice(0,task.at),...route,...task.path.slice(task.at+1)];
            task.bestGap=undefined;task.stuck=0;
          }
          return false;
        }
      }
    }
    if(Math.hypot(actor.x-x,actor.z-z)<.0001){actor.x=x;actor.z=z;}
    task.at++;task.bestGap=undefined;
  }
  return true;
}
