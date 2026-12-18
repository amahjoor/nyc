import {breakableWare,portionBase,portionLevel} from './food-catalog.js';
import {roomLocal,roomPoint} from './room.js';
import {facePoint,floorAt,followRoute,peopleInRoom,roomPose,shopAisle,walkingPose} from './room-walk.js';

// The handoff is the commit point. If a fall interrupts the walk or
// reach, abandon that sequence before it can put a phantom dish down.
export const interruptedDelivery=owner=>owner.load?.lost && !owner.load.lost.complete;

export function* deliverCourse(owner,server,key,steps){
  const load=owner.load={server,key};
  if(key)server.carry=key;
  while(!load.lost){
    const next=steps.next();
    if(next.done)break;
    yield next.value;
  }
  owner.load=null;
  return !load.lost;
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const unavailable=a=>a.gone || a.escape || a.dead;
const bottle=key=>key==='prepChardonnay'||key==='prepClaret';
function item(key,entry){
  const base=portionBase(key),full=portionLevel(key)>0;
  const drink=base==='cup'||base==='mug'||base.startsWith('drink-')||bottle(key);
  const material=bottle(key)?'glass':breakableWare(base);
  const wet=full && (drink || /(?:ramen|pho|soup|mixian|jjigae|tom-yum|matzo-ball|chowder|borscht|miso)$/.test(base));
  return {key,material,drink,full,wet,origin:entry?.grip};
}

// A dish still on the table belongs to that table. Only the lifted
// part of a stack and the glass currently in hand travel with the fall.
function loadAtImpact(owner,actor){
  if(owner.batch){
    const batch=owner.batch,carried=batch.entries.filter(e=>e.job.cleared || e.job.lifted);
    if(!carried.length)return [];
    const out=carried.map(e=>item(e.key,e));
    if(batch.tray)out.unshift({key:'serviceTray',origin:batch.grip});
    return out;
  }
  if(owner.lifted && owner.emptyCarry)return [item(owner.emptyCarry,owner)];
  const load=owner.load;
  if(load?.server!==actor || load.lost || owner.task?.actor && owner.task.actor!==actor)return [];
  const wine=owner.task?.wine;
  if(wine){
    const phase=wine.phase;
    if(phase==='collect' && owner.task.time>wine.duration*.45 ||
       phase==='return' && owner.task.time<wine.duration*.43)return [];
    return [item(wine.white?'prepChardonnay':'prepClaret',wine)];
  }
  const key=load.key || actor.carry;
  return key?[item(key,load)]:[];
}

function landing(view,actor,hit){
  const aisle=shopAisle(view),start=floorAt(view,actor);
  const {x,z,heading=0}=actor;
  const angle=Math.atan2(.16*(hit.vx||0)+Math.sin(heading),.16*(hit.vz||0)+Math.cos(heading));
  for(const step of [.68,.46,.29])for(const shift of [0,.59,-.59,1.24,-1.24,1.96,-1.96,Math.PI]){
    const dx=Math.sin(angle+shift)*step,dz=Math.cos(angle+shift)*step;
    const spot=roomLocal(view.plan,x+dx,z+dz);
    if(spot.b<.19 || spot.b>view.plan.depth-.19 || Math.abs(spot.a)>view.plan.width/2-.23 ||
       !aisle.clear(start,spot,.1))continue;
    return {...spot,x:x+dx,z:z+dz};
  }
  return {...start,x,z};
}

export function spillOnFall(view,actor){
  const hit=actor.reaction,owner=actor.serviceOwner;
  if(!hit?.fall || !owner || hit.spilled || actor.cleaning)return;
  const items=loadAtImpact(owner,actor);
  if(!items.length)return;
  hit.spilled=true;
  const spill={...landing(view,actor,hit),y:view.floor||0,items,actor,age:0,stage:'fall',
    source:{x:actor.x,z:actor.z,heading:actor.heading||0,height:actor.look?.height||1.76},
    shards:items.some(i=>i.material),wet:items.some(i=>i.wet),
    solids:items.some(i=>!i.material || i.full && !i.drink),remake:!!owner.load};
  const contact=actor.streetContact;
  if(contact && Math.abs(contact.time-view.lastServiceTime)<.26)contact.setting=spill.shards?'brokenWare':'droppedOrder';
  spill.art=view.group?.userData.dropSetting?.(spill);
  (view.spills??=[]).push(spill);
  actor.carry=null;
  if(owner.load){
    owner.load.lost=spill;
    owner.task=null;
    owner.phase='The server dropped your order';
    owner.resetDelivery?.();
  }
  return spill;
}

// Work from the side with a clear reach to the mess. Prefer the spot
// where the server fell but leave room for a customer still standing there.
function approach(view,spill,actor){
  const aisle=shopAisle(view),others=peopleInRoom(view,actor);
  const from=floorAt(view,actor),plan=view.plan;
  let best=Infinity,task;
  for(const n of aisle.nodes){
    if(Math.abs(n.b-spill.b)>.94 || Math.abs(n.a-spill.a)>1.42)continue;
    const [x,z]=roomPoint(plan,n.a,n.b),p={x,z},d=distance(spill,p);
    if(d<.32 || d>.9 || !aisle.clear(n,spill,.08))continue;
    const occupied=others.some(o=>distance(o,p)<.66);
    const cost=distance(actor,p)+5*Math.abs(d-.62)+(occupied?5:0);
    if(cost>=best)continue;
    const path=aisle.route(from,n);
    if(!path)continue;
    best=cost;
    task={at:0,path,point:n,actor,phase:'cleaning the floor'};
  }
  return task;
}

function change(spill,stage){
  spill.stage=stage;spill.time=0;spill.progress=0;
}

function release(spill){
  const a=spill.worker;
  if(!a)return;
  spill.walk=null;
  if(a.cleaning===spill)a.cleaning=null;
  if(a.serviceOwner===spill){
    a.serviceOwner=null;
    if(!unavailable(a))a.returning=true;
  }
  spill.worker=null;
}

function claim(view,spill){
  const original=spill.actor;
  const available=a=>!unavailable(a) && !a.cleaning && !a.reaction && !a.dj &&
    (!a.serviceOwner || a.serviceOwner.load?.lost && a===original);
  const worker=available(original)?original:spill.age>6 && view.actors.find(a=>
    a!==original && view.plan.staff.includes(a.spot) && available(a) && !a.chore && !a.requests?.length);
  if(!worker)return;
  worker.returning=null;
  worker.cleaning=spill;
  worker.serviceOwner??=spill;
  if(worker.serviceOwner!==spill)worker.serviceOwner.phase=spill.shards?'Clearing broken dishes':'Cleaning up the spill';
  spill.worker=worker;
  spill.warning??=spill.shards?(spill.items.some(i=>i.material==='glass')?
    'Watch your step! There’s glass by your feet.':'Be careful. I’m still picking up the pieces.') :
    spill.wet?'Careful, that’s slippery. I’ll get a towel.':'Let me get this off the floor.';
  change(spill,'approach');
}

function tidy(view,spill,dt){
  if(spill.worker && unavailable(spill.worker))release(spill);
  if(!spill.worker)claim(view,spill);
  const a=spill.worker;
  if(!a)return;
  if(a.reaction){
    spill.walk=null;
    change(spill,'approach');
    spill.nextTry=0;
    return;
  }
  spill.time+=dt;
  if(spill.stage==='approach'){
    const here=floorAt(view,a),d=distance(a,spill);
    if(d>.84 || d<.35 || !shopAisle(view).clear(here,spill,.08)){
      if(!spill.walk && spill.nextTry>spill.age)return;
      const task=spill.walk??=approach(view,spill,a);
      if(!task)spill.nextTry=spill.age+.6;
      const before={x:a.x,z:a.z};
      const arrived=task && followRoute(view,a,task,dt);
      walkingPose(a,distance(before,a),dt);
      if(arrived || task?.stuck>.85)spill.walk=null;
      if(spill.time<8 || d>1.08)return;
    }
    roomPose(a,'idle',dt);
    if(!facePoint(view,a,spill,dt))return;
    spill.walk=null;
    change(spill,'kneel');
    return;
  }
  roomPose(a,'idle',dt);
  const duration=spill.stage==='sweep'?2.64+.21*spill.items.length:spill.stage==='wipe'?2.46:.85;
  spill.progress=Math.min(1,spill.time/duration);
  if(spill.progress<1)return;
  if(spill.stage==='kneel')change(spill,spill.shards||spill.solids?'sweep':'wipe');
  else if(spill.stage==='sweep' && spill.wet)change(spill,'wipe');
  else if(spill.stage!=='rise')change(spill,'rise');
  else{
    release(spill);
    return true;
  }
}

export function stepSpills(view,dt,interrupted){
  const spills=view.spills;
  if(!spills?.length)return;
  for(let i=spills.length-1;i>=0;i--){
    const spill=spills[i];
    spill.age+=dt;
    if(interrupted || spill.age>50 || spill.age>.84 && tidy(view,spill,dt)){
      release(spill);
      spill.complete=true;
      spill.art?.dispose();
      spills.splice(i,1);
    }else spill.art?.update();
  }
}
