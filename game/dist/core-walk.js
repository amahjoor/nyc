import {walkAisle,AISLE_RADIUS} from './room.js';
import {stairFlight} from './stair-flight.js';
import {GRAND,HELIX,CUBE} from './core-layout.js';

const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const up=(u,count)=>clamp(Math.floor(u+.5),0,count);
const angle=(r,x,z)=>Math.atan2(r.tx*x-r.nx*z,r.tz*x-r.nz*z);
const steps=(p,start,end,n)=>(p-start)*n/(end-start)+.5;

export function coreLevel(room,at=room){
  const {design,gallery}=room.core;
  if(design==='terminal'){
    const {start,end,count,rise}=GRAND;
    return rise*(up(steps(at.a,start,end,count),count)/count-1);
  }
  if(design==='cube'){
    if(room.arc!=null)return HELIX.rise*(1-up(room.arc*HELIX.count/HELIX.sweep+.5,HELIX.count)/HELIX.count);
    return room.downstairs?0:HELIX.rise;
  }
  if(!gallery)return 0;
  const {start,end,count,rise}=gallery;
  return rise*((room.deck||0)+(room.onFlight?up(steps(at.b,start,end,count),count)/count:0));
}

export function coreFlight(room){
  if(!room?.core)return null;
  const {design,gallery}=room.core;
  if(design==='terminal'){
    const {start,end,count,rise,half,b}=GRAND;
    if(Math.abs(room.b-b)>half)return null;
    return stairFlight(steps(room.a,start,end,count),(end-start)/count,rise/count,count,angle(room,1,0));
  }
  if(room.arc!=null){
    const {r,count,sweep,rise}=HELIX;
    return stairFlight(room.arc*count/sweep+.5,r*sweep/count,-rise/count,count,angle(room,Math.sin(room.arc),Math.cos(room.arc)));
  }
  if(room.onFlight && gallery){
    const {start,end,count,rise}=gallery;
    return stairFlight(steps(room.b,start,end,count),(end-start)/count,rise/count,count,angle(room,0,1));
  }
  return null;
}

export function coreStreetLevel(room){
  if(room.core?.design==='cube')return !room.downstairs && room.arc==null;
  return !room.deck && !room.onFlight;
}

// Resolve along the treads rather than steering toward a succession of
// invisible waypoints. Reversing mid-flight works with the same controller.
function spiral(room,at,da,db){
  const f=HELIX,x=at.a-f.a,z=at.b-f.b,margin=f.half-AISLE_RADIUS;
  if(room.arc==null){
    if(!room.downstairs && x<0 && Math.abs(-x-f.r)<margin+.12 && z<=0 && z+db>0)room.arc=0;
    else if(room.downstairs && z<0 && Math.abs(-z-f.r)<margin+.12 && x<=0 && x+da>0)room.arc=f.sweep;
  }
  if(room.arc!=null){
    const t=room.arc,s=Math.sin(t),c=Math.cos(t);
    const radius=clamp(Math.hypot(x,z)-da*c+db*s,f.r-margin,f.r+margin);
    const arc=t+(da*s+db*c)/radius;
    room.cameraTurn=(room.cameraTurn||0)+t-clamp(arc,0,f.sweep);
    if(arc<0 || arc>f.sweep){
      room.arc=null;room.downstairs=arc>0;
      return arc<0?{a:f.a-radius,b:f.b+arc*radius}:{a:f.a-(arc-f.sweep)*radius,b:f.b-radius};
    }
    room.arc=arc;
    return {a:f.a-radius*Math.cos(arc),b:f.b+radius*Math.sin(arc)};
  }
  const h=CUBE/2-AISLE_RADIUS;
  const moved=room.downstairs
    ? walkAisle(room.core.lower,at.a,at.b,da,db)
    : {a:clamp(at.a+da,-h,h),b:clamp(at.b+db,AISLE_RADIUS,CUBE-AISLE_RADIUS)};
  const dx=moved.a-f.a,dz=moved.b-f.b;
  const limit=f.r+f.half+AISLE_RADIUS;
  // A gap on the near side leads into each landing. At the bottom the
  // higher steps clear the player's head, leaving a way under the spiral.
  if(room.downstairs && dz>-.68){
    const r=Math.hypot(dx,dz)||.001,k=Math.max(1,1.47/r);
    return {a:f.a+dx*k,b:f.b+dz*k};
  }
  if(dx<0 && dz<=0){
    const r=Math.hypot(dx,dz)||.001,k=Math.max(1,1.47/r);
    return {a:f.a+dx*k,b:f.b+dz*k};
  }
  // The opening only spans the stair. Slide along the landing's rail
  // when approaching it from beside the glass elevator.
  if(x<0 && z<=0 && Math.hypot(x,z)<limit){
    if(dx>=0)return {a:at.a,b:moved.b};
    if(dz>0)return {a:moved.a,b:at.b};
  }
  const r=Math.hypot(dx,dz)||.001,k=Math.max(1,limit/r);
  return {a:f.a+dx*k,b:f.b+dz*k};
}

function galleryWalk(room,at,da,db){
  const g=room.core.gallery,x=g.a||0;
  let deck=room.deck||0;
  const lane=g.half-AISLE_RADIUS-.05,inside=Math.abs(at.a-x)<=lane+1e-6;
  if(!room.onFlight && inside){
    if(deck>0 && at.b>=g.end && at.b+db<g.end){
      room.deck=--deck;
      room.onFlight=true;
    }else if(deck<(g.levels||1) && at.b<=g.start && at.b+db>g.start)room.onFlight=true;
  }
  if(room.onFlight){
    const a=clamp(at.a+da,x-lane,x+lane),b=at.b+db;
    if(b<g.start || b>g.end){
      room.deck=deck+(b>g.end?1:0);
      room.onFlight=false;
    }
    return {a,b};
  }
  const shape=deck?room.core.balcony:room;
  const moved=walkAisle(shape,at.a,at.b,da,db);
  if(Math.abs(moved.a-x)<g.half+AISLE_RADIUS && moved.b>g.start && moved.b<g.end)
    moved.b=at.b>=g.end?g.end:g.start;
  return moved;
}

export function walkCore(room,at,da,db){
  if(room.core.design==='cube')return spiral(room,at,da,db);
  if(room.core.gallery)return galleryWalk(room,at,da,db);
  return walkAisle(room,at.a,at.b,da,db);
}
