import { pedestrianRadius, clearTravel, walkTowards } from './pedestrian-motion.js';

// Predict shoulder clearance at the point two people will pass. Keep the
// sidewalk route in charge of corners, queues, crossings and tight openings.
// Never steer the player or grant either walker immunity to a collision.
export function passPlayer(person,at,player,others,onWalk,dt) {
  if(!player || player.mode!=='walk' || person.detour || person.pass ||
     person.run.depth<1.46 || Math.abs((player.y??0)-person.y)>1.1 ||
     Math.abs(player.x-person.x)>11 || Math.abs(player.z-person.z)>11)return false;
  const vx=player.velocityX??0,vz=player.velocityZ??0;
  const along=vx*at.tx+vz*at.tz,across=vx*at.nx+vz*at.nz;
  if(Math.abs(along)<1.2 || Math.abs(across)>Math.abs(along)*.38)return false;
  const {way,look}=person;
  const relative=along-way*look.pace;
  if(relative*Math.sign(along)<.66)return false;
  const dx=person.x-player.x,dz=person.z-player.z;
  const ahead=(dx*at.tx+dz*at.tz)*Math.sign(along);
  const meeting=ahead/Math.abs(relative);
  if(ahead< -1.35 || meeting>1.19)return false;

  const lane=(at.x-person.x)*at.nx+(at.z-person.z)*at.nz;
  const projected=lane+dx*at.nx+dz*at.nz-across*Math.max(0,meeting);
  const gap=pedestrianRadius(person)+.52;
  if(Math.abs(lane-projected)>gap+.22)return false;
  const fx=at.tx*way,fz=at.tz*way;
  // Stay on the same side once a move has started. For a head-on approach,
  // try a step to the right first. A wall or a waiting group can veto it.
  const right=Math.sign(fx*at.nz-fz*at.nx)||1;
  const side=Math.abs(lane-projected)<.07?right:Math.sign(lane-projected);
  for(const dir of [side,-side]){
    if(dir!==side && Math.abs(lane-projected)>.22)break;
    const target=Math.max(.36,Math.min(person.run.depth-.34,projected+dir*gap));
    if(Math.abs(target-projected)<gap-.13)continue;
    const shift=target-lane,forward=Math.abs(shift)>.12?.38:1.3;
    const x=fx*forward-at.nx*shift,z=fz*forward-at.nz*shift;
    const d=Math.hypot(x,z);
    if(!onWalk(person.x+x,person.z+z)||!onWalk(person.x+x*.5,person.z+z*.5) ||
       clearTravel(person,x/d,z/d,d,others)<d-.001)continue;
    const step=walkTowards(person,person.x+x,person.z+z,look.pace*dt,others,onWalk,others,dt);
    person.forwardPace=Math.max(0,step/dt*forward/d);
    return true;
  }
  return false;
}
