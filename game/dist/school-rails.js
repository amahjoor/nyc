import {roomPoint} from './room.js';

// A pair of pitched handrails spans the gap between the return flights.
// Centreline dimensions shared by the renderer, the walk collider and
// the point a vault puts the player's hand on.
export const RAIL={offset:.119,height:.89,radius:.043};
const limit=(x,l,r)=>Math.max(l,Math.min(r,x));
const width=RAIL.offset+RAIL.radius;

export function railSpan(f,k,b){
  const s=f.stair,run=limit((b-s.start)/(s.turn-s.start),0,1)*f.rise*.5;
  return {low:k*f.rise+run-.11,high:(k+1)*f.rise-run+RAIL.height+RAIL.radius,
    left:k*f.rise+run+RAIL.height+RAIL.radius};
}

// Each pair leaves clear air over its high rail. Sampling the height
// here, at the crossing point, avoids a storey-high invisible barrier.
export function railContact(f,a,b,r,y,height){
  const s=f.stair;
  if(f.levels<2 || Math.abs(a-s.mid)>=width+r || b<s.start-r-.05 || b>s.turn+r+.05)return;
  for(let k=0;k<f.levels-1;k++){
    const span=railSpan(f,k,b);
    if(y>=span.high || y+height<span.low)continue;
    return {...span,l:s.mid-width,r:s.mid+width,start:s.start-.05,end:s.turn+.05};
  }
}

export function overSchoolRail(f,a,b,y,dx,dz){
  const s=f.stair;
  if(f.levels<2 || b<s.start+.38 || b>s.turn || a<s.l || a>s.r)return;
  const da=dx*f.tx+dz*f.tz,db=-dx*f.nx-dz*f.nz;
  if(Math.abs(da)<.72)return;
  const distance=(s.mid-a)/da;
  if(distance<width || distance>1.43)return;
  const sign=Math.sign(da),plane=b+distance*db;
  if(plane<s.start+.52 || plane>s.turn+.02)return;
  const step=limit(Math.floor((b-s.start)/s.run)+1,1,s.count)*f.rise/(s.count*2);
  const k=Math.round((y-f.floor-(sign>0?step:f.rise-step))/f.rise);
  if(k<0 || k>=f.levels-1)return;
  const gripA=s.mid-sign*RAIL.offset,gripB=plane-RAIL.offset*db/Math.abs(da);
  const near=railSpan(f,k,gripB),far=railSpan(f,k,plane+RAIL.offset*db/Math.abs(da));
  const top=f.floor+Math.max(near.high,far.high);
  if(top-y>1.47 || top-y<.38)return;
  const toA=s.mid+sign*.862,toB=limit(plane+db*.61,s.start+.56,s.turn+.52);
  const tread=limit(Math.floor((toB-s.start)/s.run)+1,1,s.count)*f.rise/(s.count*2);
  const toY=f.floor+k*f.rise+(sign>0?f.rise-tread:tread);
  if(toY-y>.61 || y-toY>2.05)return;
  const [x,z]=roomPoint(f,toA,toB),[gx,gz]=roomPoint(f,gripA,gripB);
  const travel=Math.abs(toA-a);
  return {top,to:{x,y:toY,z},grip:{x:gx,z:gz,y:f.floor+(sign>0?near.left:near.high)},
    enter:Math.max(0,(Math.abs(s.mid-a)-width-.29)/travel),
    exit:1-(.862-width-.29)/travel};
}
