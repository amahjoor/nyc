import {coreFlight} from './core-walk.js';
import { stairFlight } from './stair-flight.js';

// A stacked pair of flights turns through 180 degrees behind the hall.
// "a" runs along the frontage. Positive "b" is farther into the house.
// Use the existing landing footprint for the opening, even in a saved home.
export function planStairs(home,level,landing,things){
  const {width,depth,rise,stories}=home;
  const side=Math.sign(landing.a),lane=Math.min(1.46,(width-.22)/2);
  const mid=side*(width/2-lane-.08);
  const up=mid+side*lane/2,down=mid-side*lane/2;
  const gap=Math.min(1.32,landing.w-.08),portal=landing.a;
  const count=Math.ceil(rise/.36),run=count*.266;
  const start=depth+1.64,turn=start+run,end=turn+1.54;
  const left=mid-lane,right=mid+lane;
  const low=level===0,high=level===stories-1;
  // The reserved landing still excludes furniture in the designer. At
  // play time the actual jambs and rails take its place for both lenses
  // and feet. Keep the middle open at each end for turning around.
  const solids=things.filter(t=>t!==landing);
  function block(x0,x1,z0,z1){
    if(x1>x0)solids.push({kind:'stairWall',solid:true,a:(x0+x1)/2,b:(z0+z1)/2,
      w:x1-x0,d:z1-z0,y:-rise,h:3*rise});
  }
  block(-width/2,portal-gap/2,depth,depth+.14);
  block(portal+gap/2,width/2,depth,depth+.14);
  block(-width/2,left,depth,end);
  block(right,width/2,depth,end);
  block(mid-.083,mid+.083,start,turn);
  if(low || high){
    const a=low?down:up;
    block(a-lane/2,a+lane/2,start,turn);
  }
  return {side,lane,mid,up,down,gap,portal,count,start,run,turn,end,left,right,rise,low,high,solids};
}

// The flight on the outer wall rises, the inner one descends. Crossing
// the centre line on the half-landing exchanges which floor we measure
// from. Both descriptions give the very same world height at the turn.
export function stairOffset(s,a,b){
  const t=Math.min(1,Math.max(0,(b-s.start)/s.run));
  return ((a-s.mid)*s.side>=0?1:-1)*s.rise*.5*t;
}
export function stairCrossing(s,at,moved){
  if(moved.b<s.turn || at.b<s.turn)return 0;
  const was=(at.a-s.mid)*s.side>=0,now=(moved.a-s.mid)*s.side>=0;
  return Number(was)-Number(now);
}

// The capsule and lens follow a smooth incline. Shoe contact uses the
// individual tread centres on the very same incline, including the
// reversed slope of the second run. No extra lift is needed at the hip.
export function homeFlight(room){
  if(room?.core)return coreFlight(room);
  const s=room?.stairs;
  if(!s)return null;
  const tread=s.run/s.count,u=(room.b-s.start)/tread-.5;
  if(u<=-1 || u>=s.count)return null;
  const dir=(room.a-s.mid)*s.side>=0?1:-1;
  if(dir>0?s.high:s.low)return null;
  const rise=dir*s.rise/(2*s.count);
  const flight=stairFlight(u,tread,rise,s.count-1,Math.atan2(-room.nx,-room.nz));
  flight.offset=stairOffset(s,room.a,room.b)-(flight.index+.5)*rise;
  return flight;
}
