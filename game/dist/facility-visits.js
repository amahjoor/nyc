import {memberSet,stationBusy,stationFor,stationPath} from './training-stations.js';
import {deliverCourse,interruptedDelivery,spillOnFall,stepSpills} from './service-spill.js';
import {clearingLoad,busTable,clearSurface} from './clearing.js';
import {lidProfile,lidContact} from './drink-profile.js';
import {counterChoice} from './counter-orders.js';
import {cafeBreak,eatCourse,holdBreak,pastryCourse,positionUtensil} from './diner-course.js';
import {frozenGrip} from './frozen-servings.js';
import {coffeePickup,counterLanding,conePickup,holdPickup} from './bakery-service.js';
import {phoneBreak,pocketPhone} from './seated-phone.js';
// Customers keep their sidewalk actor and walking route. A visit leases actual
// employees, seats, display cases and equipment until the relevant task ends.
import {chooseSample,handleSample,returnSample,parcelStation,atParcelStation} from './gift-visit.js';
import { foodId,pantryItem,heldFood,diningTable,withinOrderReach,beverage } from './shopping.js';
import { roomPoint, roomLocal, roomUnderFire } from './room.js';
import { floorAt, facePoint, followRoute, peopleInRoom, roomSeatStep, shopAisle, serviceAisle, walkingPose, roomPose } from './room-walk.js';
import { clearTravel, hasStandingRoom, pedestrianRadius } from './pedestrian-motion.js';
import { servingFor,portionKey,liftFromPlate,takeawayServing } from './food-catalog.js';
import { prepareCheck } from './check-model.js';
import { glassTarget, glassPlace, guestGlass } from './tableware.js';
import { diningPlace, servingEdge, tableTarget, serviceTable, tabletop } from './dining-place.js';
import { seatApproach, reserveSeatEntry } from './seating.js';
import { cookDish, workSteps, passOf, plateUp, clearPlate, clearWare, passApproach, stepKitchenChores } from './kitchen-line.js';

const serviceStyles={bar:'bar',club:'bar',coffee:'cafe',bakery:'cafe',diner:'restaurant',fine:'restaurant',sushi:'restaurant',steamtable:'restaurant',
  pizza:'restaurant',takeout:'restaurant',halal:'restaurant',gifts:'gifts',jewelry:'jeweler',shoes:'shoes',clothes:'apparel',tech:'phones',music:'music',gym:'gym',barber:'barber',salon:'barber'};
export const serviceMode=room=>room.grocerySlots?'grocer':serviceStyles[room.style];
const entrance={a:0,b:.5};
const dist=(a,b)=>Math.hypot(a.a-b.a,a.b-b.b);
export const walking=(actor,point,phase,path)=>({actor,point,phase,path,at:0});
export const pause=(actor,phase,time,face,clip='reach')=>({actor,phase,time,face,clip});
const ASK_PATIENCE=14, KITCHEN_ROLES=['cook','deliCook','prep'];
// A short collision pauses a ticket. An employee who has left or
// died cannot accept another one, even after an emergency times out.
export const offDuty=actor=>Boolean(actor && (actor.dead || actor.gone || actor.escape));
const release=actor=>{
  actor.serviceOwner=actor.cleaning||null;
  actor.returning=!actor.cleaning && !offDuty(actor);
  actor.carry=null;
  if(actor.reaction || offDuty(actor))return;
  actor.clip=null;actor.stride=0;actor.fade=0;
};
function employees(v) {return v.view.actors.filter(a=>v.room.staff.includes(a.spot) && !a.dj && !offDuty(a));}
export function noteOrder(actor,phase,face,count=1) {
  const duration=1.97+.492*count;
  const task=pause(actor,phase,duration,face,'idle');
  task.notes={count,duration};
  return task;
}

export function* ask(v, role='server') {
  const {view}=v;
  const staff=employees(v);
  const qualified=staff.filter(a=>a.spot.role===role);
  let employee=qualified.find(a=>!a.serviceOwner && !a.requests?.length) || qualified[0];
  if(!employee && role!=='barber')employee=view.clerk && !offDuty(view.clerk)?view.clerk:staff[0];
  if(!employee)return null;
  employee.requests??=[];
  employee.requests.push(v); v.request=employee;
  let waited=0;
  while(employee.serviceOwner || employee.reaction || employee.requests[0]!==v) {
    yield pause(v.person,'waiting for staff',.22,null,'idle');
    // Nobody waits on one busy member of staff while a colleague stands free.
    if(offDuty(employee)){
      employee.requests=employee.requests.filter(req=>req!==v);
      v.request=null;
      return null;
    }
    if((waited+=.22)<ASK_PATIENCE)continue;
    const free=employees(v).find(a=>a!==employee && !a.serviceOwner && !a.requests?.length &&
      (role==='barber' ? a.spot.role==='barber' : KITCHEN_ROLES.includes(role)===KITCHEN_ROLES.includes(a.spot.role)));
    waited=0;
    if(!free)continue;
    employee.requests=employee.requests.filter(req=>req!==v);
    employee=free;(employee.requests??=[]).push(v);v.request=employee;
  }
  employee.requests.shift(); v.request=null;
  // Service can advance while the register is paused by a menu. Retire
  // an earlier receipt's keypress at the moment this clerk is booked.
  if(employee===view.clerk)view.tillInput=employee.keying=null;
  employee.serviceOwner=v; employee.returning=null; v.employee=employee;return employee;
}
export function done(v) {if(v.employee){release(v.employee);v.employee=null;}}
// Check the last side-step as well as the aisle nodes. In a wide
// wall-side booth the calculated turn can be behind the wall even
// though both the starting position and the seat are inside the store.
function seatLane(view,aisle,fixture,from,to){
  const p=floorAt(view,to),r=view.plan;
  if(p.b<.148 || p.b>r.depth-.148 || Math.abs(p.a)>r.width*.5-.18)return false;
  return aisle.clear(floorAt(view,from),p,.10,fixture);
}
function freeSeat(v,spots=v.room.seats) {
  const occupied=v.playerSeat?.(), aisle=shopAisle(v.view);
  let spare=false,fromPickup;
  for(const spot of spots) {
    if(spot===v.view.companionPlace && v.mode!=='companion')continue;
    const invitation=v.view.invitation;
    if(spot===invitation?.spot && invitation.guest.sitting && !invitation.guest.gone &&
        invitation.until>v.view.lastServiceTime)continue;
    if(v.mode==='bar' && !spot.counterPlace?.bar)continue;
    if(v.mode==='barber' && ['salon','barber'].includes(v.room.place.kind) && spot.fixture?.shape!=='cuttingChair')continue;
    const [x,z]=roomPoint(v.room,spot.a,spot.b);
    if(v.view.occupied.has(spot) || occupied && Math.hypot(x-occupied.x,z-occupied.z)<.25) continue;
    const [fx,fz]=roomPoint(v.room,spot.a+spot.da,spot.b+spot.db);
    const seat={...spot,x,z,y:v.view.floor,heading:Math.atan2(fx-x,fz-z)};
    const fixture=spot.fixture ?? v.room.things.find(t=>t.solid && t.a===spot.a && t.b===spot.b);
    const table=serviceTable(v.room,spot);
    if(v.room.finish?.bakery && (!table?.cafeSet || v.view.actors.some(a=>a.diningTable===tabletop(table))))continue;
    if(v.mode==='bar'){
      if(v.view.claims.has(table))continue;
      // Always keep a free stool for a walk-in player.
      if(!spare){spare=true;continue;}
    }
    if((v.mode==='restaurant'||v.mode==='cafe') && (!table || dist(table,spot)>1.65 || v.view.claims.has(table)))continue;
    const clear=(a,b)=>seatLane(v.view,aisle,fixture,a,b);
    // Let the normal walking controller handle most of the way around
    // the backrest. Reserve the shortest usable turn into the seat.
    let approach;
    if(v.room.finish?.bakery)fromPickup??=serviceAisle(v.view,v.person);
    for(const node of (fromPickup||aisle).nodes){
      const near=dist(node,spot);
      if(near>=1.05 || (approach && near>=approach.cost))continue;
      const [fromX,fromZ]=roomPoint(v.room,node.a,node.b);
      const path=seatApproach({x:fromX,z:fromZ},seat,clear);
      if(!path)continue;
      let cost=near+path.length;
      if(fromPickup && Math.abs(node.a)>v.room.width/2-.46)cost+=1;
      if(v.mode==='restaurant'){
        for(let step=node;step.prev;step=step.prev)cost+=.055;
      }
      if(!approach || cost<approach.cost)approach={node,fromX,fromZ,path,cost};
    }
    if(approach){
      const {node,fromX,fromZ,path}=approach;
      const walk=fromPickup?.route(floorAt(v.view,v.person),node);
      if(fromPickup && !walk)continue;
      v.spot=spot; v.view.occupied.add(spot);
      if(v.mode==='restaurant' || v.mode==='bar' || v.mode==='cafe'){v.table=table;v.view.claims.set(table,v);}
      v.seat={...seat,fixture,fromX,fromZ,fromY:v.view.floor,path,walk,progress:0,weight:0,
        duration:Math.max(1.5,3.8*path.length/v.person.look.pace),node};
      return true;
    }
  }
  return false;
}
// A social guest uses the same walkable aisles and chair approach as
// a customer without requesting a meal or claiming the player's order.
export function seatCompanion(view,person,spots,playerSeat){
  const task={view,room:view.plan,person,mode:'companion',playerSeat};
  if(!freeSeat(task,spots))return null;
  person.backToSeat={...task,wait:0,lift:task.spot.lift||0};
  person.spot=task.spot;
  return task.spot;
}
// An escort or another guest can occupy the originally planned chair approach.
// Check the actual route, then keep its short sweep clear during the animation.
function chairPath(v,from,others) {
  const {view,person,seat}=v, aisle=shopAisle(view);
  const clear=(a,b)=>{
    const dx=b.x-a.x,dz=b.z-a.z,gap=Math.hypot(dx,dz);
    return seatLane(view,aisle,seat.fixture,a,b) &&
      (!gap || clearTravel(person,dx/gap,dz/gap,gap,others,a.x,a.z)>=gap);
  };
  if(from!==person && !hasStandingRoom({...from,y:view.floor,look:person.look},others))return null;
  return seatApproach(from,seat,clear);
}
function setChairPath(v,from,path) {
  const {seat,person}=v;
  seat.fromX=from.x;seat.fromZ=from.z;seat.path=path;
  reserveSeatEntry(seat,person.look.pace);
  seat.clearance=[];
  let prev=from;
  for(const next of [...path.points,seat]){
    const count=Math.max(1,Math.ceil(Math.hypot(next.x-prev.x,next.z-prev.z)/.12));
    for(let i=0;i<=count;i++)seat.clearance.push({reservedSpace:true,x:prev.x+(next.x-prev.x)*i/count,z:prev.z+(next.z-prev.z)*i/count,y:seat.y,look:person.look});
    prev=next;
  }
}
function openChairApproach(v,others,connected=null) {
  const {view,person,seat}=v;
  const at=person.sitting && seat.walk?roomLocal(v.room,seat.fromX,seat.fromZ):floorAt(view,person);
  const nodes=shopAisle(view).nodes.filter(n=>dist(n,v.spot)<1.1);
  nodes.sort((a,b)=>{
    if(connected && connected.has(a)!==connected.has(b))return connected.has(a)?-1:1;
    return dist(a,at)-dist(b,at);
  });
  for(const node of nodes){
    const [x,z]=roomPoint(v.room,node.a,node.b),from={x,z};
    const path=chairPath(v,from,others);
    if(path)return {node,from,path};
  }
}
// Keep the current itinerary suspended while recovering the original
// chair. Do not restart the visit, take a second order or charge twice.
export function stepBackToSeat(view,person,dt){
  const v=person.backToSeat;
  if(!v)return false;
  if(person.dead || person.gone || person.wound || person.escape || person.visit?.scared ||
    person.visit?.interrupted || view.closed || view.handoff || !view.occupied.has(v.spot)){
    if(!person.sitting)view.occupied.delete(v.spot);
    person.backToSeat=null;
    return false;
  }
  if(person.reaction)return true;
  const {seat}=v;
  if(person.sitting){
    roomSeatStep(view,person,seat,dt);
    if(seat.progress>=1){
      // Service generators keep references to the original seat. Hand it
      // back with the actual exit path, including the side used this time.
      if(v.original?.path){
        Object.assign(v.original,seat,{clearance:null});
        person.seat=v.original;
      }else person.seat=v.original||v.spot;
      person.lift=v.lift;
      person.backToSeat=null;
      person.clip=null;person.from=null;person.stride=0;
    }
    return true;
  }
  if(v.wait>0){
    v.wait-=dt;
    roomPose(person,'idle',dt);
    return true;
  }
  if(v.route){
    v.route.age+=dt;
    if(followRoute(view,person,v.route,dt) || v.route.age>3.2){
      v.route=null;v.wait=.09;
    }
    return true;
  }
  const others=peopleInRoom(view,person);
  const path=Math.hypot(seat.x-person.x,seat.z-person.z)<1.35 && chairPath(v,person,others);
  if(path){
    setChairPath(v,person,path);
    seat.fromAngle=person.heading;
    const diff=seat.heading-seat.fromAngle;
    seat.turn=Math.atan2(Math.sin(diff),Math.cos(diff));
    person.seat=seat;person.sitting=true;person.spot=v.spot;
    return true;
  }
  // A person standing in the turn can block the near approach. Try the
  // other side, then wait before querying the aisle again.
  const approach=openChairApproach(v,others);
  const route=approach && shopAisle(view).route(floorAt(view,person),approach.node);
  if(route?.length)v.route={...walking(person,approach.node,'walking to seat',route),age:0};
  else {
    v.wait=.52;
    turnTo(person,seat,dt);
    roomPose(person,'idle',dt);
  }
  return true;
}

function* sit(v) {
  yield walking(v.person,v.seat.node,'walking to seat',v.seat.walk);
  for(;;){
    const others=peopleInRoom(v.view,v.person);
    const path=Math.hypot(v.person.x-v.seat.x,v.person.z-v.seat.z)<1.5 && chairPath(v,v.person,others);
    if(path){setChairPath(v,v.person,path);break;}
    const approach=openChairApproach(v,others);
    if(approach)yield walking(v.person,approach.node,'walking to seat');
    else yield pause(v.person,'walking to seat',.35,null,'idle');
    if((v.seatTries=(v.seatTries||0)+1)>40){v.giveUp=true;return;}
  }
  v.seat.fromAngle=v.person.heading;
  v.seat.turn=Math.atan2(Math.sin(v.seat.heading-v.person.heading),Math.cos(v.seat.heading-v.person.heading));
  // Choosing a dish, ordering, and tasting are different moments for a tablemate.
  if(v.mode==='restaurant' || v.mode==='bar')v.courseState='menu';
  v.person.sitting=true;v.person.seat=v.seat;v.person.spot=v.spot;
  yield {actor:v.person,phase:'sitting down',seating:v.seat};
  v.seat.clearance=null;
}
// A register in a small dining room may be beside the only open
// side of a chair. A free worker can move away from the seat sweep,
// wait for the guest to stand, then return to their station.
function clearChair(v,others){
  const {view,room}=v,aisle=shopAisle(view);
  for(const worker of others){
    if(!room.staff.includes(worker.spot) || worker.returning || worker.serviceOwner ||
       offDuty(worker) || worker.reaction || worker.carry || worker.sitting ||
       Math.hypot(worker.x-v.person.x,worker.z-v.person.z)>1.93)continue;
    const path=openChairApproach(v,others.filter(other=>other!==worker));
    if(!path)continue;
    const lane=[path.from,...path.path.points,v.seat];
    const at=floorAt(view,worker),people=peopleInRoom(view,worker);
    let best,cost=Infinity;
    for(const node of aisle.nodes){
      const [x,z]=roomPoint(room,node.a,node.b);
      const gap=Math.hypot(x-worker.x,z-worker.z);
      if(gap<.33 || gap>1.96 || gap>=cost || node.b<.67 ||
         lane.some(p=>Math.hypot(x-p.x,z-p.z)<.94) || !aisle.clear(at,node,.15))continue;
      if(clearTravel(worker,(x-worker.x)/gap,(z-worker.z)/gap,gap,people)<gap)continue;
      best=node;cost=gap;
    }
    if(!best)continue;
    worker.returning={...walking(worker,best,'making room'),aside:v};
    return;
  }
}

function* stand(v) {
  // For a chair approached from the pickup shelf, prefer the aisle
  // traced past the other diners. A closer gap can be a dead end.
  const entry=v.seat.walk && {x:v.seat.fromX,z:v.seat.fromZ};
  for(;;){
    const others=peopleInRoom(v.view,v.person);
    // The nearest standing point can be a pocket between the wall,
    // a cabinet and the next diner. Search back from the entrance
    // before committing to either side of the chair.
    const connected=others.some(p=>p.sitting)?new Set(serviceAisle(v.view,v.person,entrance).nodes):null;
    const back=entry && chairPath(v,entry,others);
    if(back && (!connected || connected.has(v.seat.node))){setChairPath(v,entry,back);break;}
    const approach=openChairApproach(v,others,connected);
    if(approach){setChairPath(v,approach.from,approach.path);break;}
    if(back){setChairPath(v,entry,back);break;}
    clearChair(v,others);
    yield pause(v.person,'standing up',.35,null,'idle');
  }
  v.seat.leaving=true;yield {actor:v.person,phase:'standing up',seating:v.seat};
  v.person.sitting=false;v.person.seat=null;v.person.spot=null;
  v.view.occupied.delete(v.spot);v.spot=null;
}
export function sample(v,shape) {return shape && v.room.things.find(t=>t.shape===shape);}
function pay(v) {
  if(!v.paid){v.sale(v.room.place,v.item.price);v.paid=true;}
}
function waitingPoint(v,index) {
  if(v.view.route.queue)return v.view.route.queue[index];
  const aisle=shopAisle(v.view), service=v.parcelStation?.customer || v.view.route.path.at(-1);
  const points=v.view.queueSpots??=(()=>{
    const points=[service];
    const nodes=[...aisle.nodes].filter(n=>n.b>.95 && dist(n,service)<4.5);
    if(v.parcelStation){
      // Queue down the register side. Leave a clear lane down the
      // centre for the customer returning with the parcel.
      const side=v.room.finish.side;
      const score=p=>dist(p,service)+Math.abs((p.a-service.a)*side-1.246)
        +Math.max(0,p.b-service.b+.46)*2;
      nodes.sort((a,b)=>score(a)-score(b));
    }else nodes.sort((a,b)=>dist(a,service)-dist(b,service));
    for(const n of nodes) if(points.every(p=>dist(p,n)>.83) && points.length<4)points.push(n);
    return points;
  })();
  return points[Math.min(index,points.length-1)];
}
function* queueAtCounter(v) {
  const {view,person}=v;view.queue.push(v);
  let previous=-1;
  while(true) {
    const index=view.queue.indexOf(v);
    if(index!==previous){
      const turn=walking(person,waitingPoint(v,index),index?'queuing':'at the counter');
      turn.queueIndex=index;
      yield turn;
      previous=index;
      continue;
    }
    if(index===0)break;
    yield pause(person,'queuing',.25,view.route.staff,'idle');
  }
}
function leaveQueue(v) {const i=v.view.queue.indexOf(v);if(i>=0)v.view.queue.splice(i,1);}

function* tender(v,employee,phase){
  const person=v.person;
  person.carry='cash';person.time=0;
  yield pause(person,phase,.82,floorAt(v.view,employee),'giveCash');
  person.carry=null;
}
// Guests reaching the bar find the drink waiting for them. A café
// customer already has the first cup in hand on the way to the seat.
function* finishDrink(v,glass,kind,fromHand=false){
  v.courseState='served';
  const {person,view}=v;
  const mark=person.tableGlass={...guestGlass(view,glass),timed:true};
  person.carry=kind;
  if(!fromHand)yield pause(person,'at the bar',.84+.96*view.random(),null,'idle');
  const recess={};
  for(const left of [1,0]){
    const sip=pause(person,'drinking',mark.duration,null,'idle');
    sip.sip=sip.time;
    if(left)sip.nextBreak=recess;
    sip.fromHand=fromHand && left===1;
    yield sip;
    v.courseState=left?'tasting':'finished';
    person.carry=portionKey(kind,left);
    if(left){
      const rest=fromHand?1.73+2.61*view.random():3.4+4*view.random();
      yield* cafeBreak(v,recess,fromHand?'at the café':'at the bar',rest);
    }
  }
}

function leaveGlass(v,glass){
  const {view,person,table,spot}=v;
  const emptyCarry=person.carry;
  person.carry=null;person.tableGlass=null;
  view.group?.userData.drinkAt?.(glass,'mug',true,v.item,0);
  view.cleanups.push({table,seat:spot,mug:glass,emptyCarry,server:null,left:1.4});
  v.table=null;
}

// The two sides of a display case share a single order. Both motions
// meet on the marble. The customer takes over its draw on that frame.
function* counterHandoff(v,clerk,kind,worker,drink){
  const {view,person,pickupSpot:spot}=v;
  const ice=frozenGrip(kind);
  if(ice){
    spot.carryHeight=spot.h;
    spot.y=spot.h+(ice.clearance||0);
  }
  const phaseToCase=drink?'bringing drink to pickup':'bringing order to pickup';
  yield {...walking(clerk,worker,phaseToCase),contact:glassTarget(view,spot)};
  yield pause(clerk,'turning to the counter',.34,spot,'idle');
  const phase=drink?'handing over drink':'handing over food';
  const place=drink || ice?setGlass(view,clerk,phase,spot):setDown(view,clerk,phase,spot,spot);
  if(ice?.clearance){
    place.time=place.glass.duration=1.12;
    place.glass.exchange=kind;
  }
  const target=place.glass||place.delivery;
  const lift=pause(person,drink?'picking up drink':'picking up food',place.time,spot,place.clip);
  lift[place.glass?'glass':'delivery']={...target,collect:true};
  place.handoff=lift;
  yield place;
  if(drink || ice)v.liftedCup={at:view.lastServiceTime,height:spot.carryHeight??spot.y};
  v.pickupSpot=null;
}

// Unlike a coffee bar, a pastry case can face either way or span
// the back of the shop. The cook also takes orders at the till.
function* bakery(v){
  const {view,room,item}=v,drink=beverage(item);
  yield* queueAtCounter(v);
  const clerk=yield* ask(v,view.route.staff.role);
  if(!clerk){leaveQueue(v);return;}
  yield walking(clerk,clerk.spot,'taking order');
  const pass=passOf(view);
  for(let i=0;i<24 && !v.portion;i++){
    v.portion=holdPickup(view,pass,drink);
    if(!v.portion)yield pause(v.person,'waiting for pickup',.31,clerk.spot,'idle');
  }
  if(!v.portion){done(v);leaveQueue(v);return;}
  yield* tender(v,clerk,'ordering and paying');
  pay(v);
  v.pickupSpot=v.portion;
  const route=view.route.pickup[v.portion.index];
  const frozen=frozenGrip(takeawayServing(item));
  const {customer,worker}=frozen?.clearance?conePickup(view,v.portion,route,v.person.look?.height):route;
  const contact=glassTarget(view,v.pickupSpot);
  yield {...walking(v.person,customer,'waiting at pickup'),contact};
  const label=drink?'Barista':room.finish.ice?'Scoop shop':'Baker';
  yield* workSteps(v,clerk,item,{label});
  const pastry=!drink && liftFromPlate(servingFor(item)?.slice(6));
  const dineIn=(drink?v.number%6!==4:pastry && v.number%6!==5) && freeSeat(v);
  const kind=dineIn?servingFor(item,true):takeawayServing(item);
  // Pick up with the hand that will set the cup on the table.
  const glass=dineIn && drink && cupSpot(v);
  if(dineIn && pastry)v.pastry=kind;
  while(!(yield* deliverCourse(v,clerk,kind,counterHandoff(v,clerk,kind,worker,drink)))){
    yield* workSteps(v,clerk,item,{label});
  }
  clearPortion(v);
  done(v);leaveQueue(v);
  if(v.pastry)yield* pastrySeat(v,kind);
  else if(dineIn)yield* cafeSeat(v,kind,glass);
  else v.purchaseCarry=kind;
}

function* cafe(v) {
  const {view,person}=v;
  const rail=view.coffeePickup??=coffeePickup(view);
  if(!rail)return;
  const {worker,customer,spot}=rail;
  const dineIn=v.number%2===0 && freeSeat(v);
  yield* queueAtCounter(v);
  const barista=yield* ask(v);
  if(!barista){leaveQueue(v);return;}
  yield walking(barista,barista.spot,'taking order');
  yield* tender(v,barista,'ordering and paying');pay(v);
  v.courseState='ordered';
  v.pickupSpot=spot;
  yield {...walking(person,customer,'waiting at pickup'),contact:glassTarget(view,spot)};
  // A small coffee window uses one lane for payment and pickup.
  // Let the takeaway through before inviting the next guest forward.
  if(dineIn || dist(waitingPoint(v,0),customer)>1.13)leaveQueue(v);
  const kind=dineIn?servingFor(v.item,true):takeawayServing(v.item);
  const glass=dineIn && cupSpot(v);
  do{
    yield* workSteps(v,barista,v.item,{label:'Barista'});
  }while(!(yield* deliverCourse(v,barista,kind,counterHandoff(v,barista,kind,worker,true))));
  done(v);
  if(dineIn)yield* cafeSeat(v,kind,glass);
  else v.purchaseCarry=kind;
}

function cupSpot(v){
  const {view}=v;
  const glass=glassPlace(view,v.table,v.spot,{reservePlate:false});
  const [x,z]=roomPoint(v.room,glass.a,glass.b);
  const seat=v.seat;
  v.cupRight=(x-seat.x)*Math.cos(seat.heading)-(z-seat.z)*Math.sin(seat.heading)<0;
  return glass;
}

function* pastrySeat(v,kind){
  const {person,view,table,spot}=v;
  yield* sit(v);
  if(v.giveUp){v.purchaseCarry=takeawayServing(v.item);return;}
  const {a,b}=glassPlace(view,table,spot,{reservePlate:false});
  // Face the cut side toward the guest. This also sets the plate
  // orientation in the room while the guest is checking a phone.
  const setting={a,b,surface:table.h+.001,face:[spot.db,-spot.da]};
  const target=tableTarget(view,table,setting);
  const duration=1.85;
  yield {...pause(person,'setting down pastry',duration,null,'idle'),
    delivery:{...target,duration,seated:true}};
  yield* pastryCourse(v,setting,target,kind);
  yield* stand(v);
  view.cleanups.push({table,seat:spot,setting,server:null,left:1.4,emptyCarry:portionKey(kind,0)});
  v.table=null;
}

function* cafeSeat(v,kind,glass){
  yield* sit(v);
  if(v.giveUp){v.purchaseCarry=kind;return;}
  yield* finishDrink(v,glass,kind,true);
  leaveGlass(v,glass);
  yield* stand(v);
}

// A party waiting for a server can spend several seconds here. Choose two
// reachable marks on the same side, outside the entry lane and door swing.
function greeting(v) {
  const {view,person,room}=v,aisle=shopAisle(view);
  const others=peopleInRoom(view,person), skew=room.skew||0;
  const side=Math.sign(v.table.a)||1;
  const fits=p=>{
    const [x,z]=roomPoint(room,p.a,p.b);
    return Math.abs(p.a)<room.width/2-.36 && aisle.clear(p,p,.31) &&
      hasStandingRoom({x,z,y:view.floor,look:person.look},others);
  };
  for(const sign of [side,-side]){
    const at=(x,z)=>({a:x*sign-skew*z,b:z});
    for(const width of [1,1.25,1.5])for(const b of [.76,1.1,1.39]){
      const guest=at(width,b);
      if(!fits(guest) || !aisle.clear(entrance,guest,.29))continue;
      for(const lateral of [width,1,1.5,1.85]){
        const host=at(lateral,b+.94);
        if(fits(host) && aisle.clear(guest,host,.23))return {guest,host};
      }
    }
  }
  return null;
}

// A glass travels in the server's hand up to contact. This same point
// becomes the origin of the table mesh when the gesture is over.
export function setGlass(view,actor,phase,spot){
  const lay=pause(actor,phase,1.52,spot,'idle');
  lay.glass={...glassTarget(view,spot),duration:lay.time};
  return lay;
}

export function setDown(view,actor,phase,table,setting){
  const lay=pause(actor,phase,.926,setting||table,'reach');
  if(actor.carry?.startsWith('plate-'))lay.delivery={...tableTarget(view,table,setting),duration:lay.time};
  return lay;
}

// Keep the escort beside the guest's path. Standing on the nearest
// node to a table can close the entire aisle in front of a booth.
function escortMark(v,fallback){
  const {view,room,seat,person,table}=v,aisle=shopAisle(view);
  const start=floorAt(view,person),route=aisle.route(start,seat.node);
  if(!route)return fallback;
  const skew=room.skew||0;
  const width=(at,p,q)=>{
    const dz=q.b-p.b,dx=q.a-p.a+skew*dz;
    const z=at.b-p.b,x=at.a-p.a+skew*z;
    const t=Math.max(0,Math.min(1,(dx*x+dz*z)/(dx*dx+dz*dz||1)));
    return Math.hypot(x-dx*t,z-dz*t);
  };
  let cost=Infinity,best=null;
  const people=peopleInRoom(view,v.employee);
  for(const mark of aisle.nodes){
    if(mark.b<.67 || dist(mark,table)>2.85 || Math.abs(mark.a)>room.width/2-.26)continue;
    let space=Infinity,prev=start;
    for(const node of route){space=Math.min(space,width(mark,prev,node));prev=node;}
    const score=dist(mark,table)+.53*dist(mark,seat.node)+
      9*Math.max(0,.765-space)+4*Math.max(0,1.05-dist(mark,v.spot));
    if(score>=cost || !aisle.clear(mark,mark,.23))continue;
    const [x,z]=roomPoint(room,mark.a,mark.b);
    if(!hasStandingRoom({x,z,y:view.floor,look:v.employee.look},people))continue;
    best=mark;cost=score;
  }
  return best||fallback;
}

// A visiting party uses the same folio and printed line items as the
// player. Keep the glass or place setting on the table during payment.
function* settle(v,setting,glass){
  const {person,view,room,table,spot,item}=v;
  const server=yield* ask(v,table.bar?'cashier':'server');
  const order={view,room,table,items:[{
    item,price:item.price,state:'table',drink:!!glass,spot:glass,setting
  }]};
  const paths=table.bar?shopAisle(view):serviceAisle(view,server);
  const book=v.book=prepareCheck(order,server,spot,paths);
  const space=pedestrianRadius(person)+pedestrianRadius(server)+.028;
  // The person on the next stool may stand up during the walk.
  // Recheck the last step in the live scene before lowering the book.
  for(let attempt=0;attempt<3;attempt++){
    const aisle=attempt?serviceAisle(view,server):paths;
    const from=floorAt(view,server);
    const edge=servingEdge(aisle,room,from,table,spot,book.spot,space) ||
      servingEdge(shopAisle(view),room,from,table,spot,book.spot,space) || server.spot;
    const approach=walking(server,edge,'bringing check',aisle.route(from,edge));
    approach.contact=book.target;
    yield book.handoff(approach,'carry');
    if(Math.hypot(server.x-book.target.x,server.z-book.target.z)<=.906)break;
  }
  if(Math.hypot(server.x-book.target.x,server.z-book.target.z)>.906){
    // A player can stand in the only gap beside a banquette. Bring
    // the bill back to the till and let the guest pay on their way out.
    yield book.handoff(walking(server,server.spot,'returning to register'),'carry');
    clearCheck(v);done(v);
    v.payAtCounter=true;
    return;
  }
  yield book.handoff(pause(server,'bringing check',.52,book.spot,'idle'),'carry');
  yield book.handoff(pause(server,'leaving check',1.61,book.spot,'idle'),'place');
  book.rest();
  const duration=2.72+.323*(v.number%3);
  const gesture=pause(person,'settling check',duration,null,'idle');
  const exchange=book.exchange('cash',0);
  gesture.payment={duration,exchange};
  yield gesture;
  exchange.finish();
  pay(v);
  yield book.handoff(pause(server,'collecting check',1.44,book.spot,'idle'),'collect');
  yield book.handoff(walking(server,server.spot,'returning to register'),'carry');
  clearCheck(v);
  done(v);
}

function clearCheck(v){
  v.book?.dispose();
  v.book=null;
}

function* restaurant(v) {
  // Full tables leave the next party waiting by the entrance. Counter-only
  // footprints serve a takeaway on the same route as other walk-up orders.
  if(!v.view.hasDiningSeat) {yield* retail(v,'counter');return;}
  if(!v.seat){yield* retail(v,'counter');return;}
  const meeting=greeting(v);
  if(meeting)yield walking(v.person,meeting.guest,'waiting for host',[meeting.guest]);
  const host=yield* ask(v);
  yield walking(host,meeting?.host || entrance,'welcoming guest');
  yield pause(host,'seating guest',.6,floorAt(v.view,v.person),'talk');
  const table=v.table,seat=v.spot;
  const service={a:v.seat.node.a,b:v.seat.node.b};
  // A server reaches the open edge of this guest's table.
  const nearby=shopAisle(v.view).nodes.filter(n=>dist(n,table)<1.45 && dist(n,v.spot)>.56);
  nearby.sort((a,b)=>dist(a,table)-dist(b,table));
  const side=nearby[0]||service;
  const hostMark=escortMark(v,side);
  yield { ...walking(host,hostMark,'escorting to table'), follower:v.person };
  // A host standing beside a booth can fill its only aisle. Once
  // the guest has followed, step away while they turn into the seat.
  done(v);
  yield* sit(v);
  if(v.giveUp)return;
  let server=yield* ask(v);
  yield walking(server,side,'approaching guest');
  yield noteOrder(server,'taking table order',v.spot);done(v);
  v.courseState='ordered';
  // The kitchen makes it at the stations the dish needs and sets it on the pass.
  v.recess={start:v.view.lastServiceTime,end:Infinity};
  v.phoneBreak=phoneBreak(v);
  const serving=servingFor(v.item,true),lifted=liftFromPlate(serving?.slice(6));
  const setting=diningPlace(v.room,v.view.floor,table,v.spot,v.item);
  function* toTable(){
    const edge=servingEdge(shopAisle(v.view),v.room,floorAt(v.view,server),table,v.spot,setting);
    yield walking(server,edge||side,'serving table');
    yield setDown(v.view,server,'setting down plate',table,setting);
  }
  for(;;){
    const plated=yield* cookDish(v,v.item);
    let from=null;
    if(!plated || plated.held)server=plated?.held || (yield* ask(v));
    else{
      v.portion=plated;
      server=yield* ask(v);
      from=passApproach(v.view,plated,server);
      if(from)yield walking(server,from,'collecting plate');
    }
    v.recess.end=v.view.lastServiceTime+.65;
    pocketPhone(v);
    clearPortion(v);
    if(yield* deliverCourse(v,server,serving,toTable()))break;
    done(v);
    v.recess.end=Infinity;
  }
  v.recess=null;
  v.phoneBreak=null;
  done(v);
  if(lifted)yield* pastryCourse(v,setting,tableTarget(v.view,table,setting),serving);
  else{
    v.view.group?.userData.mealAt?.(table,true,v.item,2,setting);
    yield* eatCourse(v,setting);
  }
  yield* settle(v,setting);
  yield* stand(v);
  // The table remains reserved until a free server buses the plate.
  v.view.cleanups.push({table,seat,setting,server:null,left:1.6,emptyCarry:portionKey(servingFor(v.item,true),0)});
  v.table=null;
}

function clearPortion(v){
  clearWare(v);
  if(!v.portion)return;
  clearPlate(v,v.portion);v.portion=null;
}

function caseApproach(t,side=1) {
  const [da,db]=t.face||[0,-1];
  return {a:t.a+side*da*(t.w/2+.35),b:t.b+side*db*(t.d/2+.35)};
}
function* jeweler(v) {
  const {view,person}=v;
  const cases=v.room.things.filter(t=>t.shape==='showcase' && t.more?.items==='rings');
  if(!cases.length){yield* retail(v,'counter');return;}
  const pass=v.number%3!==1;
  for(let round=0;round<(pass?1:2);round++) {
    let display;
    while(!(display=cases.find(t=>!view.claims.has(t))))yield pause(person,'browsing collection',.45,null,'idle');
    v.display=display;view.claims.set(display,v);
    yield walking(person,caseApproach(display),'browsing jewelry');
    yield pause(person,'looking at rings',2.0,display,'idle');
    const jeweler=yield* ask(v);
    yield walking(jeweler,caseApproach(display,-1),'joining shopper');
    yield pause(jeweler,'lifting ring from case',.75,display,'pickUp');
    view.group?.userData.sampleAt?.(display,false);jeweler.carry='jewel';
    yield pause(jeweler,'showing ring',2.3,floorAt(view,person));
    if(pass){pay(v);v.purchaseCarry='jewelBag';person.carry=v.purchaseCarry;}
    else yield pause(jeweler,'returning ring',.85,display);
    if(pass) {
      // The selected piece leaves with the buyer. A replacement comes from stock.
      yield walking(jeweler,jeweler.spot,'packing purchase');
      yield walking(jeweler,caseApproach(display,-1),'replenishing display');
    }
    view.group?.userData.sampleAt?.(display,true);view.claims.delete(display);v.display=null;done(v);
    if(!pass && round===0){
      const other=v.room.things.find(t=>t.shape==='showcase' && t!==display);
      if(other){yield walking(person,caseApproach(other),'browsing watches');yield pause(person,'considering collection',2,other,'idle');}
    }
  }
}

function* workout(v) {
  const {view,person}=v,room=v.room;
  const choices=room.things.filter(stationFor);
  const first=Math.floor(view.random()*choices.length);
  let machine,route;
  for(let attempt=0;attempt<4 && !machine;attempt++){
    const start=floorAt(view,person);
    for(let i=0;i<choices.length;i++){
      const next=choices[(i+first)%choices.length];
      if(stationBusy(view,next))continue;
      route=stationPath(view,next,start,person);
      if(route){machine=next;break;}
    }
    if(!machine)yield pause(person,'waiting for equipment',.61,null,'idle');
  }
  if(!machine)return;
  view.claims.set(machine,v);v.display=machine;
  const {end,spot,path}=route;
  const set=memberSet(view,machine,view.random);
  yield walking(person,end,'approaching equipment',path);
  const step=dist(end,spot)>.015 || spot.up>0;
  if(step)yield {actor:person,point:spot,path:[spot],at:0,phase:'mounting equipment',rise:spot.up};
  if(dist(floorAt(view,person),spot)<.07){
    const [fa,fb]=machine.face||[0,-1];
    const reverse=machine.shape==='reformer' || machine.shape==='weightBench';
    const forward={a:spot.a+(reverse?fa:-fa),b:spot.b+(reverse?fb:-fb)};
    const clip=machine.shape==='treadmill'?set.drill.id:'idle';
    yield {...pause(person,'training',set.duration,forward,clip),training:set};
  }
  if(step)yield {actor:person,point:end,path:[end],at:0,phase:'stepping off equipment',rise:0};
  view.claims.delete(machine);v.display=null;
}

// Reserving the facing keeps another shopper from choosing it. Leave it
// on the shelf until the fingers close, even when rendering is skipped.
function takeFacing(owner,actor,slot,phase,shopping){
  const [x,z]=roomPoint(owner.room,slot.a,slot.b);
  const [fx,fz]=roomPoint(owner.room,slot.a+slot.da,slot.b+slot.db);
  const duration=1.593+Math.max(0,.991-slot.y)*.642+Math.max(0,slot.y-1.4)*.313;
  const task=pause(actor,phase,duration,slot,'pickUp');
  task.shelf={x,y:owner.view.floor+slot.y,z,heading:Math.atan2(fx-x,fz-z),index:slot.index,
    height:slot.y,duration,id:slot.id,held:false};
  task.lift=()=>{
    owner.collected=true;
    task.shelf.held=true;
    actor.carry=slot.id;
    if(shopping)shopping.revision++;
  };
  return task;
}
function pauseComplete(task,dt){
  task.time-=dt;
  if(task.transfer)positionUtensil(task);
  if(task.snap && task.time<=task.snapAt){task.snap();task.snap=null;}
  if(task.shelf && !task.shelf.held && task.time<=task.shelf.duration*.54)task.lift();
  if(task.shelf && task.time<=0)task.actor.clip='idle';
  return task.time<=0;
}

// The same product can have dozens of facings. Prefer a front-facing
// copy within a comfortable reach and stand closer for overhead shelves.
export function shelfDistance(height=1.71,level){
  const low=Math.max(.552,Math.min(.679,.565+.306*(height-1.56)));
  return level>1.42?.509:level<.691?low:.594;
}
function approachShelf(room,slot,actor){
  const length=shelfDistance(actor.look?.height,slot.y);
  const d=slot.db?length/Math.hypot(1,room.skew||0):length;
  return {a:slot.a+d*slot.da,b:slot.b+d*slot.db,reach:true};
}
function shelfChoice(view,actor,options,start){
  const {plan}=view,aisle=shopAisle(view);
  const limit=(actor.look?.height||1.71)-.091;
  for(let i=0;i<options.length;i++){
    const slot=options[(start+i)%options.length];
    if(slot.y>limit)continue;
    if(slot.recessed)continue;
    const at=approachShelf(plan,slot,actor);
    if(at.b<.245||at.b>plan.depth-.245||Math.abs(at.a)>plan.width/2-.245)continue;
    if(aisle.clear(at,at,.23)&&aisle.nearest(at,true))return slot;
  }
  return options[start];
}
function* groceriesVisit(v){
  const {room,view,person}=v,choices=room.grocerySlots.filter(slot=>!view.claims.has(slot) && !view.shopping?.missing(room.place.id,slot.index));
  if(!choices.length)return;
  const slot=shelfChoice(view,person,choices,Math.floor(view.random()*choices.length));
  v.slot=slot;view.claims.set(slot,v);view.shopping?.shopperStock(v,true);
  v.item=view.menu.find(item=>item.product===slot.id);
  yield walking(person,approachShelf(room,slot,person),'browsing groceries');
  yield pause(person,'reading the package',.912,slot,'idle');
  yield takeFacing(v,person,slot,'picking from shelf',view.shopping);
  yield* queueAtCounter(v);
  const clerk=yield* ask(v);
  yield walking(clerk,clerk.spot,'at checkout');
  person.carry=null;clerk.carry=slot.id;
  yield pause(clerk,'scanning groceries',1.2,room.register,'pickUp');
  yield* tender(v,clerk,'paying for groceries');
  yield pause(clerk,'returning purchase',.65,floorAt(view,person));
  pay(v);
  // Keep the exact SKU for the purchase, with a handled bag for
  // the trip home. The cashier still scans the original package.
  person.purchaseBag={item:slot.id,key:'parcel-'+(slot.index%16)};
  v.purchaseCarry=person.carry=slot.id;done(v);leaveQueue(v);
  view.shopping?.shopperStock(v,false);view.claims.delete(slot);v.slot=null;
}
function* haircut(v) {
  const {person,view}=v;
  const barber=yield* ask(v,'barber');
  if(!barber)return false;
  if(!freeSeat(v))return false;
  yield* sit(v);
  if(!person.sitting)return false;

  const s=v.spot, aisle=shopAisle(view);
  const service=v.haircut={};
  function* stage(actor,phase,seconds,clip) {
    const task=pause(actor,phase,seconds,actor===barber?s:null,clip);
    service.stage=phase;
    service.duration=seconds;
    service.task=task;
    yield task;
  }
  yield* stage(person,'settling into the chair',1.5,'idle');
  // A snapped aisle tile can leave the scissors a whole forearm from the head.
  // Walk to the exact mark, trying the sides if somebody blocks the chair back.
  let inReach=false;
  const distance=Math.max(.60,pedestrianRadius(barber)+pedestrianRadius(person)+.07);
  for(const side of [0,.80,-.80,Math.PI/2,-Math.PI/2]){
    const angle=v.seat.heading+Math.PI+side;
    const x=person.x+Math.sin(angle)*distance,z=person.z+Math.cos(angle)*distance;
    const mark=roomLocal(v.room,x,z);
    if(Math.abs(mark.a)>v.room.width/2-.18 || mark.b<.18 || mark.b>v.room.depth-.18 ||
      !hasStandingRoom({x,z,y:view.floor,look:barber.look},peopleInRoom(view,barber)))continue;
    const path=aisle.route(floorAt(view,barber),mark);
    if(!path)continue;
    yield walking(barber,mark,'beside barber chair',path);
    if(Math.hypot(barber.x-x,barber.z-z)<.075){inReach=true;break;}
  }
  if(inReach){
    yield* stage(barber,'combing sections',2.4,'cutHair');
    yield* stage(barber,'cutting hair',6.6,'cutHair');
    if(v.item.design?.hair)person.look.haircut=v.item.design.hair;
    yield* stage(barber,'styling hair',2.8,'cutHair');
  }
  barber.clip='idle';
  yield walking(barber,barber.spot,'stepping back from the chair',aisle.route(floorAt(view,barber),barber.spot));
  yield* stage(person,'checking the mirror',1.8,'idle');
  v.haircut=null;
  yield* stand(v);
  return inReach;
}

// Keep both ends of the demonstration in the same clear patch of floor.
// A point one tile past a display can put a clerk on the far side of glass.
function* joinShopper(v,worker) {
  const {view,person}=v,aisle=shopAisle(view);
  const box=worker.carry==='shoebox';
  const start=floorAt(view,person),others=peopleInRoom(view,worker).filter(p=>p!==person);
  const spacing=Math.max(.765,pedestrianRadius(worker)+pedestrianRadius(person)+.014);
  const inside=Math.sign(-start.a)||1;
  const choices=[];
  for(const angle of [0,Math.PI,.68,2.46,1.57,-.72,-2.42,-1.57]){
    const x=person.x+spacing*(v.room.tx*inside*Math.sin(angle)-v.room.nx*Math.cos(angle));
    const z=person.z+spacing*(v.room.tz*inside*Math.sin(angle)-v.room.nz*Math.cos(angle));
    const mark=roomLocal(v.room,x,z);
    if(Math.abs(mark.a)>v.room.width/2-.26 || mark.b<.33 || mark.b>v.room.depth-.26 ||
       !aisle.clear(start,mark,.155) || !aisle.clear(mark,mark,.21) || !hasStandingRoom({x,z,y:view.floor,look:worker.look},others))continue;
    const path=aisle.route(floorAt(view,worker),mark);
    if(!path)continue;
    // Prefer a direct approach where the customer needn't step out of the way.
    const [first]=path;
    const score=path.length+dist(first,mark)+dist(floorAt(view,worker),mark)+Math.abs(Math.sin(angle))*.37;
    choices.push({mark,score});
  }
  for(const {mark} of choices.sort((a,b)=>a.score-b.score).slice(0,2)){
    const path=aisle.route(floorAt(view,worker),mark);
    if(!path)continue;
    yield walking(worker,mark,box?'returning with shoes':'joining demonstration',path);
    const d=Math.hypot(worker.x-person.x,worker.z-person.z);
    if(d<.865 && aisle.clear(floorAt(view,worker),floorAt(view,person),.16))break;
  }
  const turns=pause(worker,box?'presenting shoes':'presenting sample',.653,null,'idle');
  turns.towards=person;yield turns;
  return Math.hypot(worker.x-person.x,worker.z-person.z)<.865 &&
    aisle.clear(floorAt(view,worker),floorAt(view,person),.14);
}

function* demonstration(v,worker){
  const {view,person,item}=v;
  const near=yield* joinShopper(v,worker);
  const guitar=item.model==='guitar';
  const stage=(actor,other,phase,seconds,returning=false)=>{
    const task=pause(actor,phase,seconds,floorAt(view,other),guitar && actor===person?'strum':'idle');
    task.demo={seconds,model:item.model,offer:actor===worker,partner:near?other:null,returning};
    return task;
  };
  worker.carry=['phone-rose','guitar-mahogany'].includes(item.sku)?item.sku:item.model;
  const offer=stage(worker,person,guitar?'demonstrating guitar':'demonstrating handset',3.184);
  if(near){
    const trial=stage(person,worker,guitar?'auditioning guitar':'testing handset',5.464);
    offer.handoff=trial;
    trial.handoff=stage(worker,person,'taking sample back',1.407,true);
  }
  yield offer;
  worker.carry=null;
}

// A long bench has no free floor at the sitter's hip. Approach a foot
// from the front and leave a clear lane for standing up beside the clerk.
function fittingApproach(v,worker){
  const {view,seat,room}=v,aisle=shopAisle(view),start=floorAt(view,worker);
  const sx=Math.sin(seat.heading),sz=Math.cos(seat.heading);
  const others=peopleInRoom(view,worker),candidates=[];
  for(const [forward,side] of [[.805,.578],[.805,-.578],[.954,.474],[.954,-.474],[1.089,0]]){
    const x=seat.x+sx*forward+sz*side,z=seat.z+sz*forward-sx*side;
    const mark=roomLocal(room,x,z),place={x,z,y:view.floor,look:worker.look};
    if(mark.b<.28 || mark.b>room.depth-.28 || Math.abs(mark.a)>room.width/2-.28 ||
      !aisle.clear(mark,mark,.21) || !aisle.clear(mark,seat,.12,seat.fixture) ||
      !hasStandingRoom(place,others))continue;
    const path=aisle.route(start,mark);
    if(path)candidates.push({mark,path,score:dist(start,mark)+path.length*.4+forward});
  }
  return candidates.sort((a,b)=>a.score-b.score)[0];
}

// Face the offered shoe, not the middle of the bench. That puts the
// clerk's reaching arm between the knees, even at an oblique angle.
export function shoeMarks(person,worker){
  const scale=(person.look.height||1.76)/1.76;
  const sin=Math.sin(person.heading),cos=Math.cos(person.heading);
  const side=(worker.x-person.x)*cos-(worker.z-person.z)*sin<-.124?-1:1;
  const mark=(y,z)=>({x:person.x+scale*(cos*.218*side+sin*z),y:person.y+y,
    z:person.z+scale*(cos*z-sin*.218*side)});
  return {person,side,ankle:mark(.231,.502),toe:mark(.252,.633)};
}

function* fitPair(v,worker){
  const {person,view}=v;
  worker.carry='shoebox';
  yield* sit(v);
  if(!person.sitting)return;
  // The queue may shift while the clerk walks over. Re-evaluate the
  // open side once before yielding the area to the next customer.
  for(let attempt=0;attempt<2;attempt++){
    const approach=fittingApproach(v,worker);
    if(!approach){
      if(!attempt)yield pause(worker,'waiting by bench',.47,v.spot,'idle');
      continue;
    }
    yield walking(worker,approach.mark,'bringing shoes',approach.path);
    if(Math.hypot(worker.x-person.x,worker.z-person.z)<1.22 &&
       shopAisle(view).clear(floorAt(view,worker),v.spot,.12,v.seat.fixture)){
      const fitting=shoeMarks(person,worker);
      const visit=pause(worker,'fitting shoes',3.915,floorAt(view,fitting.toe),'idle');
      visit.fitting={...fitting,seconds:visit.time};
      yield visit;
      break;
    }
  }
  if(!openChairApproach(v,peopleInRoom(view,person)))yield walking(worker,worker.spot,'making room');
  yield* stand(v);
  if(!(yield* joinShopper(v,worker)))return;
  const pass=pause(worker,'passing shoebox',1.374,floorAt(view,person),'idle');
  const take=pause(person,'accepting shoebox',1.337,floorAt(view,worker),'idle');
  pass.demo={seconds:pass.time,model:'shoebox',offer:true,partner:person};
  take.demo={seconds:take.time,model:'shoebox',offer:false,partner:worker};
  pass.handoff=take;
  yield pass;
}

function* retail(v,mode) {
  const {person,view}=v;
  const shapes={shoes:'sneaker',apparel:'shirt',phones:'phone',music:v.item.model==='album'?'album':'guitar'};
  const display=v.room.things.find(t=>t.shape===shapes[mode] && t.more?.sku===v.item.sku) || sample(v,shapes[mode]);
  let look;
  if(display) {
    // Stand at the aisle edge of the plinth, regardless of which sample on its top is selected.
    const plinth=v.room.things.find(t=>t.solid && t.y===0 && t.h<=display.y+.08 &&
      Math.abs(t.a-display.a)<=t.w/2 && Math.abs(t.b-display.b)<=t.d/2);
    look=plinth ? {a:plinth.a-Math.sign(plinth.a)*(plinth.w/2+.40),b:display.b} : caseApproach(display);
    yield walking(person,look,'browsing');yield pause(person,'examining display',1.7,display,'idle');
  }
  yield* queueAtCounter(v);
  let worker=yield* ask(v);
  yield walking(worker,worker.spot,'at counter'); yield pause(worker,'speaking with customer',1.3,floorAt(view,person),'talk');
  // A takeaway customer stays at the register until their food is ready.
  if(mode!=='counter')leaveQueue(v);
  if(mode==='barber'){
    done(v);
    if(yield* haircut(v))pay(v);
    done(v);
    return;
  }
  if(mode==='shoes' && freeSeat(v))yield* fitPair(v,worker);
  if(mode==='apparel'){
    const fitting=sample(v,'fittingRoom');
    if(fitting){
      yield walking(person,fitting,'at fitting room');yield pause(person,'trying on shirt',2.8,fitting,'idle');
      person.look.top=parseInt((v.item.design?.topColour||display?.color||'#687d73').slice(1),16);person.drawn=-1;
      yield walking(person,caseApproach(fitting),'checking fit');
    }
  }
  if(v.item.model==='album' && display){
    yield walking(person,look,'returning to the bins');
    person.carry=v.item.sku;
    const inspect=pause(person,'reading liner notes',3.91,display,'idle');
    inspect.demo={seconds:inspect.time,model:'album',offer:false};
    yield inspect;
    person.carry=null;
  }else if((mode==='phones' || mode==='music') && display){
    yield walking(person,look,'at display');
    yield* demonstration(v,worker);
  }
  if(mode==='counter')yield* workSteps(v,worker,v.item);
  pay(v);done(v);
  if(mode==='counter'){
    // The next customer can step up once this one is through the door.
    v.purchaseCarry=person.carry=takeawayServing(v.item)||'takeout';
  }
  if(mode==='gym')yield* workout(v);
}

function* giftVisit(v){
  const {person,view}=v;
  const sample=chooseSample(v);
  if(sample){
    yield walking(person,sample.approach,'browsing editions');
    const {x,z}=sample.mount;
    const gap=Math.hypot(person.x-x,person.z-z);
    if(gap>.414 && gap<.626){
      const inspect=pause(person,'examining a keepsake',sample.duration,sample.mount,'idle');
      inspect.exhibit=sample;
      yield inspect;
    }
    returnSample(v);
  }
  const station=v.parcelStation=parcelStation(view);
  yield* queueAtCounter(v);
  const clerk=yield* ask(v);
  if(!clerk){leaveQueue(v);return;}
  yield walking(clerk,clerk.spot,'at the register');
  yield pause(clerk,'discussing the edition',1.182+view.random()*.611,floorAt(view,person),'talk');
  yield* tender(v,clerk,'paying for gifts');
  if(station){
    if(!atParcelStation(view,station.customer,person))yield walking(person,station.customer,'moving to the wrapping desk');
    yield walking(clerk,station.clerk,'at the wrapping desk');
  }
  if(station && atParcelStation(view,station.customer,person) && atParcelStation(view,station.clerk,clerk)){
    const handover=pause(person,'collecting a purchase',station.duration,station.desk,'idle');
    handover.parcel=station;
    yield handover;
  }else yield pause(clerk,'wrapping a purchase',1.471,v.room.register||floorAt(view,person),'pickUp');
  pay(v);
  v.purchaseCarry='parcel-'+v.room.finish.edition;
  person.carry=v.purchaseCarry;
  done(v);leaveQueue(v);
}

// The bartender visits the reserved stool, then goes back on the
// staff queue while the guest nurses the drink. Keep the stool claimed
// until the glass is cleared, independently of the counter line.
function* sitAtBar(v){
  const {view,person,room,table,spot}=v;
  yield* sit(v);
  if(v.giveUp)return;
  const glass=glassPlace(view,table,spot);
  const edge=server=>servingEdge(shopAisle(view),room,floorAt(view,server),table,spot,glass)||server.spot;
  const bartender=yield* ask(v,'cashier');
  yield walking(bartender,edge(bartender),'taking bar order');
  yield pause(bartender,'listening to guest',1.45,spot,'talk');
  v.courseState='ordered';
  const kind=servingFor(v.item,true);
  function* toStool(){
    yield walking(bartender,edge(bartender),'serving at the bar');
    yield setGlass(view,bartender,'handing over drink',glass);
  }
  do{
    yield* workSteps(v,bartender,v.item,{label:'Bartender'});
  }while(!(yield* deliverCourse(v,bartender,kind,toStool())));
  done(v);
  yield* finishDrink(v,glass,kind);
  yield* settle(v,null,glass);
  leaveGlass(v,glass);
  yield* stand(v);
}

function* itinerary(v) {
  if(v.mode==='restaurant' && v.view.hasDiningSeat){
    while(!freeSeat(v)){
      if(!v.view.claims.size && !v.playerSeat?.())break;
      yield pause(v.person,'waiting for table',.5,null,'idle');
    }
  }
  const viaDoor=v.viaDoor;
  yield walking(v.person,entrance,'entering',[...viaDoor,entrance]);
  if(v.mode==='bar' && v.number%3!==1 && beverage(v.item) && servingFor(v.item,true) && freeSeat(v))yield* sitAtBar(v);
  else if(v.mode==='bar'){
    yield* queueAtCounter(v);
    const bartender=yield* ask(v);
    yield walking(bartender,bartender.spot,'taking bar order');
    yield* tender(v,bartender,'ordering and paying');pay(v);
    v.courseState='ordered';
    yield* workSteps(v,bartender,v.item,{label:'Bartender'});
    bartender.carry=servingFor(v.item,true);
    yield walking(bartender,bartender.spot,'serving at the bar');
    yield pause(bartender,'handing over drink',.65,floorAt(v.view,v.person));
    v.courseState='served';
    v.purchaseCarry=v.person.carry=bartender.carry;done(v);leaveQueue(v);
  }
  else if(v.room.finish?.bakery)yield* bakery(v);
  else if(v.mode==='cafe')yield* cafe(v);
  else if(v.mode==='restaurant')yield* restaurant(v);
  else if(v.mode==='jeweler')yield* jeweler(v);
  else if(v.mode==='grocer')yield* groceriesVisit(v);
  else if(v.mode==='gifts')yield* giftVisit(v);
  else yield* retail(v,v.mode);
  if(v.payAtCounter){
    yield* queueAtCounter(v);
    const clerk=yield* ask(v,v.mode==='bar'?'cashier':'server');
    yield walking(clerk,clerk.spot,'at the register');
    yield* tender(v,clerk,'paying at the counter');
    pay(v);done(v);
  }
  yield walking(v.person,entrance,'leaving');
  yield walking(v.person,v.start,'back to sidewalk',[...viaDoor].reverse().concat(v.start));
  leaveQueue(v);
}

function move(v,task,dt) {
  const {actor}=task,aisle=shopAisle(v.view);
  if(!task.path) {
    if(dist(floorAt(v.view,actor),task.point)<.015){roomPose(actor,'idle',dt);return true;}
    // The route grid is spaced 25 cm apart. Resolve the final few centimetres
    // at the package itself, where an extra half-cell can put it out of reach.
    const p=task.point;
    const end=p.reach && aisle.clear(p,p) && aisle.nearest(p,true)?p:aisle.nearest(p);
    // Seated diners will still occupy the booth by the time the
    // departing guest reaches it. Plan beyond the first turn before
    // committing to a narrow lane along the outside of a table.
    const start=floorAt(v.view,actor);
    task.path=end && ((task.phase==='leaving' && serviceAisle(v.view,actor).route(start,end)) || aisle.route(start,end));
    if(!task.path)return false;
  }
  if(actor===v.person){v.path=task.path;v.at=task.at;v.wait=0;}
  const before=floorAt(v.view,actor);
  const distanceToEnd=dist(before,task.point);
  const arrived=followRoute(v.view,actor,task,dt);
  walkingPose(actor,dist(before,floorAt(v.view,actor)),dt);
  if(task.rise!==undefined){
    task.fromLift??=actor.lift||0;task.length??=Math.max(.01,distanceToEnd);
    actor.lift=task.rise+(task.fromLift-task.rise)*Math.min(1,dist(floorAt(v.view,actor),task.point)/task.length);
    actor.y=v.view.floor+actor.lift;
  }
  if(task.follower){
    const follower=task.follower;
    if(!task.trail)task.trail={at:0,path:[]};
    const end=task.trail.path.at(-1);
    if(!end||dist(end,before)>.15)task.trail.path.push(before);
    const at=floorAt(v.view,follower);
    if(dist(at,before)>.62)followRoute(v.view,follower,task.trail,dt);
    walkingPose(follower,dist(at,floorAt(v.view,follower)),dt);
  }
  if(arrived)roomPose(actor,'idle',0);
  return arrived;
}
// A blocked aisle or a sealed counter never holds a visit for good: after a
// fair try the walker stops where they are and the next step starts from there.
export function reached(v,task,dt) {
  if(move(v,task,dt))return true;
  task.spent=(task.spent||0)+dt;
  if(task.path && task.span===undefined){
    let from=floorAt(v.view,task.actor);task.span=0;
    for(const point of task.path.slice(task.at)){task.span+=dist(from,point);from=point;}
  }
  const limit=task.path ? 6+3*task.span/(task.actor.look?.pace||1.35) : 1.6;
  if(v.person===task.actor){
    if(task.phase==='walking to seat' && task.spent>.55 &&
       Math.hypot(v.person.x-v.seat.x,v.person.z-v.seat.z)<1.1 &&
       (task.spent>=limit || (task.stuck||0)>.38)){
      // A neighbouring stool can block the last grid point even when
      // there is room to turn into the chair from right here.
      const others=peopleInRoom(v.view,v.person);
      if(chairPath(v,v.person,others) || !v.seatTries && openChairApproach(v,others))return true;
    }
    // A detour around another party can take longer than the original
    // route. Let a moving guest finish it, with a bound on retries.
    if(task.path && task.spent>=limit && task.spent<limit+10 && task.actor.stride>.12 && (task.stuck||0)<.3)return false;
  }
  if(task.spent<limit)return false;
  task.missed=true;task.actor.clip='idle';task.actor.stride=0;
  return true;
}
// A guest who cannot get to where the visit needs them walks back out.
function bail(v) {
  clearCheck(v);
  returnSample(v);
  v.haircut=null;
  clearPortion(v);
  if(v.bailed){v.person.state='walk';v.person.shoppedUntil=(v.view.lastServiceTime||0)+90;v.detach();v.person.visit=null;return;}
  v.bailed=true;v.task=null;v.pickupSpot=null;
  if(v.mode==='gym' && v.display){v.view.claims.delete(v.display);v.display=null;}
  const {person}=v;
  if(person.sitting && v.seat){
    v.seat.leaving=true;v.seat.progress=0;person.sitting=false;person.seat=null;person.spot=null;
    v.view.occupied.delete(v.spot);v.spot=null;
  }
  person.tableGlass=null;
  person.carry=v.purchaseCarry??null;
  if(v.employee?.serviceOwner===v)done(v);
  if(v.request){v.request.requests=v.request.requests.filter(req=>req!==v);v.request=null;}
  leaveQueue(v);
  v.script=(function*(){
    const at=floorAt(v.view,person);
    if(at.b>0)yield walking(person,entrance,'leaving');
    const via=at.b>0 || v.view.entry?.stairs?[...v.viaDoor].reverse():[];
    yield walking(person,v.start,'back to sidewalk',[...via,v.start]);
  })();
}
// A worker finishes the pivot before a timed contact. A carried tool
// keeps its grip until both the worker and the workpiece are in place.
function lineUp(view,task,dt){
  const actor=task.actor;
  const facing=facePoint(view,actor,task.face,dt);
  if(actor.preparation?.task!==task && !task.training && !task.fitting && !task.exhibit && !task.parcel)return true;
  task.turning=!facing;
  if(!facing)roomPose(actor,'idle',dt);
  return facing;
}

function turnTo(watcher,actor,dt){
  const yaw=Math.atan2(actor.x-watcher.x,actor.z-watcher.z);
  const diff=yaw-(watcher.heading??yaw);
  watcher.heading=(watcher.heading??yaw)+Math.max(-5*dt,Math.min(5*dt,Math.atan2(Math.sin(diff),Math.cos(diff))));
}
function tick(v,dt,time) {
  if(dt<=0)return;
  stepServiceJobs(v.view,time);
  if(!v.bailed && (v.giveUp || offDuty(v.employee) || offDuty(v.request) || offDuty(v.view.clerk)))bail(v);
  if(v.employee?.reaction || v.employee?.cleaning || interruptedDelivery(v))return;
  const task=v.task??=v.script.next().value;
  if(!task){v.person.state='walk';v.person.shoppedUntil=time+90;v.detach();v.person.visit=null;return;}
  v.phase=task.phase;
  const actor=task.actor;
  if(actor!==v.person && offDuty(actor)){bail(v);return;}
  if(actor.reaction || task.follower?.reaction)return;
  const watching=actor===v.person?v.employee:v.person;
  if(watching && !offDuty(watching) && !watching.reaction && !watching.sitting && task.follower!==watching){
    roomPose(watching,'idle',dt);
    const dx=actor.x-watching.x,dz=actor.z-watching.z;
    if(dx*dx+dz*dz<6.25 && !watching.carry && !v.haircut)turnTo(watching,actor,dt);
  }
  if(task.point) {
    // Do not walk past a new opening in the line just to visit an old
    // waiting spot. A crowded waiting spot can be skipped entirely.
    if(task.queueIndex>0 && v.view.queue.indexOf(v)!==task.queueIndex){v.task=null;return;}
    v.wait=actor===v.person?0:.1;
    if(!reached(v,task,dt))return;
    if(task.missed && (actor===v.person && !task.queueIndex || v.pickupSpot && task.contact)){bail(v);return;}
  } else if(task.seating) {
    v.wait=.1;roomSeatStep(v.view,actor,task.seating,dt);
    if(task.seating.progress!==(task.seating.leaving?0:1))return;
  } else {
    if(task.towards)turnTo(actor,task.towards,dt);
    else if(task.face && !lineUp(v.view,task,dt))return;
    roomPose(actor,task.clip,dt);
    v.wait=Math.max(.01,task.time);
    if(task.recess?.heldAt!=null){holdBreak(v,time);return;}
    const finished=pauseComplete(task,dt);
    if(task.exhibit)handleSample(v,1-task.time/task.exhibit.duration);
    if(!finished)return;
  }
  if(task.handoff){
    // Keep one owner and one visible sample even on the exact frame of release.
    v.load=null;
    v.task=task.handoff;
    v.task.actor.carry=actor.carry;actor.carry=null;
    roomPose(actor,'idle',0);roomPose(v.task.actor,v.task.clip,0);
    v.phase=v.task.phase;
    return;
  }
  if(v.prepTask===task)clearWare(v,true);
  // Finish the transfer in this frame. With the old task gone and
  // carry still set the server would display the dish a second time.
  v.task=task.delivery||task.glass||task.sip||task.meal||task.receipt||task.payment||task.parcel?v.script.next().value:null;
  if(v.task)v.phase=v.task.phase;
}

function resetStem(view,job){
  if(job.mug?.stem && job.mug.lifted){
    job.mug.lifted=false;
    clearSurface(view,job);
  }
}

function clearingPoint(view,server,job){
  const {table,seat,setting,mug}=job;
  const aisle=shopAisle(view),from=floorAt(view,server);
  // The counter staff always work from the service side. At tables
  // the leftovers may be well off centre, especially on a round top.
  if(seat){
    const paths=table.bar?aisle:serviceAisle(view,server);
    let edge;
    if(table.shelf && mug){
      const back=Math.sign(seat.a-table.a);
      const mark={a:seat.a+back*.387,b:seat.b+(mug.b-seat.b)*.67,reach:true};
      if(paths.clear(mark,mark,.18) && paths.route(from,mark))edge=mark;
    }
    edge??=servingEdge(paths,view.plan,from,table,seat,mug||setting);
    if(edge){
      job.path=paths.route(from,edge);
      return edge;
    }
  }
  return aisle.nodes.filter(n=>dist(n,table)<1.45)
    .sort((a,b)=>dist(a,table)-dist(b,table)).find(n=>aisle.route(from,n));
}

function startCollection(view,job){
  const {server,mug,table,emptyCarry,setting}=job;
  if(!emptyCarry)return;
  server.carry=emptyCarry;
  const task=mug?setGlass(view,server,'lifting glass',mug):
    setDown(view,server,'lifting plate',table,setting);
  const target=task.glass||task.delivery;
  if(!target || Math.hypot(server.x-target.x,server.z-target.z)>.954){
    server.carry=null;
    return;
  }
  // Swap the static serving for the hand-held copy while they still
  // coincide. The normal delivery path then runs in reverse.
  target.duration=task.time=job.left;
  target.collect=true;
  job.task=task;job.lifted=true;
  if(mug?.stem)mug.lifted=true;
  clearSurface(view,job);
}

function approachSetting(view,server,job){
  const target=job.mug?glassTarget(view,job.mug):tableTarget(view,job.table,job.setting);
  const beside=job.batch?.index>0 && Math.hypot(target.x-server.x,target.z-server.z)<.836;
  const side=beside?null:clearingPoint(view,server,job);
  if(!side && !beside)return false;
  job.server=server;server.serviceOwner=job;server.returning=null;
  const wash=view.plan.kitchen?.gate?.drop;
  job.returnTo=wash && shopAisle(view).route(floorAt(view,server),wash)?wash:server.spot;
  if(side){
    job.approach=walking(server,side,'clearing table',job.path);
    job.approach.contact=target;
  }
  return true;
}

function unload(view,job){
  if(!job.batch){resetStem(view,job);return;}
  for(const entry of job.batch.entries){
    resetStem(view,entry.job);
    entry.job.batch=null;
  }
}

function collectNext(view,job){
  const batch=job.batch;
  if(!batch)return;
  batch.index++;
  const next=batch.entries[batch.index];
  if(!next)return;
  if(!approachSetting(view,job.server,next.job)){
    // Take what was reachable. Leave the other place settings in the
    // queue until the furniture or people blocking the route move.
    for(const rest of batch.entries.splice(batch.index))rest.job.batch=null;
    return;
  }
  job.finished=true;
}

export function stepServiceJobs(view,time) {
  const dt=Math.max(0,Math.min(.1,time-(view.lastServiceTime??time)));view.lastServiceTime=time;
  if(!dt || !view.cleanups)return;
  const gunfire=roomUnderFire(view,time);
  for(const actor of view.actors)if(actor.reaction?.fall)spillOnFall(view,actor);
  stepSpills(view,dt,view.closed || view.handoff || gunfire);
  if(!gunfire)stepKitchenChores(view,dt);
  if(view.closed || view.handoff || gunfire){
    for(const job of view.cleanups){
      if(!job.cleared)busTable(view,job);
      unload(view,job);
      if(job.server)release(job.server);
    }
    view.cleanups.length=0;return;
  }
  for(const actor of view.actors) {
    if(!actor.returning || actor.serviceOwner || actor.reaction || offDuty(actor))continue;
    if(actor.returning.waitFor){
      const v=actor.returning.waitFor;
      if(v.person.visit===v && v.person.sitting && !v.interrupted)continue;
      actor.returning=true;
    }
    if(actor.returning===true)actor.returning=walking(actor,actor.spot,'returning to station');
    const task=actor.returning;
    if(reached({view},task,dt)){
      actor.returning=task.aside && !task.missed ? {waitFor:task.aside} : null;
      actor.clip=null;
      facePoint(view,actor,task.aside?.spot||{a:actor.spot.a+actor.spot.da,b:actor.spot.b+actor.spot.db});
    }
  }
  for(let job of view.cleanups){
    if(job.finished || job.batch && !job.server)continue;
    if(!job.server){
      if(time<job.retryAt)continue;
      const top=tabletop(job.table);
      if(view.cleanups.some(j=>j.server && !j.finished && tabletop(j.table)===top))continue;
      // A few beats to let the other diner put down their glass.
      job.readyAt??=time+.86;
      if(time<job.readyAt && !view.cleanups.some(j=>j!==job && tabletop(j.table)===top && !j.cleared))continue;
      // Let a departing guest clear a narrow aisle before sending a
      // server down the same path with an empty tray.
      if(view.visitors?.size && (job.waited||0)<9){
        let passing=false;
        for(const guest of view.visitors){
          if(guest.visit?.phase==='leaving'||guest.visit?.phase==='standing up'){
            passing=true;break;
          }
        }
        if(passing){job.waited=(job.waited||0)+dt;continue;}
      }
      const server=view.actors.find(a=>view.plan.staff.includes(a.spot) && !a.dj && a.spot.role!=='cook' && !a.serviceOwner && !a.requests?.length && !a.gone && !a.escape && !a.reaction && !a.dead);
      if(!server)continue;
      const batch=clearingLoad(view.cleanups,job,time);
      if(batch)job=batch.entries[0].job;
      if(!approachSetting(view,server,job)){job.retryAt=time+.81;continue;}
      if(batch)for(const entry of batch.entries)entry.job.batch=batch;
    }
    // A change of target can put the same worker later in this loop.
    if(job.batch){
      if(job.batch.stepped===time)continue;
      job.batch.stepped=time;
    }
    if(job.server.escape || job.server.dead || job.server.gone || job.server.reaction){
      if(job.lifted && !job.cleared)busTable(view,job);
      unload(view,job);
      job.server.carry=job.server.serviceOwner=null;
      job.finished=job.cleared;
      job.server=job.approach=null;
      continue;
    }
    if(job.approach){
      if(!reached({view},job.approach,dt))continue;
      const target=job.approach.contact;
      job.approach=null;
      if(Math.hypot(target.x-job.server.x,target.z-job.server.z)>.954 && (job.tries||0)<2){
        // Give a queue crossing the aisle a chance to move. The same
        // spot remains set, and the worker can help a waiting guest.
        job.tries=(job.tries||0)+1;
        if(!job.batch?.index){
          unload(view,job);
          release(job.server);job.server=null;
        }else{
          const side=clearingPoint(view,job.server,job);
          if(side){
            job.approach=walking(job.server,side,'clearing table',job.path);
            job.approach.contact=target;
          }
        }
        job.retryAt=time+.81;job.path=null;
        continue;
      }
    }
    if(job.cleared){
      job.trip??=walking(job.server,job.returnTo,'returning dishes');
      if(reached({view},job.trip,dt)){
        unload(view,job);
        job.finished=true;
        release(job.server);
      }
      continue;
    }
    if(!job.started){
      const facing=facePoint(view,job.server,job.mug||job.setting||job.table,job.emptyCarry?dt:undefined);
      if(!facing)continue;
      if(job.batch)job.left=job.mug?1.13:1.008;
      startCollection(view,job);
      job.started=true;
    }
    roomPose(job.server,job.task?.clip||'pickUp',dt);
    job.left-=dt;
    if(job.task)job.task.time=job.left;
    if(job.left<=0){
      job.task=null;
      busTable(view,job);
      job.server.carry=job.emptyCarry||'dishes';
      collectNext(view,job);
    }
  }
  view.cleanups=view.cleanups.filter(job=>!job.finished);
}
export function startFacilityVisit(view,person,start,sale,playerSeat,interrupt,viaDoor) {
  const v={person,start,viaDoor,view,room:view.plan,mode:serviceMode(view.plan),playerSeat,sale,phase:'entering',wait:0,path:[start],at:0,number:view.visitNumber++};
  v.item=view.menu[Math.floor(view.random()*view.menu.length)];
  if(v.mode==='cafe' || v.mode==='bar')
    v.item=counterChoice(view.menu,v.room.finish,v.mode,v.number) || v.item;
  if(v.mode==='jeweler')v.item=view.menu.find(i=>i.model==='ringSample')||v.item;
  if(v.mode==='restaurant'){
    const meals=view.menu.filter(i=>i.effect==='meal');if(meals.length)v.item=meals[v.number%meals.length];
  }
  if(v.mode==='gym')v.item=view.menu[0];
  if(['apparel','shoes','barber','phones','music','gifts'].includes(v.mode)){
    const rows=view.menu.filter(item=>item.sku && (v.mode!=='apparel' || item.slot==='top'));
    if(rows.length)v.item=rows[v.number%rows.length];
  }
  v.script=itinerary(v);
  v.bail=()=>bail(v);
  v.detach=(keepSeat=false)=>{
    person.backToSeat=null;
    clearCheck(v);
    returnSample(v);
    v.haircut=null;
    v.utensil?.hold(false);v.utensil=null;
    v.recess=v.phoneBreak=null;
    if(person.carry==='fork'||person.carry==='cash'||v.task?.demo||person.tableGlass||v.pickupSpot ||
        v.pastry && !v.purchaseCarry)person.carry=null;
    person.tableGlass=null;
    if(v.slot){view.shopping?.shopperStock(v,false);view.claims.delete(v.slot);v.slot=null;}
    v.pickupSpot=null;
    clearPortion(v);leaveQueue(v);if(!keepSeat)view.occupied.delete(v.spot);
    if(v.request)v.request.requests=v.request.requests.filter(req=>req!==v);
    if(v.table){view.claims.delete(v.table);view.group?.userData.mealAt?.(v.table,false);}
    if(v.display){view.claims.delete(v.display);if(v.mode==='jeweler')view.group?.userData.sampleAt?.(v.display,true);}
    if(v.employee?.serviceOwner===v){if(v.employee.escape)v.employee.serviceOwner=null;else release(v.employee);}
    view.visitors.delete(person);view.visitor=view.visitors.values().next().value||null;
  };
  v.step=(p,dt,time,player)=>{
    if(p.backToSeat && stepBackToSeat(view,p,dt))return;
    if(p.escape || v.scared || view.closed || view.handoff) {
      if(!v.interrupted){v.interrupted=true;v.detach(p.sitting);view.visitors.add(p);view.visitor??=p;}
      interrupt(p,dt,time,player);return;
    }
    tick(v,dt,time);
  };
  person.carry=null;person.visit=v;person.state='shopping';view.visitors.add(person);view.visitor??=person;
}

// A player's ticket uses the same staff request queues, paths and workstations as sidewalk guests.
export function startCounterOrder(sim,view,{item,basket=false,sale}){
  const shopping=sim.shopping,room=view?.plan;
  if(!room || shopping.eating || sim.room?.place.id!==room.place.id || !view.clerk || offDuty(view.clerk) || view.closed || view.handoff || shopping.order || sim.player.armed)return false;
  if(!basket && view.serviceSuspendedUntil>sim.elapsed){
    sim._say('Staff are refusing new orders after the fight.');
    return false;
  }
  let slot=null,food=null;
  if(!basket){
    if(!item)return false;
    const id=foodId(room.place,item);food=id && pantryItem(id);
    if(!food)return false;
    if(item.product){
      const choices=room.grocerySlots.filter(s=>s.id===id && !shopping.missing(room.place.id,s.index));
      if(choices.length)slot=shelfChoice(view,view.clerk,choices,0);
      if(!slot){sim._say('That shelf is sold out.');return false;}
    }
  }else if(shopping.basket?.shop!==room.place.id || !shopping.basket.units.length)return false;
  const price=basket?shopping.total(room.place):item.price;
  const table=diningTable(sim,view);
  if(table && view.claims.has(table)){sim._say('This table is still being served.');return false;}
  const o={shop:room.place.id,room,view,person:sim.player,basket,slot,food,price,table,sale,
    label:basket?'your groceries':food.name,phase:'Waiting for staff',ready:false};
  if(table)view.claims.set(table,o);
  const carry=basket?(shopping.basket.units.length===1?shopping.basket.units[0].id:'takeout'):heldFood(food);
  const drink=Boolean(food && !slot && beverage(food));
  const landing=drink && room.finish?.cafe && counterLanding(view);
  function cashierSpot(worker){
    if(worker===view.clerk)return worker.spot;
    const aisle=shopAisle(view),cashier=floorAt(view,view.clerk);
    const spots=aisle.nodes.filter(n=>dist(n,room.register)<1.35 && dist(n,cashier)>.60);
    spots.sort((a,b)=>dist(a,room.register)-dist(b,room.register));
    return spots.find(n=>aisle.route(floorAt(view,worker),n))||worker.spot;
  }
  function clearCounter(){
    if(!o.counterCup)return;
    view.group?.userData.drinkAt?.(o.counterCup,'cup',false);
    o.counterCup=null;
  }
  function counterCup(server,spot){
    server.carry=null;
    view.group?.userData.drinkAt?.(spot,o.packed?'packed':'cup',true,food);
    o.counterCup=spot;
    o.load=null;
  }
  function* bringToCounter(server){
    if(landing){
      const {spot,worker}=landing;
      o.pickupSpot=spot;
      const walk={...walking(server,worker,'Bringing your order to the counter'),contact:glassTarget(view,spot)};
      yield walk;
      if(!walk.missed){
        yield pause(server,'Turning to the counter',.34,spot,'idle');
        yield setGlass(view,server,'Setting down your drink',spot);
        counterCup(server,spot);
        o.pickupSpot=null;
        return;
      }
      o.pickupSpot=null;
    }
    yield walking(server,cashierSpot(server),'Bringing your order to the counter');
    yield pause(server,'Handing over your order',.70,floorAt(view,sim.player),'reach');
  }
  function* collectFromCounter(server){
    const spot=o.counterCup;
    o.pickupSpot=spot;
    const collect=setGlass(view,server,'Collecting your drink',spot);
    collect.glass.collect=true;
    clearCounter();
    server.carry=carry;
    o.load={server,key:carry};
    yield collect;
    o.pickupSpot=null;
  }
  function ready(){
    o.ready=true;
    o.hint=pickupHint(o,o.table||withinOrderReach(sim,o));
    if(o.counterCup){
      // The place hint already occupies the lower middle of the view.
      // A second copy in the notification strip would hide the drink.
      o.phase=o.packed?'Your takeaway is ready':'Your drink is beside the register';
      return;
    }
    o.phase=o.packed?'Your takeaway is ready':o.table?'Your order is on the table':o.counterOnly?'Your order is up at the counter':'The clerk is holding your order';
  }
  function* prepare(replacement=false){
    if(replacement){
      o.load=null;
      const cook=!drink && room.staff.find(s=>s.role==='cook' || s.role==='deliCook');
      if(cook && o.employee?.spot!==cook){done(o);yield* ask(o,cook.role);}
    }
    let employee=replacement?o.employee:yield* ask(o);
    if(!employee)return;
    if(!basket && !slot && !replacement){
      const seat=table && tableEdge();
      yield walking(employee,seat||cashierSpot(employee),seat?'Coming to take your order':'At the counter');
      yield pause(employee,'Taking your order',.9,floorAt(view,sim.player),'talk');
      const cook=room.staff.find(s=>!drink && (s.role==='cook'||s.role==='deliCook'));
      if(cook && employee.spot!==cook){done(o);employee=yield* ask(o,cook.role);}
    }
    if(slot){
      yield walking(employee,approachShelf(room,slot,employee),'Fetching '+food.name);
      yield takeFacing(o,employee,slot,'Taking item from shelf',shopping);
    }else if(basket){
      yield walking(employee,employee.spot,'At checkout');
      yield pause(employee,'Scanning groceries',.65+.35*shopping.basket.units.length,room.register,'pickUp');
    }else{
      yield* workSteps(o,employee,item);
    }
    let server=employee;
    if(employee.spot.role==='deliCook' || employee.spot.role==='cook' && room.staff.some(s=>s.role==='server')){
      // Use the same pass, open pickup side and plate slots as table
      // tickets. The drinks counter can be nearer to the stack of plates
      // than the cook, with its working side inside the hot line.
      o.portion=plateUp(o,food,drink);
      if(o.portion){
        done(o);server=yield* ask(o);
        const edge=passApproach(view,o.portion,server);
        if(edge)yield walking(server,edge,'Collecting your order');
        clearPass();
      }
    }
    server.carry=o.packed?takeawayServing(food):carry;
    if(!basket && !slot)o.load={server,key:server.carry};
    if(!o.table && !room.grocerySlots){
      const seat=diningTable(sim,view);
      if(seat && !view.claims.has(seat)){o.table=seat;view.claims.set(seat,o);}
    }
    if(o.table){yield* tableDelivery(server);}
    else yield* bringToCounter(server);
    ready();
  }
  function tableEdge(){
    const at=roomLocal(room,sim.player.x,sim.player.z),nodes=shopAisle(view).nodes.filter(n=>dist(n,at)>.65 && dist(n,o.table)<1.45);
    nodes.sort((a,b)=>dist(a,o.table)-dist(b,o.table));return nodes[0]||at;
  }
  function* tableDelivery(server){
    if(o.counterCup)yield* collectFromCounter(server);
    const at=roomLocal(room,sim.player.x,sim.player.z);
    const setting=drink?null:diningPlace(room,view.floor||0,o.table,at,food);
    const edge=servingEdge(shopAisle(view),room,floorAt(view,server),o.table,at,setting);
    yield walking(server,edge||tableEdge(),'Bringing your order to the table');
    if(dist(floorAt(view,server),o.table)>2.3){
      // No way through to this table: the order waits at the counter instead.
      view.claims.delete(o.table);o.table=null;o.counterOnly=true;
      yield* bringToCounter(server);
      return;
    }
    if(drink)o.drinkSpot={...o.table,y:(o.table.y||0)+o.table.h,temporary:true};
    yield drink?setGlass(view,server,'Setting down your order',o.drinkSpot):setDown(view,server,'Setting down your order',o.table,setting);
    if(drink)view.group?.userData.drinkAt?.(o.drinkSpot,'mug',true,food);
    else view.group?.userData.mealAt?.(o.table,true,food,2,setting);
    o.load=null;
    done(o);
  }
  o.deliverToSeat=seat=>{
    o.table=seat;view.claims.set(seat,o);o.ready=false;o.task=null;o.hint=null;
    o.script=(function*(){yield* tableDelivery(o.employee);ready();})();
  };
  if(!basket && !slot && (!drink || takeawayServing(food)!==carry))o.pack=()=>{
    if(!o.ready || o.table || o.packed || !o.employee)return;
    o.ready=false;o.task=null;o.hint=null;
    o.script=(function*(){
      const packed=takeawayServing(food);
      if(o.counterCup){
        const spot=o.counterCup,id=packed.slice(11),duration=1.76;
        const task=pause(o.employee,'Putting on the lid',duration,spot,'idle');
        const lid={...lidProfile(id),id};
        o.employee.preparation={...glassTarget(view,spot),task,duration,action:'lid',lid};
        o.preparing=o.employee;o.prepTask=task;
        task.snapAt=duration*(1-lidContact);
        task.snap=()=>{o.packed=true;counterCup(o.employee,spot);};
        yield task;
        clearWare(o);
      }else{
        yield pause(o.employee,drink?'Putting on the lid':'Packing your order to go',1.4,room.register,'pickUp');
        o.employee.carry=packed;o.packed=true;
        if(o.load)o.load.key=packed;
      }
      ready();
    })();
  };
  function clearPass(){
    if(!o.portion)return;
    clearPlate(o,o.portion);
    o.portion=null;
  }
  o.release=()=>{
    clearPass();clearCounter();clearWare(o);
    if(o.table){view.claims.delete(o.table);if(o.drinkSpot)view.group?.userData.drinkAt?.(o.drinkSpot,'mug',false);
      else view.group?.userData.mealAt?.(o.table,false);}
    if(o.request)o.request.requests=o.request.requests.filter(req=>req!==o);
    if(o.employee?.serviceOwner===o)done(o);
  };
  o.resetDelivery=()=>{
    o.ready=false;o.hint=null;o.away=0;
    o.pickupSpot=o.drinkSpot=null;
    clearWare(o);
    o.script=prepare(true);
    shopping.revision++;
  };
  o.script=prepare();shopping.order=o;shopping.revision++;return true;
}

// One actionable cue for a ready order. While the player walks away
// from the handoff, keep its location visible without offering a remote payment.
function pickupHint(o,near){
  if(o.table)return 'G · '+o.label+' · Served at your table';
  if(!near)return o.counterCup?'Your drink is beside the register':o.label+' · Collect at the counter';
  return 'G · '+o.label+(o.packed?' · Collect takeaway':' · Ready for pickup');
}

export function stepCounterOrder(sim,view,dt){
  const o=sim.shopping.order;if(o?.view!==view || !dt)return;
  if(o.step){o.step(dt);return;}
  if(sim.room?.place.id!==o.shop || view.handoff || view.closed || sim.player.armed || sim.ending || offDuty(o.employee) || offDuty(o.request) || offDuty(o.task?.actor) ||
     (o.table && diningTable(sim,view)!==o.table)){
    sim.shopping.cancelOrder();return;
  }
  if(o.employee?.reaction || o.task?.actor?.reaction || o.employee?.cleaning || interruptedDelivery(o))return;
  if(o.ready){
    if(o.employee){
      const seat=!o.packed && !o.counterOnly && !o.room.grocerySlots && diningTable(sim,view);
      if(seat && !view.claims.has(seat)){o.deliverToSeat(seat);return;}
      facePoint(view,o.employee,floorAt(view,sim.player),dt);
      const nearby=withinOrderReach(sim,o);
      o.hint=pickupHint(o,nearby);
      if(!nearby){
        o.away=(o.away||0)+dt;
        if(o.away>45){sim.shopping.cancelOrder();sim._say('Your uncollected order was canceled.');}
      }else o.away=0;
    }
    return;
  }
  const task=o.task??=o.script.next().value;
  if(!task){if(!o.ready)sim.shopping.cancelOrder();return;}
  o.phase=task.phase;
  if(task.point){if(!reached(o,task,dt))return;}
  else{
    if(task.actor!==sim.player){
      if(task.face && !lineUp(view,task,dt))return;
      roomPose(task.actor,task.clip,dt);
    }
    if(!pauseComplete(task,dt))return;
  }
  o.task=task.delivery||task.glass?o.script.next().value:null;
}
