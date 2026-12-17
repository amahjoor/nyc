import {localPoint,worldPoint} from './subway-space.js';
import {stepSeating} from './seating.js';

export function takeTransitSeat(sim,j,frame,anchor,mode,floor=0){
  const {player}=sim;
  const clearance=mode==='bus'?.465:.394;
  const step=mode==='ferry'?{x:Math.sign(anchor.x)*.49,z:anchor.z+.39}:
    {x:anchor.x+clearance*Math.sin(anchor.heading),z:anchor.z};
  const stand=worldPoint(frame,step.x,floor,step.z);
  stand.distance=Math.hypot(j.x-step.x,j.z-step.z);
  return sim.sit({...anchor,...worldPoint(frame,anchor.x,floor,anchor.z),heading:frame.angle+anchor.heading,
    path:{length:stand.distance,points:[stand]},
    [mode]:{anchor,step,floor,from:{x:j.x,z:j.z,angle:player.angle-frame.angle}}});
}

// Move the entire reversible seating path with the support before
// advancing the bend at the knees. The old standing position on the
// pavement must never pull a passenger back to the previous stop.
export function rideSeated(j,frame,player,seat,dt){
  const {anchor,step,from,floor}=seat.subway||seat.bus||seat.ferry;
  const start=worldPoint(frame,from.x,floor,from.z);
  seat.fromX=start.x;seat.fromY=start.y;seat.fromZ=start.z;
  seat.fromAngle=from.angle+frame.angle;
  seat.heading=anchor.heading+frame.angle;
  Object.assign(seat,worldPoint(frame,anchor.x,floor,anchor.z));
  Object.assign(seat.path.points[0],worldPoint(frame,step.x,floor,step.z));
  // Compute footstep speed only from the distance travelled down the
  // aisle, even when the vehicle is changing its speed or heading.
  Object.assign(player,worldPoint(frame,j.x,floor,j.z));
  stepSeating(player,seat,dt);
  const p=localPoint(frame,player);
  j.x=p.x;j.z=p.z;
}
