import {roomLocal,roomPoint,roomHasSight,roomOccupants,roomRayDistance,walkAisle} from './room.js';

export const allowsMelee=room=>!room || room.kind==='bar' || room.kind==='eat';

// A lunge, dodge or knockback must stay in the same coordinate system
// as the ordinary walk. Street collision sees a solid building here.
export function stepInRoom(room,p,x,z){
  const from=roomLocal(room,p.x,p.z),to=roomLocal(room,x,z);
  const pos=walkAisle(room,from.a,from.b,to.a-from.a,to.b-from.b);
  room.a=pos.a;room.b=pos.b;
  const [wx,wz]=roomPoint(room,pos.a,pos.b);
  return {x:wx,z:wz};
}

export function clearLimb(room,actor,startY,point){
  const dx=point.x-actor.x,dz=point.z-actor.z,dy=point.y-startY;
  const length=Math.hypot(dx,dy,dz);
  if(length<.001)return false;
  return roomRayDistance(room,{x:actor.x,y:startY,z:actor.z},
    {x:dx/length,y:dy/length,z:dz/length},length)>=length-.005;
}

export function indoorTarget(sim){
  const view=sim.doorway,player=sim.player;
  if(!view || !allowsMelee(sim.room))return;
  let best,score=Infinity;
  const fx=Math.sin(player.angle),fz=Math.cos(player.angle);
  for(const p of [...roomOccupants(view),...sim.police.officers.filter(a=>a.room===view)]){
    if(p.gone || p.dead || p.out || p.guest || p.health<=0 || p.absentUntil>sim.elapsed ||
       Math.abs((p.y??view.floor)-player.y)>.55)continue;
    const dx=p.x-player.x,dz=p.z-player.z,gap=Math.hypot(dx,dz);
    const dot=(fx*dx+fz*dz)/(gap||1);
    if(gap>1.85 || dot<.45 || !roomHasSight(view,player,p))continue;
    const cost=gap+.7*(1-dot);
    if(cost<score){score=cost;best=p;}
  }
  return best;
}
