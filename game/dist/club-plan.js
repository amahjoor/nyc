import {clearTravel} from './pedestrian-motion.js';
import {roomLocal,roomPoint} from './room.js';
import {furnishedOverlap,builtDepth,roomDepth} from './room-fit.js';
import {planStairs,stairCrossing,stairOffset} from './home-stairs.js';

const RISE=3.38;
const titles={loft:'Warehouse floor',dance:'Main floor',listening:'Listening room',
  social:'Social club',cabaret:'Velvet room',cellar:'Wine lounge',corner:'Corner bar',
  league:'Sports bar',alehouse:'Taproom'};

function stairs(width,depth,level,things){
  return planStairs({width,depth,rise:RISE,stories:2},level,{a:width/2-1.136,w:1.52},things);
}

// The whole stair enclosure must fit, including the return behind the DJ.
// Keep one-floor venues on shallow lots, in low buildings or where another
// tenant has already laid claim to that side of the rear wall.
export function clubSection(front,inside,neighbors,width,depth,entryStyle,seed){
  if(!(front.building?.height>=RISE+3.45) || width<6.3 || depth<6.6 || Math.abs(front.skew||0)>.08)return;
  const s=stairs(width,depth,0,[]);
  const mid=s.mid,span=s.end-depth+.12;
  const bay={...front,width:s.right-s.left+.14,depth:span};
  [bay.x,bay.z]=roomPoint(front,mid,depth);
  for(let i=0;i<=12;i++)for(let j=-2;j<=2;j++){
    if(!inside(...roomPoint(bay,j*bay.width/4,span*i/12)))return;
  }
  for(const f of neighbors){
    if(f===front || f.place?.id===front.place.id || f.building!==front.building)continue;
    const other=roomDepth(f,inside);
    if(other>=4 && furnishedOverlap(bay,{...f,width:Math.min(f.width,9),depth:builtDepth(other)}))return;
  }
  const dance=entryStyle==='dance' || entryStyle==='loft';
  const hall=dance?entryStyle:seed%2?'loft':'dance';
  const lounge=dance?(seed%3?'listening':'cabaret'):entryStyle;
  // Some venues lead with a quiet bar. Others put the late set upstairs.
  const upstairs=entryStyle==='listening' || !dance && seed%3!==0 || dance && seed%4===1;
  const booking=(front.place.registeredName || front.place.name || '').trim().toLowerCase();
  const types=booking==='good room'?['dance','cabaret']:
    booking==='elsewhere'?['loft','social']:
    booking==='marquee'?['cabaret','dance']:
    upstairs?[lounge,hall]:[hall,lounge];
  return {types,titles:types.map(t=>titles[t]),level:0,rise:RISE};
}

// A gym can spend part of its larger surveyed lease on the stair bay.
// Both floors and the whole return stay inside that same allocation.
export function fitnessSection(front,width,depth){
  if(!(front.building?.height>=RISE+3.45) || depth<15 || width<5.2 || Math.abs(front.skew||0)>.08)return;
  const bay=stairs(width,depth,0,[]).end-depth;
  const floorDepth=Math.floor((depth-bay-.12)*10)/10;
  return {fitness:true,depth:floorDepth,level:0,rise:RISE};
}

export function finishClub(room,venue){
  room.venue=venue;
  room.ceiling=3.1;
  room.stairs=stairs(room.width,room.depth,venue.level,room.things);
  if(venue.level){
    const s=room.stairs,near=s.start-.76,far=s.turn+.742;
    s.descent=[[s.portal,near],[s.down,near],[s.down,far],[s.up,far],[s.up,near],
      [s.portal,near],[s.portal,room.depth-.67]].map(([a,b])=>roomPoint(room,a,b));
  }
}

// Both sides of the half-landing describe the same world point. Pass
// through it while keeping the player's velocity, yaw and camera boom.
export function crossClubStairs(sim,view,at,moved){
  const s=view.plan.stairs;
  if(moved.b<=s.start)return view.floor;
  const dir=stairCrossing(s,at,moved);
  if(dir){
    const next=dir>0?view.upper:view.lobby;
    if(next){
      view=sim.doorway=next;
      sim.room={...next.plan,...moved,floor:next.floor};
      sim.police.roomChanged();
    }
  }
  return view.floor+stairOffset(view.plan.stairs,moved.a,moved.b);
}

export function descendClub(upper,actor,dt,player){
  const stair=upper.plan.stairs,route=actor.escape;
  const [x,z]=stair.descent[route.descending-1];
  const dx=x-actor.x,dz=z-actor.z,dist=Math.hypot(dx,dz);
  const others=upper.actors.filter(a=>{
    if(a===actor || a.gone || Math.abs(a.y-actor.y)>1.32)return false;
    const leg=a.escape?.descending;
    // At a right angle the next walker can touch the outside of the
    // leader's shoulder. Let the leader complete the turn first.
    return a.escape?.downstairs || leg>route.descending ||
      leg===route.descending && Math.hypot(x-a.x,z-a.z)<dist;
  });
  if(player && Math.abs(player.y-actor.y)<1.32)others.push(player);
  const pace=actor.limp?1.28:2.24;
  const step=dist?clearTravel(actor,dx/dist,dz/dist,Math.min(dist,dt*pace),others):0;
  if(step>0){
    actor.x+=step*dx/dist;actor.z+=step*dz/dist;
    const delta=Math.atan2(dx,dz)-actor.heading;
    actor.heading+=Math.max(-6*dt,Math.min(6*dt,Math.atan2(Math.sin(delta),Math.cos(delta))));
    const {a,b}=roomLocal(upper.plan,actor.x,actor.z);
    // The upper door opens over the lower flight. The lane changes
    // floors only on the far landing, never when turning at the door.
    const above=route.descending<4 || route.descending===4 && (a-stair.mid)*stair.side<0;
    actor.y=(above?upper:upper.lobby).floor+stairOffset(stair,a,b);
    actor.time+=step/1.52;
    actor.phase=(actor.phase||0)+step*4.6;
  }
  actor.clip='walk';actor.stride=step/Math.max(.001,pace*dt);
  if(dist-step>.0001 || ++route.descending<=stair.descent.length)return;
  // The lower room owns collision at the foot of the stairs, while the
  // original list retains the occupant for rendering and saved identity.
  route.descending=0;route.downstairs=true;
  route.path=null;route.retry=0;route.blocked=false;
  actor.y=upper.lobby.floor;
  upper.lobby.visitors?.add(actor);
}
