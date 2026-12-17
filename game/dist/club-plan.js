import {roomPoint} from './room.js';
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
  const types=upstairs?[lounge,hall]:[hall,lounge];
  return {types,titles:types.map(t=>titles[t]),level:0,rise:RISE};
}

export function finishClub(room,venue){
  room.venue=venue;
  room.ceiling=3.1;
  room.stairs=stairs(room.width,room.depth,venue.level,room.things);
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
