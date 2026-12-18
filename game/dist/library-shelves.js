import {roomRayDistance} from './room.js';

import {bindings} from './classics.js';
export {bindings,jackets,spines} from './classics.js';

// A narrow glazed bay carries its title on the second shelf. Keep the
// aisle position in the plan so browsing and the built model agree.
export function stockLibrary(room){
  let n=0;
  const start=(room.seed>>>8)%bindings.length;
  for(const bay of room.things){
    if(bay.shape!=='stacks'||n===bindings.length)continue;
    const pick=(start+3*n)%bindings.length;
    const offset=((bay.more.seed%3)-1)*.12*bay.d;
    bay.more.display={pick,offset,row:bay.h<1?1:3+((room.seed+n)&1)};
    n++;
  }
}

// Aim at the center of a displayed jacket. Compare directions in world
// space so an oblique facade doesn't select the next case along.
export function bookInReach({room,seat,player}){
  if(seat||room?.place.kind!=='library')return null;
  const sx=Math.sin(player.angle),sz=Math.cos(player.angle);
  let nearest=null,best=Infinity;
  for(const bay of room.things){
    const display=bay.more?.display;
    if(bay.shape!=='stacks'||!display)continue;
    const face=bay.face[0];
    const b=bay.b-face*display.offset-room.b;
    const a=bay.a+face*(bay.w/2-.072)-room.a;
    if(a*face>=0 || Math.abs(b)>bay.d*.57)continue;
    const u=a+(room.skew||0)*b;
    const x=u*room.tx-room.nx*b,z=u*room.tz-room.nz*b;
    const distance=Math.hypot(x,z),along=sx*x+sz*z;
    if(distance>1.48||along<.7*distance)continue;
    const score=distance+2*(distance-along);
    if(score<best){
      best=score;
      nearest=bindings[display.pick];
    }
  }
  return nearest;
}

// Leave enough room for the open cover, both hands and the moving page.
// The typeset reader remains available against a wall or with a full hand.
export function readingView({room,player:p,seat},copy=false){
  if((p.carry&&!copy)||p.move||p.reaction||p.armed)return null;
  if(seat)return seat.reading?'desk':null;
  if(!room)return 'held';
  const x=Math.sin(p.angle),z=Math.cos(p.angle);
  for(const side of [-.2,0,.2]){
    const at={x:p.x+side*z,y:room.floor+1.1,z:p.z-side*x};
    if(roomRayDistance(room,at,{x,y:0,z},.55)<.55)return null;
  }
  return 'held';
}
