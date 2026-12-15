import {CAR_ROWS,PLATFORM_ROWS} from './subway-seating.js';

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
