import {roomLocal} from './room.js';

// Positive travel is into the lot for a front door, across the building
// for a side door. The sign of the push, rather than the room, determines
// which way a leaf swings. Leave a small reveal on the latch side.
const bevel=.077;
const halfTurn=Math.PI/2;
const reach=.43;
const openAngle=halfTurn-.012;
export function schoolDoors(f){
  const leaves=[];
  function door(center,wall,vertical,y,width,entry=false){
    const pair=entry || width>1.8;
    const span=width-(entry?0:bevel*2),length=span/(pair?2:1);
    for(const dir of pair?[1,-1]:[1]){
      const hinge=center-dir*span/2;
      const a=vertical?wall:hinge,b=vertical?hinge:wall;
      const face=(vertical?-halfTurn:0)+(dir<0?Math.PI:0);
      leaves.push({entry,vertical,dir,length,hinge,wall,a,b,y,face,
        turn:(vertical?1:-1)*dir,angle:0,velocity:0,target:0,delay:0});
    }
  }
  door(0,.065,false,f.street-f.floor,3.172,true);
  for(const level of f.floors)for(const w of level.walls){
    if(w.door)door(w.door.door,w.z,w.vertical,level.y,w.door.width);
  }
  return leaves;
}

// A body presses on the leaf only where its path reaches the closed
// plane. This also catches a runner crossing the plane between frames.
// Keeping the angle needed for the shoulder to clear the hinge prevents
// the closer cutting through someone who stops inside the doorway.
export function pushDoor(leaf,from,to){
  const {vertical,dir,length,hinge,wall}=leaf;
  if(to.h<leaf.y-.27 || to.h>leaf.y+2.24)return;
  const u=dir*((vertical?to.b:to.a)-hinge);
  if(u<-.03 || u>length+reach)return;
  const v=(vertical?to.a:to.b)-wall;
  const pv=(vertical?from.a:from.b)-wall,travel=v-pv;
  const margin=Math.sqrt(Math.max(0,reach**2-Math.max(0,u-length)**2));
  const toward=travel*(pv>0?-1:1);
  let swing=Math.sign(leaf.angle);
  if(!swing){
    if(toward<.00005 || Math.min(Math.abs(v),Math.abs(pv))>margin && pv*v>0)return;
    swing=Math.sign(travel);
  }
  const normal=v*swing;
  if(normal< -margin || normal>length+reach)return;
  const movingThrough=travel*swing>0;
  const gap=Math.hypot(u,v);
  if(gap>length+reach && !movingThrough)return;
  // Tangency between the passing capsule and the swinging segment.
  const angle=Math.min(openAngle,Math.atan2(normal,u)+Math.asin(Math.min(1,reach/Math.max(gap,.001))));
  if(angle<=0)return;
  const impulse=Math.min(.21,Math.abs(travel)*3+.038);
  const need=Math.min(openAngle,angle+(movingThrough?impulse:0));
  if(Math.abs(leaf.target)<need)leaf.target=swing*need;
  leaf.delay=.28;
}

export function swingDoor(leaf,dt){
  const was=leaf.angle,target=leaf.target;
  leaf.target=0;
  if(target && Math.abs(target)>Math.abs(leaf.angle)){
    leaf.velocity=0;
    leaf.angle=target;
  }else if(leaf.delay>0)leaf.delay=Math.max(0,leaf.delay-dt);
  else if(was){
    // Critically damped return, solved exactly for uneven frame times.
    const k=5.45,tail=leaf.velocity+k*was,e=Math.exp(-k*dt);
    leaf.angle=(was+tail*dt)*e;
    leaf.velocity=(leaf.velocity-tail*k*dt)*e;
    if(Math.abs(leaf.angle)<.002){leaf.angle=0;leaf.velocity=0;}
  }
  return leaf.angle!==was;
}

export function schoolDoorMotion(f,leaves){
  // A remote avatar can be re-sampled into a new object every update.
  // Keep one previous position per nearby walker and forget departures.
  const actors=new Map();
  let frame=0;
  function visit(p,access){
    if(!p || p.gone || p.dead || p.controlled || p.mode && p.mode!=='walk' || !access ||
        p.x<f.minX-2 || p.x>f.maxX+2 || p.z<f.minZ-2 || p.z>f.maxZ+2)return;
    const {a,b}=roomLocal(f,p.x,p.z),h=(p.y??f.floor)-f.floor;
    if(a<f.lo-.5 || a>f.hi+.5 || b< -2 || b>f.depth+.5 || b<0 && Math.abs(a)>2.2)return;
    const key=p.onlinePeer??p,prior=actors.get(key),walk={a,b,h,frame};
    if(prior && Math.abs(h-prior.h)<1.3 && Math.hypot(a-prior.a,b-prior.b)<2.35)
      for(const leaf of leaves)pushDoor(leaf,prior,walk);
    actors.set(key,walk);
  }
  return (sim,dt,access,peers)=>{
    if(dt<=0)return;
    frame++;
    visit(sim.player,access);
    if(peers)for(const p of peers)visit(p,access);
    if(sim.police?.officers)for(const p of sim.police.officers)visit(p,access);
    if(sim._people)for(const p of sim._people)visit(p,access);
    for(const [key,p] of actors)if(p.frame!==frame)actors.delete(key);
    for(const leaf of leaves)if(swingDoor(leaf,dt))leaf.update?.();
  };
}
