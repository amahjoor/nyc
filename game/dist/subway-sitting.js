import {CAR_ROWS,PLATFORM_ROWS} from './subway-seating.js';
import {localPoint,worldPoint} from './subway-space.js';
import {stepSeating} from './seating.js';

// Choose a free place in the same bay as the player. The first and
// last rails bound the approach as well as the cushion. Looking across
// an occupied aisle mustn't select a space behind the player's back.
export function boardingSeat(j,heading,clear){
  if(!j.inside || j.onTrack || !j.aboard && j.z<2)return;
  let nearest,score=Infinity;
  for(const row of j.aboard?CAR_ROWS:PLATFORM_ROWS){
    const toward=(row.x-j.x)*row.side;
    if(toward<.28 || toward>1.44 || Math.abs(j.z-row.z)>row.width/2-.182)continue;
    const facing=Math.sin(heading)*row.side;
    if(facing<-.46)continue;
    for(const seat of row.seats){
      const along=seat.z-j.z,distance=Math.hypot(along,toward);
      if(Math.abs(along)>.56 || distance>1.444 || distance-.35*facing>score)continue;
      if(!clear(seat.x,seat.z,j.aboard) ||
        !clear(seat.x-row.side*.5,seat.z,j.aboard))continue;
      nearest=seat;score=distance-.35*facing;
    }
  }
  return nearest;
}

export function sitOnSubway(sim,j,frame,anchor){
  const {player}=sim;
  const step={x:anchor.x+.394*Math.sin(anchor.heading),z:anchor.z};
  const stand=worldPoint(frame,step.x,0,step.z);
  stand.distance=Math.hypot(j.x-step.x,j.z-step.z);
  return sim.sit({...anchor,...worldPoint(frame,anchor.x,0,anchor.z),heading:frame.angle+anchor.heading,
    path:{length:stand.distance,points:[stand]},
    subway:{anchor,step,from:{x:j.x,z:j.z,angle:player.angle-frame.angle}}});
}

// Move the entire reversible seating path with the support before
// advancing the bend at the knees. The old standing position on the
// pavement must never pull a passenger back to the previous station.
export function rideSeated(j,frame,player,seat,dt){
  const {anchor,step,from}=seat.subway;
  const start=worldPoint(frame,from.x,0,from.z);
  seat.fromX=start.x;seat.fromY=start.y;seat.fromZ=start.z;
  seat.fromAngle=from.angle+frame.angle;
  seat.heading=anchor.heading+frame.angle;
  Object.assign(seat,worldPoint(frame,anchor.x,0,anchor.z));
  Object.assign(seat.path.points[0],worldPoint(frame,step.x,0,step.z));
  // Compute footstep speed only from the distance travelled down the
  // aisle, even when the train is changing its speed or heading.
  Object.assign(player,worldPoint(frame,j.x,0,j.z));
  stepSeating(player,seat,dt);
  const p=localPoint(frame,player);
  j.x=p.x;j.z=p.z;
}
