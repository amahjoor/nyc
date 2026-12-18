import {allowsMelee,stepInRoom} from './room-combat.js';
import { nearestPassengerSeat } from './car-seats.js';
import { entryPath } from './door-clearance.js';
import { DOOR_TIME,localPoint,stepDoor } from './car-door.js';
import { busTop,tryBusClimb,sameBus,beginHighClimb,stepHighClimb } from './bus-roof.js';
import { meleeMoves, nextStrike } from './melee-moves.js';
import { importedSupport,exteriorSupport } from './vehicle-assets.js';
import { vehicleTop } from './vehicle-generator.js';
import { roofSurface } from './roof-walk.js';
import { GRAVITY } from './character-physics.js';
import { doorPanel, hasVehiclePane, vehiclePaneBroken } from './vehicle-damage.js';
// What the player can do on foot besides walk, run, jump and punch: kick, get
// over a car, climb onto something, and the few seconds it takes to open a
// car door, break a window or haul the driver out. Each is a move that owns
// the player until it is done; the simulation steps it, and the animator
// (body-motion.js) shows the movement of the same name for the same time.

/** How long each move takes, in seconds: the same as the movement drawn for it. */
export const MOVE = { kick: .72, vault: .8, climb: 1.3, ...DOOR_TIME };
const RADIUS = .38;
const drawnShells=new WeakMap();
export function setCarShell(car,shell){
  if(shell)drawnShells.set(car,shell);else drawnShells.delete(car);
}
// A car as something to stand on: how far its body reaches from its middle, and how high it stands:
// the roof over the cabin, and the bonnet and the boot at the ends. Tall ones are by the shape of body.
const CAR = { along: 1.95, across: .88, cabin: 1.02, roof: 1.42, deck: .92 };
const TALL = { suv: { roof: 1.72, deck: 1.08 }, minivan: { roof: 1.74, deck: 1.05 }, pickup: { roof: 1.76, deck: 1.1 }, van: { roof: 2.1, deck: 1.2, cabin: 1.5 } };
const bodyOf = car => TALL[car.type === 'taxi' || car.type === 'police' ? 'sedan' : car.shape || car.type] || CAR;
/** Whether a car is too tall to swing the legs over: it is climbed, however fast it is come at. */
export const tooTallToVault = car => (car.identity?.asset?.design?.H ?? importedSupport(car.identity?.asset)?.height ?? bodyOf(car).roof)>1.6;
/** The pistol: rounds in it, seconds between shots, seconds to change the magazine, and how far a shot carries. */
export const GUN = { rounds: 12, gap: .3, reload: 1.7, range: 70 };

/** How high a car stands under a point over it (the roof amidships, the bonnet and the boot at the ends), or null beside it. */
export function carTop(car, x, z, margin = 0) {
  if(car.bus)return busTop(car,x,z,margin);
  const dx = x - car.x, dz = z - car.z, sin = Math.sin(car.angle), cos = Math.cos(car.angle);
  const along = dx * sin + dz * cos, across = dx * cos - dz * sin;
  const design=car.identity?.asset?.design;
  const ground=(car.y||0)+across*Math.tan(car.roll||0)-along*Math.tan(car.pitch||0);
  const shell=exteriorSupport(drawnShells.get(car)) || (!design && importedSupport(car.identity?.asset));
  if(design || shell){
    const top=shell && !design?.openTop ? shell.top(across,along,margin) : vehicleTop(design,along,across,margin);
    return top===null ? null : ground+top+.025;
  }
  if (Math.abs(along) > CAR.along + margin || Math.abs(across) > CAR.across + margin) return null;
  const body = bodyOf(car);
  const cabin = body.cabin || CAR.cabin;
  if (along <= -cabin) return ground + body.deck;
  // Before a model is available, connect the hood and roof with a sloping windshield.
  const rise = Math.max(0, Math.min(1, (cabin + .4 - along) / .4));
  return ground + body.deck + rise * (body.roof - body.deck);
}

/** The car under somebody's feet at this height, and how high it stands there: { car, top } or null. */
export function carUnder(sim, x, z, y) {
  let best = null;
  for (const car of sim.cars) {
    if (Math.abs(car.x - x) > 4 || Math.abs(car.z - z) > 4) continue;
    let top = carTop(car, x, z, .12);
    if (sim.player?.standing?.id === car.id && sim.player.grounded && (top === null || top < y - .25)) {
      // A ray can pass through the seam between two panels and hit the floorpan.
      // Bridge only a shoe-sized gap with bodywork supporting both ends.
      const dx = .13*Math.sin(car.angle), dz = .13*Math.cos(car.angle);
      for (const [sx,sz] of [[dx,dz],[dz,-dx]]) {
        const a = carTop(car,x+sx,z+sz), b = carTop(car,x-sx,z-sz);
        if (a !== null && b !== null && Math.abs(a-b)<.2 && Math.abs((a+b)/2-y)<.25) {
          top = (a+b)/2;
          break;
        }
      }
    }
    if (top !== null && y > top - .75 && y < top + 3 && (!best || top > best.top)) best = { car, top };
  }
  return best;
}

// A passenger has a vehicleId but no controlled vehicle. Don't grant a
// shot during a seat transfer, a forced exit or a submerged escape.
export function gunAvailable(sim){
  const p=sim.player;
  if(p.reaction || sim.seat || sim.ending || p.move)return false;
  if(p.mode==='walk')return true;
  if((p.mode!=='drive' && p.mode!=='passenger') || p.seatTransfer || p.cabinWater || sim.busPassenger ||
      sim.police?.arrest>.2 || sim.police?.roadside?.stage==='exit')return false;
  const car=sim.cars?.find(c=>c.id===p.vehicleId);
  return Boolean(car && !car.destroyed && !car.flood?.entered);
}

export function stepGun(player,dt){
  if(player.fireWait>0)player.fireWait=Math.max(0,player.fireWait-dt);
  if(player.reloading>0){
    player.reloading=Math.max(0,player.reloading-dt);
    if(!player.reloading)player.rounds=GUN.rounds;
  }
}

/** Take the pistol out, or put it away. */
export function toggleGun(sim) {
  const player = sim.player;
  if (!gunAvailable(sim)) return false;
  player.armed = !player.armed;
  if (player.armed) {
    player.rounds ??= GUN.rounds;
    if (player.rounds===0) reloadGun(sim);
  } else player.reloading=0;
  player.guard = 0;
  return true;
}

export function reloadGun(sim) {
  const p=sim.player;
  if (!p.armed || !gunAvailable(sim) || p.reloading>0 || !(p.rounds<GUN.rounds)) return false;
  p.reloading=GUN.reload;
  return true;
}

/** Pull the trigger. Returns whether a shot went off; whoever asked works out what it hit, from the 'shot' event. */
export function fireGun(sim, sight) {
  const player = sim.player;
  if (!player.armed || !gunAvailable(sim) || (player.fireWait || 0) > 0 || (player.reloading || 0) > 0) return false;
  const seated=player.mode!=='walk';
  if(seated && (player.duckAmount>.25 || !sight?.shoulder || !sight.muzzle || sight.blocked))return false;
  if (player.rounds===0) { reloadGun(sim); return false; }
  player.rounds = (player.rounds ?? GUN.rounds) - 1;
  player.fireWait = GUN.gap; player.firedAt = sim.elapsed;
  if (player.rounds <= 0) player.reloading = GUN.reload;
  const anchor=seated ? sight.shoulder : {x:player.x,y:(player.y||0)+1.4,z:player.z};
  (sim.moveEvents ||= []).push({kind:'shot',x:anchor.x,y:anchor.y,z:anchor.z,angle:player.angle,sight,
    vehicle:seated?player.vehicleId:null});
  return true;
}

/** A kick. Returns whether it comes out; whoever asked resolves who it lands on, about a third of the way through. */
export function startKick(sim, low = false) {
  const player = sim.player;
  if (player.mode !== 'walk' || player.reaction || !allowsMelee(sim.room) || sim.doorway?.take || sim.seat || player.move || player.grounded === false || (player.swing || 0) > .08) return false;
  const under=player.standing && carUnder(sim,player.x,player.z,player.y);
  const roof=under && under.car.id===player.standing.id && Math.abs(player.y-under.top)<.3;
  const clip=nextStrike(player,roof?'roof':low?'low':'kick');
  player.move = { kind: roof?'stomp':low?'lowKick':'kick', clip, t:0, T:meleeMoves[clip].seconds };
  if (roof) player.move.vehicleId=under.car.id;
  player.guard = 4;
  return true;
}

// Street fixtures have collision shapes but no walkable top surface.
// Find both edges of a low obstruction and require a full landing spot
// beyond it. Test the intervening space too, including the wall behind it.
const hurdles=new Set(['hydrant','basket','bag','chair','sandwichboard','bench',
  'rail','cafe-table','patio-planter','plaza furniture','skate-wall','street-scan','stand']);

// A fence can be many metres long. Project the hand onto its actual span,
// respecting slopes, the ends of a rail and furniture that has slid.
function gripOn(body,at,dx,dz){
  const pose=body.pose,half=body.half||0,tx=body.tx||0,tz=body.tz||0;
  const x=body.x+(pose?.dx||0),z=body.z+(pose?.dz||0);
  const along=(at.x-x)*tx+(at.z-z)*tz;
  const across=(at.x-x)*tz-(at.z-z)*tx,rate=dx*tz-dz*tx;
  const reach=half>0 && Math.abs(rate)>.05?Math.max(0,Math.min(1,-across/rate)):0;
  const u=Math.max(-half,Math.min(half,along+reach*(dx*tx+dz*tz)));
  const tilt=pose?.tilt||0;
  return {x:x+u*tx,z:z+u*tz,y:body.y+(pose?.lift||0)+body.height*Math.cos(tilt)+
    body.radius*Math.abs(Math.sin(tilt))+(body.slope||0)*u};
}
function vaultFixture(sim,from,dx,dz,point,surface){
  const props=sim.streetObjects;
  if(!props?.grid?.size)return false;
  const p=sim.player;
  let enter,exit,grip,top=from.y;
  for(let i=1;i<=32;i++){
    const d=i*.1,at=point(d);
    const body=props.contact(at.x,at.z,RADIUS,from.y,p,sim.elapsed)?.body;
    if(!body){
      if(!grip && d>1.05)return false;
      if(grip && d-exit>.34)break;
      continue;
    }
    if(!hurdles.has(body.kind) || body.pose && (!body.pose.settled || body.pose.tilt>.23))return false;
    const hold=gripOn(body,at,dx,dz);
    const along=(hold.x-from.x)*dx+(hold.z-from.z)*dz;
    if(hold.y>from.y+1.24 || along<0)return false;
    if(!grip){enter=Math.max(0,d-.12);grip=hold;}
    top=Math.max(top,hold.y);exit=d+.12;
  }
  if(!grip || exit>2.75 || Math.hypot(grip.x-from.x,grip.z-from.z)>1.62)return false;
  const distance=exit+.48, to=point(distance), landing=surface(to,from.y);
  to.y=landing?.elevation??from.y;
  if(Math.abs(to.y-from.y)>.38)return false;
  for(let i=1;i<=20;i++){
    const d=i*distance/20,{x,z}=point(d);
    const baseHeight=d<enter?from.y:d>exit?to.y:top+.02;
    if(sim.isBlocked(x,z,.4,{baseHeight}) || sim._nearCar(x,z,.4,null,from.y))return false;
  }
  return beginVault(sim,from,{to,top,grip,enter:enter/distance,exit:exit/distance},landing?.transportId);
}

function beginVault(sim,from,{to,top,grip,enter,exit},transportId){
  const p=sim.player;
  const apex=Math.max(from.y+.78,top+.24,to.y+.55);
  const launch=Math.sqrt(2*GRAVITY*(apex-from.y));
  const rise=launch/GRAVITY,span=Math.sqrt(2*(apex-top)/GRAVITY);
  const T=rise+Math.sqrt(2*(apex-to.y)/GRAVITY);
  if((sim.nearbyPeople?.(to,1)??sim.bystanders)?.some(a=>!a.gone && !a.dead &&
    Math.abs((a.y??to.y)-to.y)<1.65 && Math.hypot(a.x-to.x,a.z-to.z)<.78))return false;
  p.move={kind:'vault',t:0,T,from,to,grip,launch,transportId,
    rise:rise-span,descent:rise+span,enter,exit};
  p.grounded=false;p.vy=launch;
  return true;
}

// Climb a low surveyed roof or step between roof sections. Check the
// whole approach below the grip so a second wall cannot be crossed.
export function roofGrip(sim,airborne=false){
  const p=sim.player,dx=Math.sin(p.angle),dz=Math.cos(p.angle);
  if(!sim.footprints?.count || !Number.isFinite(p.y))return;
  const reach=p.y+Math.min(2.86,(p.height||1.76)*1.06+(airborne ? .12 : .88));
  const point=d=>({x:p.x+dx*d,z:p.z+dz*d});
  const roof=d=>{
    const {x,z}=point(d);
    const y=roofSurface(sim.footprints,x,z,reach)?.elevation;
    return y>p.y+.38 && y<=reach?{x,y,z}:null;
  };
  const range=airborne ? .72 : 1.23;
  for(let distance=.06;distance<=range;distance+=.085){
    const grip=roof(distance);
    if(!grip)continue;
    if(Math.abs(p.standing?.speed||0)>2.5)return;
    for(let along=.08;along<distance-.24;along+=.16){
      const q=point(along);
      if(sim.isBlocked(q.x,q.z,.09,{baseHeight:p.y+.19,onRoof:true}) ||
          sim._nearCar(q.x,q.z,.12,p.standing?.id,p.y))return;
    }
    for(const depth of [.58,.45]){
      const to=roof(distance+depth);
      if(!to || Math.abs(to.y-grip.y)>.22 || sim.isBlocked(to.x,to.z,.4,{baseHeight:to.y,onRoof:true}) ||
        sim.isBlocked(grip.x,grip.z,.19,{baseHeight:grip.y,onRoof:true}))continue;
      return {grip,to,cost:distance,angle:p.angle};
    }
    return;
  }
}

export function catchRoof(sim){
  const hold=roofGrip(sim,true);
  return hold && beginHighClimb(sim.player,hold);
}

// Deliberately walking into the rungs needs no interaction key. Keep
// Space for reaching early or catching a ladder from off to the side.
export function walkOntoLadder(sim,input){
  const p=sim.player;
  if(!sim.streetObjects.platforms.near(p.x,p.z) || p.armed || p.swing>0 || p.slide>0 ||
      p.stealth || Number.isFinite(input.aimYaw) || Math.hypot(input.moveX,input.moveZ)<.42)return false;
  const hold=platformGrip(sim,input);
  return !!hold && beginHighClimb(p,hold);
}

export function platformGrip(sim,approach){
  const player=sim.player,platforms=sim.streetObjects?.platforms;
  if(!platforms || Math.abs(player.standing?.speed||0)>2.5 || player.mode!=='walk' || !player.grounded ||
      sim.room || sim.subway || sim.busPassenger || player.reaction || player.move || player.water || sim.seat || sim.ending)return;
  const y=player.y||0,head=player.height||1.76;
  return platforms.handhold(player,Math.min(3.06,head*1.12+1.06),(grip,to,onRoof=false)=>{
    if(onRoof && Math.abs((roofSurface(sim.footprints,to.x,to.z,to.y)?.elevation??-Infinity)-to.y)>.16)return false;
    if(sim.isBlocked(to.x,to.z,.37,{baseHeight:to.y,height:head,onRoof}) ||
       sim.isBlocked(grip.x,grip.z,.22,{baseHeight:grip.y,height:1.24,onRoof}))return false;
    for(const t of [.25,.52,.79]){
      const x=player.x+(grip.x-player.x)*t,z=player.z+(grip.z-player.z)*t;
      if(sim.isBlocked(x,z,.18,{baseHeight:y+.28,height:Math.max(head,grip.y-y)}))return false;
    }
    return !(sim.nearbyPeople?.(to,1)??sim.bystanders)?.some(a=>!a.gone &&
      Math.abs((a.y??to.y)-to.y)<1.65 && Math.hypot(a.x-to.x,a.z-to.z)<.78);
  },approach);
}

/**
 * Space, pressed facing something: a car is vaulted, and a ledge up to a little
 * over head height is climbed. Returns whether a move began (if not, it is a jump).
 */
export function tryVault(sim,input) {
  const player = sim.player;
  if (player.mode !== 'walk' || player.reaction || sim.room || player.move || player.grounded === false) return false;
  const dx = Math.sin(player.angle), dz = Math.cos(player.angle), y = Number.isFinite(player.y) ? player.y : 0;
  const inside=sim.sites?.at(player.x,player.z,y);
  if(inside?.site.vault){
    // The key and the turn often land on the same tick. Cross the rail
    // in the requested direction, even if the body is still turning.
    const d=input && Math.hypot(input.moveX,input.moveZ);
    const arc=inside.site.vault(inside.a,inside.b,y,d>.3?input.moveX/d:dx,d>.3?input.moveZ/d:dz);
    if(!arc)return false;
    const {to}=arc;
    if(sim.isBlocked(to.x,to.z,.4,{baseHeight:to.y,height:player.height||1.76}))return false;
    if(!beginVault(sim,{x:player.x,z:player.z,y},arc))return false;
    player.angle=Math.atan2(to.x-player.x,to.z-player.z);
    return true;
  }
  if(tryBusClimb(sim))return true;
  const hold=platformGrip(sim)??roofGrip(sim);
  if(hold)return beginHighClimb(player,hold);
  const car = sim._nearCar(player.x + dx * .85, player.z + dz * .85, RADIUS, null, y);
  const vehicle=car?.car || sim.cars.find(other=>Math.hypot(other.x-player.x,other.z-player.z)<5 &&
    Math.abs((other.y||0)-y)<1 && carTop(other,player.x+dx,player.z+dz,.15)!==null);
  if (vehicle && (Math.abs(vehicle.speed||0)>2.5 || y>(vehicle.y||0)+.5)) return false;
  const from={x:player.x,y,z:player.z};
  const point=d=>({x:from.x+dx*d,z:from.z+dz*d});
  const surface=(at,reference)=>sim._sampleSurface?.(at.x,at.z,{referenceHeight:reference,mode:'walk',transportId:player.transportId});
  if(!vehicle && vaultFixture(sim,from,dx,dz,point,surface))return true;
  const top=at=>vehicle ? carTop(vehicle,at.x,at.z) : surface(at,y+2.5)?.elevation;
  const reachHeight=y+Math.min(2.45,(player.height??1.78)*1.29);
  // Find the first elevated surface in reach. Keep its actual edge as the handhold.
  let grip;
  for(let d=.08;d<=1.3;d+=.08){
    const at=point(d), height=top(at);
    if(height!=null && height>y+.5 && height<reachHeight){grip={...at,y:height};break;}
  }
  if(!grip) return false;
  const speed=Math.hypot(player.velocityX||0,player.velocityZ||0);
  const support=vehicle ? {id:vehicle.id,x:vehicle.x,z:vehicle.z,angle:vehicle.angle,y:vehicle.y||0} : null;
  if(vehicle && !tooTallToVault(vehicle) && speed>=5.5){
    for(let reach=1.5;reach<=4.4;reach+=.2){
      const to=point(reach);
      if(top(to)!=null || sim._nearCar(to.x,to.z,RADIUS,null,y) || sim.isBlocked(to.x,to.z,RADIUS)) continue;
      to.y=surface(to,y)?.elevation ?? y;
      let highest=grip.y, exit=0;
      for(let d=0;d<=reach;d+=.06){
        const roof=top(point(d));
        if(roof!==null){highest=Math.max(highest,roof);exit=d;}
      }
      const apex=Math.max(to.y+.2,highest+.28);
      const launch=Math.sqrt(2*GRAVITY*(apex-y));
      const T=(launch+Math.sqrt(2*GRAVITY*(apex-to.y)))/GRAVITY;
      // Cross the bodywork during the part of the arc above its highest surface.
      const span=Math.sqrt(2*(apex-highest)/GRAVITY);
      player.move={kind:'vault',t:0,T,from,to,grip,launch,support,
        rise:launch/GRAVITY-span,descent:launch/GRAVITY+span,
        enter:Math.max(0,(Math.hypot(grip.x-from.x,grip.z-from.z)-.24)/reach),
        exit:Math.min(1,(exit+.22)/reach)};
      player.grounded=false; player.vy=launch;
      return true;
    }
    return false;
  }
  for(const depth of [.48,.28,.12]){
    const to={x:grip.x+dx*depth,z:grip.z+dz*depth};
    to.y=top(to);
    if(to.y==null || to.y<=y+.5 || to.y>reachHeight || sim.isBlocked(to.x,to.z,RADIUS,{baseHeight:to.y})) continue;
    player.move={kind:'climb',t:0,T:MOVE.climb*(.8+.15*(to.y-y)),from,to,grip,support,
      transportId:vehicle ? player.transportId : surface(to,to.y)?.transportId};
    player.velocityX=player.velocityZ=player.vy=0;
    return true;
  }
  return false;
}

/**
 * Getting into a car takes a moment, and how depends on whose it is: a hand to
 * the door of one the player has driven, an elbow through the window of one
 * left locked at the kerb, and for one with somebody at the wheel, the driver
 * hauled out. Returns whether the move began; the car is entered when it ends.
 */
export function beginEntry(sim, car, passengerSeat=null,booking=null) {
  const player = sim.player;
  if (player.move) return true;
  player.armed = false;
  const driven = Boolean(passengerSeat) || car._driven || car.id === sim._lastVehicleId || car.id === 'player-taxi';
  const occupied = !driven && (car.hired || Boolean(car._edge) && !car.parked && !car._kerb || Boolean(car.slumped)) && car.type !== 'police';
  // Use the driver’s door to remove an occupant. For an empty car either side works.
  const across=(player.x-car.x)*Math.cos(car.angle)-(player.z-car.z)*Math.sin(car.angle);
  const preferred=passengerSeat?.side??(!occupied && across<0?-1:1);
  let path=entryPath(sim,car,player,preferred,passengerSeat?.side,!occupied && !passengerSeat && !car.onlineDriver,passengerSeat?.along);
  if(!path && booking){
    // Walk round to the other side or try the next free door when a
    // post, another vehicle or the kerb blocks the nearest opening.
    const taken=[...(sim.onlineSeats?.(car)||[])];
    while(passengerSeat && !path){
      taken.push([passengerSeat.side,passengerSeat.along]);
      const seat=nearestPassengerSeat(car,player,taken,passengerSeat.along<0);
      if(!seat)break;
      passengerSeat=seat;
      path=entryPath(sim,car,player,seat.side,seat.side,false,seat.along);
    }
  }
  if(!path){
    sim._say?.(passengerSeat?'Move closer to the passenger door.':occupied?'Move closer to the driver’s door.':'No room to open the door here.');
    return false;
  }
  const {access,door,approach}=path,left=access.side;
  const panel = doorPanel(left,access.rear), open = Boolean(car.missingDoors & panel) || !hasVehiclePane(car,panel) || vehiclePaneBroken(car,panel);
  const kind = occupied ? 'carjack' : !driven && !open && lockedAt(car) ? 'breakIn' : 'door';
  access.passenger=Boolean(passengerSeat);
  access.startOpen=car.doorSide===left && !!car.doorRear===access.rear?car.doorOpen||0:0;
  access.start=approach?{x:access.standX,z:access.standZ}:localPoint(car,player);
  access.angle=player.angle-car.angle;
  car.doorSide=left;car.doorRear=access.rear;car.doorOpen=access.startOpen;
  player.move={kind,t:0,T:MOVE[kind]+access.cross,car:car.id,access,to:door,left,approach};
  if(passengerSeat)player.move.ride={seat:passengerSeat,booking,driver:car.onlineDriverId,x:car.x,z:car.z};
  player.velocityX = player.velocityZ = 0; player.speed = 0;
  if (occupied) { car.parked = true; car._route = []; car.speed = 0; car.velocityX = car.velocityZ = 0; car._jacked = true; }
  return true;
}
/** Whether a car standing at the kerb was left locked: about half are, the same ones each time. */
export function lockedAt(car) {
  let hash = 0; for (const ch of String(car.id)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return hash % 100 < 55;
}

/**
 * Step the move the player is in, if any. Returns the move if it still owns the
 * player this tick. `sim.moveEvents` collects what happened for whoever draws
 * and scores it: { kind: 'kick' | 'glass' | 'thrown' | 'vault' | 'climb', ... }.
 */
export function stepMove(sim, dt) {
  const player = sim.player, move = player.move;
  if (player.guard > 0) player.guard = Math.max(0, player.guard - dt);
  stepGun(player,dt);
  if (!move) return null;
  if (player.mode !== 'walk') { player.move = null; return null; }
  if(move.ride && !sim._canBoard(move)){
    player.move=null;
    player.speed=0;
    if(move.access.motion?.slide>0)Object.assign(player,sim._findSafePoint(move.to.x,move.to.z,RADIUS));
    return null;
  }
  if (move.approach?.length) {
    const next = move.approach[0], dx = next.x-player.x, dz = next.z-player.z, distance = Math.hypot(dx,dz);
    player.speed=dt>0?Math.min(3,distance/dt):0;
    const yaw=Math.atan2(dx,dz)-player.angle;
    player.angle+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*(1-Math.exp(-14*dt));
    const step = Math.min(1, player.speed*dt/Math.max(distance,.001));
    player.x += dx*step; player.z += dz*step;
    if(step===1 || distance<.001){
      move.approach.shift();
      const car=sim.cars.find(c=>c.id===move.car);
      if(car && !move.approach.length)move.access.angle=player.angle-car.angle;
    }
    return move;
  }
  const before = move.t; move.t += dt;
  const passed = at => before < at && move.t >= at, events = sim.moveEvents || (sim.moveEvents = []);
  const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  player.speed = 0;
  if (move.kind==='kick' || move.kind==='lowKick' || move.kind==='stomp') {
    const contact=meleeMoves[move.clip ?? move.kind].contact;
    if(passed(contact-.105))events.push({kind:'swing',heavy:true});
    if (passed(contact)) events.push({kind:'kick',clip:move.clip,action:move.vehicleId==null && move.propId==null ? sim._commitStrike?.(move.clip) : null,
      low:move.kind==='lowKick', roof:move.kind==='stomp', vehicleId:move.vehicleId, propId:move.propId,
      x:player.x,y:player.y,z:player.z,angle:player.angle});
  }
  else if (move.kind==='dodge') {
    const stride=.67*(smooth(move.t/.30)-smooth(before/.30));
    const x=player.x+Math.sin(move.angle)*stride,z=player.z+Math.cos(move.angle)*stride;
    const next=sim.room?stepInRoom(sim.room,player,x,z):sim._resolvePosition(x,z,.38,null,player);
    if (sim.room || !sim._nearCar(next.x,next.z,.38,player.standing?.id,player.y)) {player.x=next.x;player.z=next.z;}
  }
  else if (move.kind === 'getOut') {
    const car=move.access && sim.cars.find(c=>c.id===move.car);
    if(car)stepDoor(player,car,move,!(car.missingDoors & doorPanel(move.access.side,move.access.rear)),dt);
    else{
      const t=smooth(move.t/move.T);
      player.x=move.from.x+(move.to.x-move.from.x)*t;
      player.z=move.from.z+(move.to.z-move.from.z)*t;
    }
  } else if (move.kind==='climb' || move.kind==='vault') {
    const t=Math.min(1,move.t/move.T), {from,to,grip,support}=move;
    if(support){
      const car=support.bus?sameBus(sim,support):sim.cars.find(item=>item.id===support.id);
      if(!car || !support.bus && Math.abs(car.speed||0)>2.5) {
        player.move=null;player.grounded=false;
        if(support.bus){player.vy=Math.min(0,player.vy);player.velocityX=player.velocityZ=0;}
        return null;
      }
      if(support.bus)support.speed=car.speed||0;
      if(move.kind==='climb'){
        const turn=car.angle-support.angle, c=Math.cos(turn), s=Math.sin(turn);
        for(const pt of [from,to,grip]){
          const x=pt.x-support.x,z=pt.z-support.z;
          pt.x=car.x+x*c+z*s;pt.z=car.z+z*c-x*s;pt.y+=(car.y||0)-support.y;
        }
        player.angle+=turn;
        Object.assign(support,{x:car.x,z:car.z,y:car.y||0,angle:car.angle});
      }
    }
    const x0=player.x,z0=player.z,y0=player.y;
    if(move.kind==='vault'){
      const seconds=t*move.T;
      const travel=seconds<move.rise ? move.enter*seconds/move.rise :
        seconds<move.descent ? move.enter+(move.exit-move.enter)*(seconds-move.rise)/(move.descent-move.rise) :
        move.exit+(1-move.exit)*(seconds-move.descent)/(move.T-move.descent);
      player.x=from.x+(to.x-from.x)*travel; player.z=from.z+(to.z-from.z)*travel;
      player.y=from.y+move.launch*seconds-.5*GRAVITY*seconds*seconds;
      player.vy=move.launch-GRAVITY*seconds;
      player.speed=Math.hypot(to.x-from.x,to.z-from.z)/move.T;
    } else if(move.high){
      stepHighClimb(player,move);
      player.vy=dt>0?(player.y-y0)/dt:0;
    } else {
      const approach=smooth(t/.27), over=smooth((t-.56)/.40);
      const braceX=grip.x-.34*Math.sin(player.angle), braceZ=grip.z-.34*Math.cos(player.angle);
      player.x=from.x+(braceX-from.x)*approach+(to.x-braceX)*over;
      player.z=from.z+(braceZ-from.z)*approach+(to.z-braceZ)*over;
      player.y=from.y+(to.y-from.y)*smooth((t-.10)/.57);
      // A truck bed can sit well below its rim. Clear that edge before
      // dropping into the bed instead of lifting only to the final floor.
      player.y+=Math.max(0,grip.y-to.y)*smooth((t-.12)/.48)*(1-smooth((t-.723)/.26));
      player.vy=dt>0 ? (player.y-y0)/dt : 0;
    }
    player.grounded=false;
    if(dt>0){player.velocityX=(player.x-x0)/dt;player.velocityZ=(player.z-z0)/dt;}
    if(passed(.01)) events.push({kind:move.kind});
  } else {
    // At a car door.
    const car = sim.cars.find(item => item.id === move.car);
    if (!car) { player.move = null; return null; }
    if (car.destroyed || car.burningSince != null) { car._jacked = false; player.move = null; return null; }
    const panel=doorPanel(move.left,move.access.rear);
    stepDoor(player,car,move,!(car.missingDoors & panel),dt);
    if (move.kind === 'breakIn' && passed(.43) && !vehiclePaneBroken(car,panel)) {
      car.brokenGlass = (car.brokenGlass || 0) | panel;
      car.damage = Math.min(1, (car.damage || 0) + .025);
      events.push({ kind: 'glass', car, panel, side: move.left, x: move.to.x, z: move.to.z });
    }
    if (move.kind === 'carjack' && passed(.5)) { car.driverEjected = true; events.push({ kind: 'thrown', x: move.to.x - Math.sin(player.angle) * .2, z: move.to.z - Math.cos(player.angle) * .2, heading: player.angle + Math.PI * .6, car }); }
  }
  if (move.t < move.T) return move;
  player.move = null; player.lift = 0;
  if (move.kind==='climb' || move.kind==='vault') {
    Object.assign(player,move.descending?move.from:move.to,{grounded:true,vy:0,transportId:move.transportId||null});
    player.standing=move.kind==='climb' ? move.support : null;
    // A moving support carries the stance. Its velocity is not a footstep.
    if(move.kind==='climb')player.velocityX=player.velocityZ=player.speed=0;
    if(move.kind==='vault'){player.velocityX=(move.to.x-move.from.x)/move.T;player.velocityZ=(move.to.z-move.from.z)/move.T;}
  }
  if (move.kind === 'door' || move.kind === 'breakIn' || move.kind === 'carjack') {
    const car = sim.cars.find(item => item.id === move.car);
    if (car) {
      if(move.ride){
        sim._takeSeat(car,move.ride.seat,move.ride.booking);
        return null;
      }
      car.doorHold = .5; car._jacked = false; sim._entering = car;
      try {
        if (sim.interact()) { car._driven = true; events.push({ kind: 'entered', how: move.kind, car }); }
      } finally { sim._entering = null; }
    }
  }
  return null;
}
