import {memberSet} from './training-stations.js';
import {leavePhoneOut,workCorner} from './cafe-desk.js';
import {glassPlace,guestGlass} from './tableware.js';
import {crossThreshold} from './venue-sidewalk.js';
import {tableForSeat} from './dining-place.js';
import {KEY_TOP,TOUCH} from './piano-layout.js';
import {performanceClock} from './recital.js';
import {browseStops,browseStep,shopDisplays} from './shop-browse.js';
import {pickupBook} from './book-motion.js';
import { crossesFixture, DOOR, roomLocal, roomPoint, roomUnderFire } from './room.js';
export {stepRoomInjury} from './room-injury.js';
import { pathsFromDoor, peopleInRoom, roomSeatStep, roomWalkStep, shopAisle, yieldShopDoor, shareDoorway } from './room-walk.js';
import { walkingCompany } from './walking-pairs.js';
import { temperament } from './street-threat.js';
import { descendClub } from './club-plan.js';
import { clearTravel, hasStandingRoom } from './pedestrian-motion.js';
import {pastryRoute} from './bakery-service.js';
import { startFacilityVisit, serviceMode, stepServiceJobs, stepBackToSeat, offDuty } from './facility-visits.js';
import { customerApproach } from './shop-entrance.js';
import { seatApproach, seatApproachEnd } from './seating.js';
import { menuFor } from './menu.js';
import { servingFor,portionKey } from './food-catalog.js';
import { castGait, dressStaff, guestLook } from './human-cast.js';
import { GUESTS } from './guest-cast.js';
import { walkingPace } from './body-motion.js';
import { recoveryPace,shortStride } from './pedestrian-balance.js';
import { dress, KIT, seeded } from './crowd.js';

function musicians(room,actors,floor,person,random){
  const performer=actors.find(actor=>actor.spot.role==='dj');
  const unit=room.things.find(t=>t.shape==='djDeck');
  if(!performer || !unit)return;
  const [x,z]=roomPoint(room,unit.a,unit.b),[u,v]=roomPoint(room,unit.a,unit.b+1);
  const bpm=room.finish.dance?118+2*(room.finish.seed%6):92;
  performer.heading=Math.atan2(x-performer.x,z-performer.z);
  performer.dj={x,z,y:floor+unit.y,tx:room.tx,tz:room.tz,dx:u-x,dz:v-z,
    hand:Math.sign(room.tx*room.nz-room.tz*room.nx),bpm,start:random()*6};
  const dancer=(a,b,da,db,style)=>{
    const actor=person({a,b,da,db},false);
    actor.dancing={deck:performer.dj,lead:random()>.5?1:-1,style,bpm,energy:.684+.312*random(),
      delay:(Math.floor(random()*8)+random()*.205)*60/bpm};
    return actor;
  };
  // Keep both the centre aisle and the path out of the kitchen clear.
  const width=room.width;
  const limit=room.depth-(room.finish.galley?3.27:2.39);
  const gap=(a,b)=>room.things.every(t=>!t.solid || Math.abs(t.a-a)>t.w/2+.586 || Math.abs(t.b-b)>t.d/2+.551);
  const floorDancers=[];
  if(room.style==='club' && !room.finish.guests && room.finish.dance && room.width>=6.3){
    const rows=Math.max(1,Math.floor((room.depth-4.15)/1.43));
    for(let row=0;row<rows;row++){
      const center=room.depth-3.03-row*1.43;
      for(const side of [-1,1]){
        const a=side*(.901+random()*Math.min(.595,width*.5-2.93));
        const b=center+random()*.31-.16;
        if(!gap(a,b) || row>2 && random()<.24)continue;
        const heading=row%3===1?-.41:.38;
        floorDancers.push(dancer(a,b,-side*(.52+random()*.55),heading+random()*.56,Math.floor(random()*3)));
      }
    }
  }else if(room.finish.dance && room.width>=5.79 && room.depth>=6.85)for(let i=0;i<(width>7.39?5:4);i++){
    const s=i%2?-1:1,a=s*(Math.min(1.253,width/2-2.418)+random()*.124);
    const b=limit-Math.floor(i/2)*1.731-random()*.278;
    if(Math.abs(a)<.764 || b<2.208 || !gap(a,b))continue;
    floorDancers.push(dancer(a,b,-s*(.639+.314*random()),i>=2?.67:-.386+random()*.334,(room.finish.seed+i)%3));
  }
  if(!room.finish.guests)return;
  // The room the guests play (guest-cast.js). One of them is at the decks. The others take the places nearest the
  // decks, facing the room, and where the floor had fewer dancers than that they stand in a row in front of the booth.
  const become=(actor,guest)=>{actor.look=guestLook(guest.id);actor.guest=guest.id;};
  const onFloor=GUESTS.filter(guest=>guest.role!=='decks');
  become(performer,GUESTS.find(guest=>guest.role==='decks'));
  floorDancers.sort((p,q)=>q.spot.b-p.spot.b);
  onFloor.forEach((guest,i)=>{
    const a=unit.a+(i-(onFloor.length-1)/2)*1.02,b=unit.b-1.42-.18*(i%2);
    become(floorDancers[i] || dancer(a,b,0,-1,(room.finish.seed+i)%3),guest);
  });
}

export function populateShop(view, tones) {
  const room = view.plan;
  const upper=room.venue?.level;
  const random = seeded((Math.round(room.x * 7919 + room.z * 104729) ^ (upper?0x2ad15ea7:0)) >>> 0 || 1);
  view.visitors = new Set();
  view.queue = [];
  view.claims = new Map();
  view.cleanups = [];
  view.visitNumber = 0;
  const mode = serviceMode(room);
  const foodService = room.kind === 'eat' || room.kind === 'bar';
  view.menu=menuFor(room.place,room);
  view.displays=mode?[]:shopDisplays(room);
  let servings=foodService?view.menu.map(item=>servingFor(item,true)).filter(Boolean):[];
  const bakery=room.finish?.bakery;
  if(mode==='bar'||bakery)servings=servings.filter(key=>key==='mug'||key.startsWith('drink-'));
  if(room.finish?.cafe){
    const house=servingFor(room.finish.signature,true);
    const others=servings.filter(key=>key!==house && (key==='mug' || key.startsWith('drink-')));
    // People at a table can sip the shop's drinks without balancing
    // plates of food on a closed hand.
    servings=[others[0]||house,house,...others.slice(1)].filter(Boolean);
  }
  const person = (spot, sitting) => {
    const [x, z] = roomPoint(room, spot.a, spot.b);
    const [fx,fz] = roomPoint(room,spot.a+spot.da,spot.b+spot.db);
    const staff = (room.staff.includes(spot) && spot.role!=='dj') || spot.fixture?.manicure==='artist';
    const look = dress(spot.equipment ? 'athletic' : staff ? 'staff' : spot.recital || room.finish?.night?'evening':'casual',
      random, tones?.(x, z),room.finish?.night ? .84 : .3);
    look.kit &= KIT.longHair | KIT.shortSleeves | KIT.woman | (spot.equipment ? KIT.shorts : 0);
    if(staff)dressStaff(look,room,spot.role);
    const carry=sitting && servings.length?servings[view.actors.length%servings.length]:null;
    // This cast and their looks are seeded by the room. Preserve the same
    // person's memories when a streamed room is built again.
    const shopIdentity='shop/'+Math.round(room.x*100)+'/'+Math.round(room.z*100)+(upper?'/up/':'/')+view.actors.length;
    // The floor behind the counter can be well above or below the
    // pavement under the same footprint. Keep it through a fall.
    view.actors.push({ x, z, y: view.floor, floor:view.floor, carry, shopIdentity, lift: spot.lift || 0, sitting, spot, seat: sitting ? spot : null, look,
      heading: Math.atan2(fx-x,fz-z) });
    return view.actors.at(-1);
  };
  for (const spot of room.staff) person(spot, false);
  if(room.finish?.console)musicians(room,view.actors,view.floor,person,random);
  for(const actor of view.actors){
    const flowers=actor.spot.bouquet;
    if(flowers){
      const [x,z]=roomPoint(room,flowers.a,flowers.b);
      actor.florist={x,z,y:view.floor+flowers.y,phase:random()*7,period:7.1+random()*1.87,
        kind:flowers.kind==='nursery'||flowers.kind==='line'?'tulips':'roses'};
    }
    const board=actor.spot.board;
    if(board){
      const [x,z]=roomPoint(room,board.a,board.b);
      actor.pressing={x,z,y:view.floor+board.h,phase:random()*9};
    }
    const work=actor.spot.wheel;
    if(!work)continue;
    const [x,z]=roomPoint(room,work.a,work.b);
    actor.wheel={x,z,y:view.floor+work.h,radius:work.radius,phase:random()*9};
  }
  const cook=view.actors.find(actor=>actor.spot.role==='deliCook');
  if(cook)cook.machine=room.things.find(t=>t.shape==='grill');
  const machine = room.style === 'coffee' && room.things.find(t => ['espresso','blenders','teaSealer','teaWhisk'].includes(t.shape));
  if (machine) {
    const barista = view.actors.find(actor => Math.hypot(actor.spot.a-machine.a, actor.spot.b-machine.b) < 1.2);
    if (barista) {
      barista.machine = machine;
      barista.carry = null; // The drink is on the machine's drip tray.
    }
  }
  if (room.register) view.clerk=view.actors[room.register.clerk];
  view.hasDiningSeat=room.seats.some(s=>tableForSeat(room,s));
  if(room.finish?.studio){
    const stations=room.things.filter(t=>t.shape==='maniTable');
    for(const table of stations){
      const pair=room.seats.filter(s=>s.station===table);
      if(pair.length!==2 || view.occupied.size+2>=room.seats.length)continue;
      if(view.occupied.size>=4 || (view.occupied.size && random()<.48))continue;
      const [x,z]=roomPoint(room,table.a,table.b);
      const clock=random()*40,contact={};
      for(const seat of pair){
        view.occupied.add(seat);
        const actor=person(seat,true);
        actor.manicure={x,z,y:view.floor+table.h,clock,contact,artist:seat.fixture.manicure==='artist'};
      }
    }
  }
  if(room.finish?.recital){
    const seat=room.seats.find(s=>s.recital),t=room.things.find(t=>t.shape==='grandPiano');
    if(seat && t){
      const clock=view.group?.userData?.recital || {playhead:performanceClock()};
      const actor=person(seat,true);
      const a=t.a+t.face[0]*TOUCH;
      const [x,z]=roomPoint(room,a,t.b);
      actor.piano={x,z,y:view.floor+KEY_TOP,dx:-room.nx,dz:-room.nz,playhead:clock.playhead};
      clock.performer=actor;
      view.occupied.add(seat);
    }
  }
  const study=room.seats.filter(s=>s.reading);
  if(study.length){
    const first=Math.floor(random()*study.length);
    let n=0;
    for(let i=0;i<study.length && n<Math.min(3,study.length-(room.place.kind==='library'?1:0));i++){
      const seat=study[(i+first)%study.length];
      if((i && random()<.56) || view.occupied.size>=room.seats.length-1)continue;
      const actor=person(seat,true),table=seat.reading;
      const [x,z]=roomPoint(room,seat.a+seat.da*.566,seat.b+seat.db*.566);
      actor.reading={x,z,y:view.floor+table.h+.005,edition:(first+n)%4,clock:random()*17,period:7.8+random()*6.27};
      view.occupied.add(seat);n++;
    }
  }
  // At a long bar, leave space for a player and an arriving customer.
  // Do not count an empty booth at the back as a free place at the rail.
  let stools=mode==='bar'?room.seats.filter(s=>s.counterPlace?.bar).length:0;
  const spare=stools>=3?2:1;
  const pairChance=new Map();
  for (const seat of room.seats) {
    if(seat.recital || seat.reading || seat.station || seat.fixture?.spa)continue;
    // Leave at least one place for the player.
    if(seat.pair && !pairChance.has(seat.pair))pairChance.set(seat.pair,random()<.79);
    const chance=seat.pair?(pairChance.get(seat.pair)?1:0):room.style==='club'?.65:.42;
    if (!['restaurant','barber','shoes'].includes(mode) && random() < chance && view.occupied.size < room.seats.length - 1) {
      if(mode==='bar' && seat.counterPlace?.bar){
        if(stools<=spare)continue;
        stools--;
      }
      view.occupied.add(seat);
      const actor=person(seat,true);
      if((mode==='bar'||mode==='cafe'||bakery) && actor.carry){
        const table=tableForSeat(room,seat);
        // The high stools face the dipping cabinet, with no clear cup rest.
        if(bakery && !table?.cafeSet){actor.carry=null;continue;}
        actor.diningTable=table;
        if(table)actor.tableGlass=guestGlass(view,glassPlace(view,table,seat,{reservePlate:false,clearAfter:false}));
      }
    }
  }
  if (room.style === 'gym') {
    let slots=2;
    for(const shape of ['treadmill','spinBike','reformer','exerciseMat','weightBench']){
      const row=room.things.filter(t=>t.shape===shape);
      const count=Math.min(slots,row.length-1,Math.ceil(row.length/4));
      for(let i=0;i<count;i++){
        const machine=row.splice(Math.floor(random()*row.length),1)[0];
        const set=memberSet(view,machine,random),{spot}=set;
        const [fa,fb]=machine.face||[0,-1];
        const reverse=shape==='weightBench' || shape==='reformer';
        const actor=person({a:spot.a,b:spot.b,da:reverse?fa:-fa,db:reverse?fb:-fb,
          lift:spot.up,equipment:machine,treadmill:shape==='treadmill',cadence:.86+random()*.23,offset:random()*3},false);
        actor.training=set;
        slots--;
      }
      if(!slots)break;
    }
  }
  if(mode==='cafe' && !bakery)workCorner(view);
  if(mode==='cafe' || bakery)leavePhoneOut(view);
  view.nextVisit = random() * 5;
  view.random = random;
}

export function counterPath(room, stations=room.staff) {
  let goal, best = Infinity;
  for (const node of pathsFromDoor(room,.5,.25)) {
    for (const staff of stations) {
      const da = node.a - staff.a, db = node.b - staff.b;
      if (da * staff.da + db * staff.db < .6 || Math.hypot(da, db) > 2.5) continue;
      const score = Math.hypot(da - staff.da * 1.45, db - staff.db * 1.45);
      if (score < best) { best = score; goal = { node, staff }; }
    }
  }
  if (!goal) return null;
  const path = [];
  for (let p = goal.node; p; p = p.prev) path.push({ a: p.a, b: p.b });
  return { path: path.reverse(), staff: goal.staff };
}

const BODY_RADIUS = .16;
const SIDEWALK_EXIT = -1.25;

function abandonChair(view,actor){
  if(!actor.backToSeat)return;
  if(!actor.sitting)view.occupied.delete(actor.backToSeat.spot);
  actor.backToSeat=null;
}

// The witness keeps this even when a fall, a blocked aisle or the doorway
// changes who is moving them. The heading leads along the shop front.
export function fleeShop(view, actor, delay) {
  if (actor.escape || actor.gone || actor.dead || actor.state === 'down') return;
  const room = view.plan, sign = (view.random?.() ?? .5) < .5 ? -1 : 1;
  abandonChair(view,actor);
  actor.robbery = { x:room.x, z:room.z, heading:Math.atan2(sign*room.tx, sign*room.tz) };
  delay ??= .12 + (view.random?.() ?? .5) * .78;
  if(actor.manicure)actor.manicure.contact.stopped=true;
  actor.escape = { delay, retry:0, path:null, pace:Math.max(3,Math.min(4.4,3.6*(actor.look?.pace||1.38)/1.38)), speed:0 };
  if (actor.visit) actor.carry = null;
  if (actor.sitting && actor.seat?.path) actor.seat.leaving = true;
  actor.from=actor.clip || (actor.sitting?null:'idle');
  actor.fromTime=actor.time||0;
  actor.clip = actor.sitting ? null : 'cower';
  actor.time = 0; actor.stride = 0;
  actor.fade=actor.from?1:0;
  if (!delay) planEscape(view, actor);
}

/** Release a hit actor's seat and keep their injury on the room's floor. */
export function roomOccupantHit(view, actor) {
  abandonChair(view,actor);
  if(actor.manicure)actor.manicure.contact.stopped=true;
  if (actor.sitting) view.occupied.delete(actor.visit?.spot ?? actor.spot);
  actor.sitting = false;
  actor.seat = null;
  actor.carry = null;
  actor.lift = 0;
  if (!actor.visit && actor.dead) {
    actor.escape = actor.returning = null;
    actor.keying=null;
  }
}

function planEscape(view, actor, blocker) {
  const room = view.plan, at = roomLocal(room, actor.x, actor.z), escape = actor.escape;
  const stairs=view.entry?.stairs;
  const exit=stairs ? roomLocal(room,...stairs.point(stairs.toe+.38,0)) : {a:0,b:SIDEWALK_EXIT};
  const turnPoint=stairs?.turn ? roomLocal(room,...stairs.point(0,0)) : null;
  if (at.b <= 0) {
    escape.path = stairs ? [exit] : [{a:at.a, b:Math.min(SIDEWALK_EXIT, at.b)}];
    if(turnPoint && stairs.local(actor.x,actor.z).s<stairs.landing)escape.path.push(turnPoint);
    actor.clip = 'jog'; actor.stride = 1;
    return;
  }
  const solids = room.things.filter(t => t.solid);
  if (blocker) solids.push(blocker);
  // A set can still be playing downstairs. Plan around a stationary
  // dancer as well as the tables so a route leads into the real aisle.
  escape.floorCrowd=null;
  if(room.finish?.dance){
    const group=view.actors.filter(a=>a!==actor && a.dancing && !a.escape && !a.gone && !a.reaction && !a.dead);
    if(group.length){
      escape.floorCrowd=group.map(a=>({...roomLocal(room,a.x,a.z),solid:true,w:.99,d:.99}));
      solids.push(...escape.floorCrowd);
    }
  }
  const custom=blocker || escape.floorCrowd;
  // Prefer a landing in the aisle connected to the door. A finer grid also
  // finds narrow staff passages that lie between the quarter-metre samples.
  const nodes = custom ? pathsFromDoor(room,.25,BODY_RADIUS,solids) :
    (view.exits ??= pathsFromDoor(room,.25,BODY_RADIUS,solids));
  const others=peopleInRoom(view,actor);
  const canLand = node => {
    const [x,z]=roomPoint(room,node.a,node.b), dx=x-actor.x,dz=z-actor.z,d=Math.hypot(dx,dz);
    return (!d || clearTravel(actor,dx/d,dz/d,d,others)>=d) && !solids.some(t => crossesFixture(at,node,t,BODY_RADIUS) &&
      (!crossesFixture(at,at,t,BODY_RADIUS) || crossesFixture(node,node,t,BODY_RADIUS)));
  };
  function landing(nodes) {
    let nearest, best = Infinity;
    for (const node of nodes) {
      const d = Math.hypot(node.a-at.a,node.b-at.b);
      if(d>=1.5)continue;
      // Guests stand on the aisle side of their chair. The closest free tile
      // can be a pocket behind a table that two diners cannot both leave.
      let score=d;
      if(actor.sitting)for(let step=node;step.prev;step=step.prev)
        score+=.2*Math.hypot(step.a-step.prev.a,step.b-step.prev.b);
      if(score<best && canLand(node)){nearest=node;best=score;}
    }
    return nearest;
  }
  let nearest = landing(nodes);
  if (!nearest && nodes.length) {
    const fine = custom ? pathsFromDoor(room,.125,BODY_RADIUS,solids) :
      (view.fineExits ??= pathsFromDoor(room,.125,BODY_RADIUS,solids));
    nearest = landing(fine);
  }
  if (nearest) {
    const route = [];
    for (let node = nearest; node; node = node.prev) route.push(node);
    escape.path = room.venue?.level?route.reverse():[exit,...(turnPoint?[turnPoint]:[]),{a:0,b:0},...route.reverse()];
  } else {
    escape.retry = .8;
    view.exits = view.fineExits = null;
    if (!actor.sitting && !(actor.spot?.equipment && actor.lift)) return;
    // A blocked doorway need not keep someone on their chair or machine.
    const floor = [];
    for (let da=-1.5; da<=1.5; da+=.25) for (let db=-1.5; db<=1.5; db+=.25) {
      const a=at.a+da, b=at.b+db;
      if (Math.abs(a)<=room.width/2-BODY_RADIUS && b>=BODY_RADIUS && b<=room.depth-BODY_RADIUS) floor.push({a,b});
    }
    nearest = landing(floor);
    if (!nearest) return;
  }
  const [fromX,fromZ] = roomPoint(room,nearest.a,nearest.b);
  if (actor.sitting) {
    actor.seat = {...actor.spot,x:actor.x,z:actor.z,y:view.floor,fromX,fromZ,fromY:view.floor,
      path:{length:0,points:[]},fromAngle:actor.heading,turn:0,duration:.68,progress:1,weight:1,leaving:true};
  } else if (actor.spot?.equipment && actor.lift > 0) {
    escape.dismount = {x:actor.x,z:actor.z,toX:fromX,toZ:fromZ,lift:actor.lift,age:0,duration:.55};
    actor.heading = Math.atan2(fromX-actor.x,fromZ-actor.z);
    actor.clip = 'walk'; actor.stride = .6;
  } else {
    actor.clip = 'jog'; actor.stride = 1;
  }
}

// Keep a moving person at the front of the line. The threshold only has
// room for one pair of shoulders. Stop short of their approach and let a
// blocked person relinquish their place if they cannot make progress.
function thresholdBudget(view,actor,dt,budget){
  const {plan:r}=view,at=roomLocal(r,actor.x,actor.z);
  const upper=r.venue?.level;
  const offset=pt=>upper?Math.hypot(pt.a-r.stairs.portal,r.depth-pt.b):Math.hypot(pt.a+(r.skew||0)*pt.b,pt.b);
  const gap=offset(at);
  if(gap>1.54 || at.b<0)return budget;
  const lead=view.exiting;
  if(lead && lead!==actor && !lead.gone && lead.escape?.path?.length &&
      offset(roomLocal(r,lead.x,lead.z))<1.64 && roomLocal(r,lead.x,lead.z).b>-.23 && (lead.escape.stalled||0)<.38){
    const side=Math.abs(upper?at.a-r.stairs.portal:at.a+(r.skew||0)*at.b);
    return Math.min(budget,Math.max(0,gap-.92-Math.min(.5,side*.45)));
  }
  if(lead!==actor)actor.escape.stalled=0;
  view.exiting=actor;
  return budget;
}

// Return true only after physically reaching the outside end of the route.
function advanceEscape(view, actor, dt, player) {
  const escape = actor.escape, room = view.plan;
  if (!actor.visit) actor.time += dt;
  const waiting = Math.min(dt, escape.delay);
  escape.delay -= waiting; dt -= waiting;
  if (!dt) return false;
  // Nobody runs at the gun to get out. While whoever holds it is standing in the doorway, the people further in
  // stay down where they are, and go as soon as the way out is clear.
  if (player?.armed && player.mode === 'walk' && Math.abs(player.y-view.floor) < 1.6 && !actor.seat?.leaving && !escape.dismount) {
    const gun = roomLocal(room,player.x,player.z), at = roomLocal(room,actor.x,actor.z);
    // Nor does everybody make a dash past it. With whoever holds it further into the room but still between them and
    // the door, the timid get down where they are and stay down, while the rest go round and out.
    const past = (room.venue?.level?gun.b>at.b+.5:gun.b>.2 && gun.b<at.b-.5) && temperament(actor).nerve<.34;
    const exitGap=room.venue?.level?Math.hypot(gun.a-room.stairs.portal,gun.b-room.depth):Math.hypot(gun.a,gun.b);
    if ((exitGap < 2.1 || past) && at.b > .2 && Math.hypot(at.a,at.b) > 1.4 && Math.hypot(at.a-gun.a,at.b-gun.b) > 1.1) {
      if (!actor.sitting) actor.clip = 'cower';
      actor.stride = 0; escape.speed = 0; escape.path = null; escape.retry = .25; escape.pinned = true;
      return false;
    }
  }
  escape.pinned = false;
  const body = player?.mode === 'walk' && Math.abs(player.y-view.floor) < 1.6 ?
    {...roomLocal(room,player.x,player.z),w:.42,d:.42} : null;
  if (!escape.path && !actor.seat?.leaving && !escape.dismount) {
    escape.retry -= dt;
    if (escape.retry > 0) return false;
    planEscape(view,actor,escape.blocked && body);
  }
  if (actor.seat?.leaving) {
    const riseTime = actor.seat.progress*actor.seat.duration;
    if(!roomSeatStep(view,actor,actor.seat,dt))return false;
    if (actor.seat.progress>0) return false;
    dt = Math.max(0,dt-riseTime);
    view.occupied.delete(actor.spot);
    if (actor.visit) { actor.visit.spot = null; actor.spot = null; }
    actor.seat = null; actor.sitting = false; actor.lift = 0; actor.clip = 'jog'; actor.stride = 1;
  }
  const off = escape.dismount;
  if (off) {
    const step = Math.min(dt,off.duration-off.age);
    const t = (off.age+step)/off.duration;
    const dx=off.x+(off.toX-off.x)*t-actor.x, dz=off.z+(off.toZ-off.z)*t-actor.z,d=Math.hypot(dx,dz);
    if(d && clearTravel(actor,dx/d,dz/d,d,peopleInRoom(view,actor))<d)return false;
    off.age += step; dt -= step;
    actor.x = off.x+(off.toX-off.x)*t; actor.z = off.z+(off.toZ-off.z)*t;
    actor.lift = off.lift*(1-t); actor.y = view.floor+actor.lift;
    if (t < 1) return false;
    escape.dismount = null; actor.clip = 'jog'; actor.stride = 1;
  }
  if (actor.venueDuel?.phase==='inside' && !actor.sitting) {
    actor.venueDuel.advance(dt);
    return false;
  }
  if (!escape.path) {
    if (!actor.sitting) actor.clip = escape.composed?'idle':'cower';
    actor.stride = 0;
    return false;
  }
  const pace=actor.limp?recoveryPace(actor):escape.pace;
  escape.speed=Math.min(pace,escape.speed+10*dt);
  if(room.venue?.level){
    const at=roomLocal(room,actor.x,actor.z);
    if(at.b>=room.depth-1.18 && Math.abs(at.a-room.stairs.portal)<.41)return true;
  }
  const budget=thresholdBudget(view,actor,dt,escape.speed*dt);
  let left = budget;
  while (left > 0 && escape.path.length) {
    // After sidestepping another witness, aim at the farthest visible point.
    // Requiring everyone to touch the same aisle mark can deadlock a queue.
    const at = roomLocal(room,actor.x,actor.z);
    for (let i = 0; i < escape.path.length - 1; i++) {
      const target = escape.path[i];
      if(view.entry?.stairs && target.b<0)continue;
      if (at.b > 0 && target.b <= 0) {
        // Finish lining up before cutting across the threshold, even when
        // a person in front has just stepped to one side.
        if(Math.abs(at.a+(room.skew||0)*at.b)>.2 && target.b<0)continue;
        const crossing = at.a + (target.a - at.a) * at.b / (at.b - target.b);
        if (Math.abs(crossing) > DOOR / 2 - BODY_RADIUS) continue;
      }
      if (body && crossesFixture(at,target,body,BODY_RADIUS)) continue;
      if(escape.floorCrowd?.some(t=>crossesFixture(at,target,t,BODY_RADIUS)))continue;
      if (room.things.some(t => t.solid && crossesFixture(at,target,t,BODY_RADIUS))) continue;
      escape.path.length = i + 1;
      break;
    }
    const node = escape.path.at(-1);
    const skew=room.skew||0;
    const approach={a:-skew*.42,b:.42};
    const align=at.b>0 && node.b<=0 && Math.abs(at.a+skew*at.b)>.2 &&
      !room.things.some(t=>t.solid && crossesFixture(at,approach,t,BODY_RADIUS));
    const aim=align?approach:node;
    const [x,z] = roomPoint(room,aim.a,aim.b);
    const dx = x-actor.x, dz = z-actor.z, d = Math.hypot(dx,dz), step = Math.min(d,left);
    if (d > .0001) {
      const next = roomLocal(room,actor.x+dx/d*step,actor.z+dz/d*step);
      const obstructs = t => crossesFixture(at,next,t,BODY_RADIUS) && !crossesFixture(at,at,t,BODY_RADIUS);
      if ((body && obstructs(body)) || room.things.some(t => t.solid && obstructs(t))) {
        escape.path = null; escape.retry = .3; escape.blocked = true; view.exits = view.fineExits = null;
        actor.clip = 'cower'; actor.stride = 0;
        return false;
      }
      const walked = roomWalkStep(view,actor,x,z,step,undefined,null,body,dt);
      const actual = roomLocal(room,actor.x,actor.z);
      view.door?.push(at.a+skew*at.b,at.b,actual.a+skew*actual.b,actual.b,.25,dt);
      if (!view.entry?.stairs && actual.b <= SIDEWALK_EXIT) return true;
      left -= walked;
      if (Math.hypot(actor.x-x,actor.z-z)>.0001) break;
    }
    if(!align)escape.path.pop();
  }
  if(!dt)return false;
  const speed=(budget-left)/dt;
  escape.stalled=speed<.065?(escape.stalled||0)+dt:0;
  escape.speed=Math.min(escape.speed,speed);
  if (!actor.visit) {
    // Keep a planted foot through a brief pause in the line.
    const stride=actor.limp || escape.composed?'walk':'jog';
    actor.clip = speed>.15 || actor.clip===stride && escape.stalled<.18 ? stride : escape.composed?'idle':'cower';
    actor.stride = Math.min(1,speed/pace);
    if (actor.clip === 'jog') actor.time += dt*(speed/3.5-1);
    if (actor.clip === 'walk'){
      const length=walkingPace(castGait(actor.look?.member))*shortStride(actor.limp)*(actor.look?.height||1.76)/1.76;
      actor.time+=dt*(speed/length-1);
    }
  }
  return !escape.path.length;
}

export function stepEscape(view, actor, dt, outside, player) {
  if (actor.gone)return false;
  const clip=actor.clip,time=actor.time;
  const route=actor.escape;
  if(view.lobby && route.descending){
    descendClub(view,actor,dt,player);
    return false;
  }
  if(route.downstairs)view=view.lobby;
  const arrived=advanceEscape(view,actor,dt,player);
  if(actor.clip!==clip && !actor.sitting){
    if(!actor.from || (clip && actor.fade<.5)){
      actor.from=clip || 'idle';actor.fromTime=time||0;
    }
    actor.fade=1;
  }
  actor.fade=Math.max(0,(actor.fade||0)-dt*4.6);
  if (!arrived) return false;
  if(view.plan.venue?.level){
    // The upper door is internal. Keep the same witness until they
    // have descended both runs and crossed the street door below.
    route.descending=1;
    return false;
  }
  if(route.downstairs)view.visitors?.delete(actor);
  actor.gone = true;
  if(view.exiting===actor)view.exiting=null;
  outside?.(actor);
  return true;
}

export function inviteCustomer(view, people, time, sale, playerSeat = () => null) {
  stepServiceJobs(view,time);
  const mode=serviceMode(view.plan);
  // Some takeaway windows have their entire service mark in the
  // doorway. There is no separate standing place for a second guest.
  const windowOnly=mode==='restaurant' && !view.hasDiningSeat && view.route?.path.at(-1)?.b<.9;
  const capacity=mode && !windowOnly ? Math.max(2,Math.min(4,Math.floor(view.plan.width*view.plan.depth/19))) : 1;
  if (view.closed || view.handoff || roomUnderFire(view,time) || offDuty(view.clerk) || (!view.menu.length && !view.displays?.length) || time < view.nextVisit ||
      (mode ? view.visitors.size>=capacity : view.visitor?.visit) ||
      view.actors.some(actor=>actor.escape && !actor.gone)) return;
  view.nextVisit = time + 2;
  const room = view.plan;
  // The stool and bar share one aisle in a narrow coffee window.
  // Give a departing guest time to finish the last sip and walk out
  // before inviting someone else to stand beside the till.
  if(room.finish?.cafe && room.width<4.68){
    for(const p of view.visitors){
      const v=p.visit;
      if(p.seat?.leaving || v?.phase==='leaving' || p.sitting && v?.task?.sip && !v.task.fromHand)return;
    }
  }
  for (const person of people) {
    const trip=person.driverCar?.errand;
    if (trip && (trip.phase!=='waiting' || trip.shop.id!==view.plan.place.id)) continue;
    if (person.state !== 'walk' || person.streetRole || person.calling || person.busWait || (!person.run && !trip) || person.age < .5 || time < (person.shoppedUntil || 0)) continue;
    const start = roomLocal(room, person.x, person.z);
    const street=view.entry?.stairs && view.groundAt ? view.groundAt(person.x,person.z) : view.floor;
    if (Number.isFinite(person.y) && Math.abs(person.y - street) > 1.6) continue;
    if (start.b >= -.6 || start.b < -8 || Math.abs(start.a) > room.width / 2) continue;
    // This invitation is for one customer. Wait until companions
    // part ways instead of steering each of them into a different shop.
    if (walkingCompany(person)) continue;
    // The visitor list can still include someone walking back to the
    // sidewalk. Wait for space before adding another body at that point.
    if(view.visitors.size && !hasStandingRoom(person,[...view.visitors]))continue;
    if (view.route === undefined && view.menu.length) view.route = room.finish?.bakery ? pastryRoute(view) :
      counterPath(room,mode==='barber' && view.clerk ? [view.clerk.spot] : room.staff);
    if(room.finish?.bakery){
      if(!view.route)return;
      let waiting=0;
      for(const guest of view.visitors)if(!guest.sitting && !guest.visit?.purchaseCarry)waiting++;
      if(waiting>=view.route.queue.length)return;
    }
    if (!view.route && !mode && (!view.displays?.length || trip)) return;
    if (!view.route && mode) {
      const goal=shopAisle(view).nearest(room.staff[0]);
      if (!goal) return;
      view.route={staff:room.staff[0],path:[goal]};
    }
    const viaDoor=customerApproach(view,person,start,mode);
    if(!viaDoor)continue;
    if (mode) {
      startFacilityVisit(view,person,start,sale,playerSeat,interruptService,viaDoor);
      view.nextVisit=time+2.2+view.random()*1.8;
      return;
    }
    const path = [start, ...viaDoor];
    const gate=path.length;
    const only=!view.menu.length || !view.route || !trip && view.displays?.length>0 && view.visitNumber>0 && view.random()<.255;
    const browse=browseStops(view,{a:0,b:.5},only);
    if(only && !browse)return;
    if(browse)browse.gate=gate;
    if(only)path.push({a:0,b:.5});else path.push(...view.route.path);
    const item = only?null:view.menu[Math.floor(view.random() * view.menu.length)];
    const visit = { path: [...path, ...path.slice(0,-1).reverse()], at: 1, counter: path.length - 1,
      wait: 0, browse, item, room, view, sale, playerSeat, step: stepCustomer };
    view.visitNumber++;
    if(item?.model==='book'){
      const {a,b}=path.at(-1),[x,z]=roomPoint(room,a,b);
      visit.pickup=pickupBook(room,view.floor,{x,z});
    }
    person.visit = visit; person.state = 'shopping'; view.visitor = person;
    view.nextVisit = time + 15 + view.random() * 15;
    return;
  }
}

function interruptService(person,dt,time,player) {
  const visit=person.visit, view=visit.view;
  if(!person.escape) fleeShop(view,person);
  visit.wait=0;
  if(advanceEscape(view,person,dt,player)){
    visit.detach();person.visit=null;person.escape=null;person.state='flee';person.run=null;
    crossThreshold(person,person);
  }
}

// Join the counter and a free seat through their common aisle. Save the
// reverse route before sitting so the very same shopper walks out afterwards.
function reserveTable(person) {
  const visit = person.visit, {room,view} = visit;
  if (!person.carry || !['eat','bar'].includes(room.kind)) return;
  const nodes = view.diningAisles ??= pathsFromDoor(room,.5,.25);
  const occupied = visit.playerSeat?.();
  for (const spot of room.seats) {
    const [x,z] = roomPoint(room,spot.a,spot.b);
    if (spot===view.companionPlace || view.occupied.has(spot) || occupied && Math.hypot(x-occupied.x,z-occupied.z)<.2) continue;
    const [fx,fz] = roomPoint(room,spot.a+spot.da,spot.b+spot.db);
    const seat = {...spot,x,z,y:view.floor,heading:Math.atan2(fx-x,fz-z)};
    const others = room.things.filter(t=>t.solid && (spot.fixture ? t!==spot.fixture : !(t.a===spot.a && t.b===spot.b)));
    const clear = (from,to) => {
      const a=roomLocal(room,from.x,from.z), b=roomLocal(room,to.x,to.z);
      return Math.abs(b.a)<room.width/2-.1 && b.b>.1 && b.b<room.depth-.1 && !others.some(t=>crossesFixture(a,b,t,.10));
    };
    const near = nodes.filter(n=>Math.hypot(n.a-spot.a,n.b-spot.b)<1.15)
      .sort((a,b)=>Math.hypot(a.a-spot.a,a.b-spot.b)-Math.hypot(b.a-spot.a,b.b-spot.b));
    for (const node of near) {
      const [fromX,fromZ]=roomPoint(room,node.a,node.b);
      const path=seatApproach({x:fromX,z:fromZ},seat,clear);
      if (!path) continue;
      const aisle=[];
      for (let n=node;n;n=n.prev) aisle.push(n);
      aisle.reverse();
      const counter=view.route.path;
      let shared=0;
      while (shared+1<Math.min(counter.length,aisle.length) &&
        counter[shared+1].a===aisle[shared+1].a && counter[shared+1].b===aisle[shared+1].b) shared++;
      const there=[...counter.slice(shared,-1).reverse(),...aisle.slice(shared+1)];
      if (!there.length) there.push(node);
      const back=[...there.slice(0,-1).reverse(),counter.at(-1)];
      visit.path.splice(visit.at,0,...there,...back);
      visit.chairAt=visit.at+there.length-1;
      // The approach takes the first 40% of the easing curve. Bound its
      // peak speed even if they turn back halfway through taking the seat.
      const length = path.length+seatApproachEnd(path,seat,fromX,fromZ);
      const duration = Math.max(.8+length*.42, 3.75*length/person.look.pace);
      visit.table={...seat,fromX,fromZ,fromY:view.floor,path,progress:0,weight:0,duration};
      visit.spot=spot;
      view.occupied.add(spot);
      return;
    }
  }
}

export function stepCustomer(person, dt, time, player) {
  const visit = person.visit, { room, view } = visit;
  if(person.backToSeat && stepBackToSeat(view,person,dt))return;
  if (view.handoff || view.closed || visit.table && visit.scared) fleeShop(view,person);
  if (person.escape && visit.spot && !person.sitting) {
    view.occupied.delete(visit.spot);
    visit.spot = null;
  }
  if (person.robbery) {
    visit.wait = 0;
    if (advanceEscape(view,person,dt,player)) {
      person.visit = null; view.visitor = null; person.escape = null;
      person.state = 'flee'; person.run = null;
    }
    return;
  }
  // A fright on an ordinary shopping trip sends them back the way they came.
  if (!visit.interrupted && visit.scared) {
    visit.interrupted=true;
    if (!visit.browse?.active && (visit.at<=visit.counter || visit.wait>0)) visit.at=visit.path.length-Math.min(visit.at,visit.counter+1);
    visit.wait=0;
  }
  if (person.sitting) {
    const seat=person.seat;
    if (seat.progress===1 && !seat.leaving) {
      visit.mealDuration??=visit.mealTime;
      visit.mealTime-=dt;
      const serving=visit.item.product||servingFor(visit.item,true);
      if(serving)person.carry=portionKey(serving,visit.mealTime<.7?0:visit.mealTime<visit.mealDuration*.5?1:2);
      seat.leaving=visit.mealTime<=0;
    }
    roomSeatStep(view,person,seat,dt);
    if (seat.leaving && seat.progress===0) {
      view.occupied.delete(visit.spot);
      person.sitting=false;person.seat=null;person.spot=null;visit.spot=null;
    }
    return;
  }
  if (visit.wait > 0) {
    visit.wait -= dt;
    if (visit.wait <= 0) {
      visit.sale(room.place, visit.item.price);
      person.carry=visit.item.model==='book'?visit.item.sku:visit.item.product||servingFor(visit.item);
      reserveTable(person);
    }
    return;
  }
  if(visit.browse?.active){browseStep(person,visit,dt);return;}
  const point = visit.path[visit.at], [x,z] = roomPoint(room, point.a, point.b);
  if(!visit.interrupted && (visit.at<visit.counter || visit.browse?.only) && yieldShopDoor(view,person,dt))return;
  if(!visit.interrupted && visit.at>visit.counter && shareDoorway(view,person,visit,dt))return;
  const dx = x - person.x, dz = z - person.z, distance = Math.hypot(dx,dz);
  const step = Math.min(distance, dt * (visit.interrupted ? 3.6 : person.look.pace));
  const at = roomLocal(room, person.x, person.z);
  if (distance > .001) {
    roomWalkStep(view,person,x,z,step,undefined,null,null,dt);
  }
  const next = roomLocal(room, person.x, person.z);
  const skew = room.skew || 0;
  view.door.push(at.a + skew * at.b, at.b, next.a + skew * next.b, next.b, .29, dt);
  const lastMark = visit.at===visit.path.length-1 || visit.at===visit.chairAt;
  if (Math.hypot(x-person.x,z-person.z)>(lastMark ? .001 : .035)) return;
  if(!visit.interrupted && visit.browse && visit.at===visit.browse.gate){
    visit.browse.active=true;
    return;
  }
  if (!visit.interrupted && visit.item && visit.at === visit.counter) {
    visit.wait = 3 + view.random() * 2;
    const staff = view.route.staff, [sx,sz] = roomPoint(room, staff.a, staff.b);
    person.heading = Math.atan2(sx-person.x, sz-person.z);
  }
  if (!visit.interrupted && visit.at===visit.chairAt) {
    const seat=visit.table;
    seat.fromAngle=person.heading;
    seat.turn=Math.atan2(Math.sin(seat.heading-person.heading),Math.cos(seat.heading-person.heading));
    person.sitting=true;person.seat=seat;person.spot=visit.spot;
    visit.mealTime=5+view.random()*6;
  }
  if (++visit.at === visit.path.length) {
    person.state = visit.interrupted ? 'flee' : 'walk'; person.visit = null; person.shoppedUntil = time + 90;
    if (visit.interrupted) person.mad=4;
    view.visitor = null;
  }
}
