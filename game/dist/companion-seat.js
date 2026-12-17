import {roomPoint,roomLocal,crossesFixture} from './room.js';
import {tableForSeat} from './dining-place.js';
import {glassPlace,guestGlass} from './tableware.js';
import {walking,seatCompanion,stepBackToSeat} from './facility-visits.js';
import {shopAisle,turnInPlace,followRoute} from './room-walk.js';

const gap=(a,b)=>Math.hypot(a.a-b.a,a.b-b.b);
function livingArea(room,point){
  return room.rooms?.some(r=>['living','studio','dining','kitchen'].includes(r.kind) &&
    point.a>=r.left && point.a<=r.right && point.b>=r.front && point.b<=r.back);
}
function sameTable(a,b){
  if(!a.table || !b.table)return false;
  if(a.table===b.table)return true;
  return a.spot.counterPlace && b.spot.counterPlace && gap(a.spot,b.spot)<1.36 &&
    a.spot.da===b.spot.da && a.spot.db===b.spot.db;
}

// Use a free pair, favoring chairs that face each other. When the player
// is already seated only take a chair that goes with their place.
export function meetingSeats(view,playerSeat){
  const room=view.plan, home=room.style==='residence';
  const at=playerSeat && roomLocal(room,playerSeat.x,playerSeat.z);
  const options=[];
  for(const spot of room.seats||[]){
    if(view.occupied.has(spot) || spot.station || spot.reading || spot.recital || spot.fixture?.spa)continue;
    const table=home?null:tableForSeat(room,spot);
    if(table || home && livingArea(room,spot))options.push({spot,table,seated:at && gap(spot,at)<.24});
  }
  const pairs=[];
  for(const a of options)for(const b of options){
    if(a===b || a.seated || at && !b.seated || !sameTable(a,b) && !(home && gap(a.spot,b.spot)<3.35 && !room.walls.some(w=>crossesFixture(a.spot,b.spot,w,0))))continue;
    const face=a.spot.da*b.spot.da+a.spot.db*b.spot.db;
    const cost=face+.1*gap(a.spot,b.spot)+.04*a.spot.b;
    pairs.push({guest:a.spot,player:b.spot,table:a.table,cost});
  }
  // A sparse apartment can have just one armchair, or a sofa and a desk.
  if(home && !at)for(const {spot} of options){
    pairs.push({guest:spot,player:null,table:null,cost:spot.seatKind==='lounge'?4:5});
  }
  return pairs.sort((a,b)=>a.cost-b.cost);
}

export function leaveMeetingSeat(actor){
  const view=actor?.meetingRoom;
  if(!view)return;
  if(view.companion===actor){
    if(actor.spot && (actor.sitting || actor.backToSeat))view.occupied.delete(actor.spot);
    view.companion=view.companionPlace=null;
  }
  actor.sitting=false;actor.lift=0;actor.stride=0;
  actor.spot=actor.seat=actor.meetingRoom=actor.backToSeat=actor.tableGlass=actor.diningTable=null;
  actor.carry=actor.clip=actor.from=actor.toSide=null;
}

function takePlace(view,actor,playerSeat){
  const pairs=meetingSeats(view,playerSeat);
  if(view.player && !playerSeat && view.plan.style!=='residence'){
    const p=roomLocal(view.plan,view.player.x,view.player.z);
    // A player lingering in the entrance can block the first turn. Take
    // the opposite aisle if both would give us a table.
    if(p.b<1.8)pairs.sort((a,b)=>Number(a.guest.a*p.a>0)-Number(b.guest.a*p.a>0));
  }
  const spots=[...new Set(pairs.map(p=>p.guest))];
  const seat=spots.length && seatCompanion(view,actor,spots,()=>playerSeat);
  if(!seat)return false;
  const pair=pairs.find(row=>row.guest===seat);
  view.companionPlace=pair.player;
  actor.diningTable=pair.table;
  return true;
}

// Start at the entrance. A full room still permits a standing conversation,
// with a clear path on both sides of the doorway.
export function enterMeetingRoom(view,actor,playerSeat){
  leaveMeetingSeat(actor);
  actor.meetingRoom=view;view.companion=actor;
  const r=view.plan;
  const p=view.player && roomLocal(r,view.player.x,view.player.z);
  const offset=p && p.b<1.8 && Math.abs(p.a)<1.1?-Math.sign(p.a)*.24:0;
  const home=r.style==='residence';
  const at=home?shopAisle(view).nodes[0] || r.entry:{a:offset,b:.36};
  [actor.x,actor.z]=roomPoint(r,at.a,at.b);
  actor.heading=home?Math.atan2(r.nx,r.nz):Math.atan2(-r.nx,-r.nz);
  actor.y=view.floor;
  if(takePlace(view,actor,playerSeat))return;
  const aisle=shopAisle(view);
  const aside=aisle.nodes.filter(n=>(home?livingArea(r,n) && (!p || gap(p,n)>1.15):Math.abs(n.a)>.77 && n.b>.87) &&
    (view.actors||[]).every(other=>gap(roomLocal(r,other.x,other.z),n)>.68))
    .sort((a,b)=>gap(a,home && p?p:at)-gap(b,home && p?p:at))[0];
  const path=aside && aisle.route(at,aside);
  if(path?.length)actor.toSide=walking(actor,aside,'making room',path);
}

export function visitTogether(view,actor,player,playerSeat,dt){
  if(view.plan.style==='residence')view.player=player;
  if(actor.meetingRoom!==view)enterMeetingRoom(view,actor,playerSeat);
  if(actor.reaction || actor.dead || actor.escape || !dt)return;
  if(actor.backToSeat){
    stepBackToSeat(view,actor,dt);
    if(actor.sitting)actor.clip=actor.from=null;
    return;
  }
  if(actor.sitting){
    if(!actor.carry && actor.plan.kind==='coffee' && actor.diningTable){
      actor.carry='drink-cappuccino';
      actor.tableGlass=guestGlass(view,glassPlace(view,actor.diningTable,actor.spot,{reservePlate:false,clearAfter:false}));
    }
    return;
  }
  if(actor.toSide){
    if(followRoute(view,actor,actor.toSide,dt)){
      actor.toSide=null;actor.stride=0;actor.clip=actor.from=null;
    }
    return;
  }
  turnInPlace(actor,Math.atan2(player.x-actor.x,player.z-actor.z),dt);
}
