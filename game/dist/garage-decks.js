import {roomPoint} from './room.js';

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const flat={x:0,y:1,z:0};
export const deckName=level=>'P'+(level+1);
export function levelAt(f,y){
  return Number.isFinite(y)?clamp(Math.round((y-f.floor)/f.rise),0,f.levels-1):0;
}

// The entrance is on a measured wall. A long hall can return traffic
// along a second aisle. A short or slanted parcel uses a vehicle lift.
export function planDecks(f,record){
  const high=(f.building.height||4)-.28-(f.floor-f.street);
  let levels=Math.min(10,record?.floors||1,Math.max(1,Math.floor(high/3)));
  if(f.depth-Math.max(0,f.joint)<9.96)levels=1;
  f.record=record;
  f.service=record?.service || (record && f.depth>11 && (record.cars>0 && record.cars<120 || f.seed%5<2)?'valet':'self');
  f.levels=levels;
  f.deckId='garage:'+f.id;
  f.rise=levels===1?f.ceiling+.24:Math.min(4.24,high/levels);
  f.clearHeight=levels===1?f.ceiling:f.rise-.24;
  if(levels===1)return;

  const start=Math.max(f.joint+8.25,8.65),end=f.depth-8.25;
  const middle=clamp(f.lane,f.lo+3.15,f.hi-3.15);
  if(f.width>=18.7 && end-start>=16.1 && (end-start-1.2)*.202>=3.04 &&
      Math.max(f.hi-middle,middle-f.lo)>13.85){
    // Soften either end of the change of grade. Both axles use this profile.
    f.rise=Math.min(f.rise,(end-start-1.2)*.202);
    f.clearHeight=f.rise-.24;
    if(!record?.service)f.service='self';
    f.incline={l:middle-2.67,r:middle+2.67,start,end,blend:1.2};
  }else{
    const half=Math.min(2.08,f.width*.5-.24);
    const a=clamp(f.lane,f.lo+half+.16,f.hi-half-.16);
    const start=Math.max(4.65,f.depth-6.85);
    if(start<8.55)f.service='self';
    f.ramp=Math.min(f.ramp,start);
    f.lift={l:a-half,r:a+half,start,end:f.depth-.2,height:0,open:1,level:0};
  }
  f.ceiling=f.rise*levels-.24;
}

// A deck is a ramp at one longitudinal strip. Ramps are vertically
// stacked so the full height of a car is available at every point.
export function rampProfile(q,b){
  const x=b-q.start,d=q.end-q.start,k=q.blend,run=d-k;
  if(x<=0)return {fraction:0,slope:0};
  if(x>=d)return {fraction:1,slope:0};
  if(x<k)return {fraction:x*x/(2*k*run),slope:x/(k*run)};
  if(d-x<k)return {fraction:1-(d-x)**2/(2*k*run),slope:(d-x)/(k*run)};
  return {fraction:(x-.5*k)/run,slope:1/run};
}
export function onPlatform(lift,a,b){
  return a>=lift.l && a<=lift.r && b>=lift.start && b<=lift.end+.04;
}
export function garageSurface(f,a,b,y,entrance){
  const q=f.incline;
  let level=levelAt(f,y),elevation,normal=flat;
  if(q && onPlatform(q,a,b)){
    const {fraction,slope}=rampProfile(q,b);
    level=clamp(Math.round(((y??f.floor)-f.floor)/f.rise-fraction),0,f.levels-2);
    const dy=slope*f.rise,n=1/Math.hypot(dy,1);
    elevation=f.floor+(level+fraction)*f.rise;
    normal={x:f.nx*dy*n,y:n,z:f.nz*dy*n};
  }else if(f.lift && onPlatform(f.lift,a,b)){
    elevation=f.floor+f.lift.height;
  }else elevation=level===0?entrance:f.floor+level*f.rise;
  // A consistent transport ID makes the wheel sampler pass its reference
  // height to both axles. Never average a wheel on P1 with a wheel on P8.
  return {kind:'parking',elevation,normal,transportId:f.deckId,level};
}

export function passageWalls(f,walls){
  const q=f.incline||f.lift;
  if(!q)return;
  for(const x of [q.l,q.r])walls.push({l:x-.09,r:x+.09,start:q.start,end:q.end});
  if(f.incline){
    walls.push({l:q.l,r:q.r,start:q.start-.1,end:q.start+.1,low:(f.levels-1.16)*f.rise});
    walls.push({l:q.l,r:q.r,start:q.end-.1,end:q.end+.1,high:f.rise*.55});
  }
}

export function deckSpaces(f){
  const q=f.incline||f.lift,spaces=[];
  const start=Math.max(f.joint,f.incline?q.start:5.9),end=f.incline?q.end:f.depth-.4;
  for(let level=0;level<f.levels;level++){
    let n=0;
    function stall(a,b,angle,side,empty){
      const label=deckName(level)+'-'+String(++n).padStart(2,'0');
      const [x,z]=roomPoint(f,a,b);
      spaces.push({a,b,x,z,y:f.floor+level*f.rise,level,angle,along:side?5.3:2.86,deep:side?2.86:5.32,
        id:'deck-'+f.id+'-'+label,garage:true,label,fill:empty?1:((f.seed+level*943+n*3721)%113)/113});
    }
    for(const sign of [-1,1]){
      const width=sign>0?f.hi-q.r:q.l-f.lo;
      if(width<11.21)continue;
      const theta=Math.atan2(-f.tx*sign,-f.tz*sign);
      const a=sign>0?f.hi-2.97:f.lo+2.97;
      for(let b=end-1.44,i=0;b>=start+1.42;b-=2.86,i++){
        stall(a,b,theta,true,i===1);
        if(width>=17.4)stall(a-sign*(width-6.1),b,theta+Math.PI,true,i===2);
      }
      // Keep a two-way aisle between the banks on a broad parcel.
      if(width>=36){
        for(let b=end-1.44;b>=start+1.42;b-=2.86){
          stall(a-sign*12.56,b,theta+Math.PI,true,false);
          stall(a-sign*17.97,b,theta,true,false);
        }
      }
    }
    // Long, single-width garages use parallel bays with an open
    // through lane alongside them. Keep the sliding lift gate clear.
    if(f.lift && !n && q.start>14.4 && f.width>6.45){
      const dir=f.lane-f.lo>f.hi-f.lane?-1:1;
      const a=dir<0?f.lo+1.51:f.hi-1.51;
      if(Math.abs(a-f.lane)>2.42)for(let b=start+3.45,i=0;b<q.start-3.91;b+=6.68,i++){
        stall(a,b,Math.atan2(-f.nx+f.tx*(f.skew||0),-f.nz+f.tz*(f.skew||0)),false,i===0);
        const s=spaces.at(-1);
        s.parallel=true;s.deep=6.52;s.along=2.52;
      }
    }
    // Enough room for a straight-in pocket next to the elevator.
    if(f.lift && !n)for(const sign of [-1,1]){
      const edge=sign>0?f.hi:f.lo,inner=sign>0?q.r:q.l;
      if((edge-inner)*sign>3.36)
        stall(edge-sign*1.75,f.depth-3.16,Math.atan2(f.nx,f.nz),false,true);
    }
    if(f.lift && !n && level>0 && q.start>=5.86 && !f.joint)
      stall((q.l+q.r)/2,3,Math.atan2(-f.nx+f.tx*(f.skew||0),-f.nz+f.tz*(f.skew||0)),false,true);
  }
  return spaces;
}
