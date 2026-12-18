import {DOORS,PLATFORM_EDGE,TRAIN_X,atTrackLadder,platformTrainOffset,trainSpans} from './subway-service.js';
import {worldPoint} from './subway-space.js';

function freeLip(j,z){
  return z>=2.28 && z<=39.88 && !trainSpans(z,platformTrainOffset(j)) &&
    j.platformClear(PLATFORM_EDGE+.22,z,.08) && j.platformClear(PLATFORM_EDGE+.73,z,.16);
}

function trackExit(j){
  // The platform itself is within reach. A busy landing only calls for
  // a short walk along the edge, never a trip to the far end of the line.
  const z=Math.max(2.34,Math.min(39.8,j.z));
  if(freeLip(j,z))return {x:PLATFORM_EDGE+.65,z};
  // Check each side of the crowd. Take the first reachable shoulder.
  for(let i=1;i<=24;i++)for(const side of [-1,1]){
    const next=z+i*.36*side;
    if(freeLip(j,next))return {x:PLATFORM_EDGE-.52,z:next};
  }
  return null;
}

export function catchPlatform(j,p,frame,dx,automatic){
  if(!j.onTrack || !p.grounded || p.move || p.reaction || dx<=0 || j.x<PLATFORM_EDGE-.51)return false;
  const z=Math.max(2.34,Math.min(39.8,j.z));
  if(!freeLip(j,z))return false;
  const ladder=atTrackLadder(j.z);
  if(!ladder && !automatic && Math.sin(p.angle-frame.angle)<.68)return false;
  const from={x:p.x,y:p.y,z:p.z},grip=worldPoint(frame,PLATFORM_EDGE+.034,0,z);
  const to=worldPoint(frame,PLATFORM_EDGE+.73,0,z);
  p.move={kind:'climb',platformPull:true,t:0,T:ladder?.86:1.14,from,grip,to};
  p.angle=frame.angle+Math.PI/2;
  p.speed=p.velocityX=p.velocityZ=p.vy=0;
  return true;
}

// Only the platform needs a route around benches and moving passengers.
// The passage and the train already have continuous local coordinates.
const step=.32;
export function exitPath(j){
  // Let a shoulder already brushing a passenger move clear. Give the
  // rest of the path enough room for braking and rounding the corners.
  const open=(x,z)=>{
    const pad=Math.min(.14,Math.hypot(x-j.x,z-j.z)*.44);
    return x>=PLATFORM_EDGE+pad && x<=3.1 && z>=2 && z<=40 && j.platformClear(x,z,pad);
  };
  const traversable=(a,b)=>{
    const n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.12));
    for(let i=1;i<=n;i++)if(!open(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;
    return true;
  };
  const goal={x:0,z:2};
  if(traversable(j,goal))return [goal];
  const queue=[{x:j.x,z:j.z,ix:0,iz:0}],seen=new Set([0]);
  // Flood toward the stair opening on demand. The width is below 32
  // cells, including both edges, so each row has its own index range.
  for(let head=0;head<queue.length;head++){
    const p=queue[head];
    if(p.z<2.5 && Math.abs(p.x)<1 && traversable(p,goal)){
      const path=[goal];
      for(let prev=p;prev;prev=prev.parent){
        if(prev.parent && !traversable(prev.parent,path[0]))path.unshift(prev);
      }
      return path;
    }
    for(const [dx,dz] of [[0,-1],[1,-1],[-1,-1],[1,0],[-1,0],[0,1]]){
      const ix=p.ix+dx,iz=p.iz+dz,key=iz*32+ix;
      if(seen.has(key))continue;
      const next={x:j.x+ix*step,z:j.z+iz*step,ix,iz,parent:p};
      if(!traversable(p,next))continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return [];
}

export function streetGuide(j){
  let platformOnly=false;
  let active=false,route=null,door=null,progress=0,last=null;
  function stop(){
    active=platformOnly=false;route=door=last=null;progress=0;
  }
  function start(toPlatform=false){
    stop();active=true;platformOnly=toPlatform;
    if(j.aboard){
      door=DOORS.filter(z=>z>=2 && z<=40)
        .reduce((a,b)=>Math.abs(a-j.z)<Math.abs(b-j.z)?a:b);
    }
  }
  function destination(dt,passing){
    if(j.aboard){
      // Walk along the aisle first and wait inside the door. The normal
      // door contact and alighting rules still apply at the next stop.
      if(Math.abs(j.z-door)>.24)return {x:TRAIN_X,z:door};
      return {x:j.doorsOpen?PLATFORM_EDGE+.7:TRAIN_X+.5,z:door};
    }
    if(passing || j.z<2)return {x:0,z:j.z-1.8};
    if(j.onTrack)return trackExit(j);
    if(!last || Math.hypot(last.x-j.x,last.z-j.z)>.12){
      last={x:j.x,z:j.z};progress=0;
    }else if((progress+=dt)>.55){
      // Boarding riders may have come to a stop across the old route.
      route=null;progress=0;
    }
    route??=exitPath(j);
    while(route.length && Math.hypot(route[0].x-j.x,route[0].z-j.z)<.22)route.shift();
    return route[0] || (Math.abs(j.x)<1 && j.z<2.5?{x:0,z:1}:null);
  }
  function steer(input,dt,angle,passing){
    if(!active)return input;
    if(input.jump || Math.hypot(input.moveX||0,input.moveZ||0)>.15){stop();return input;}
    const to=destination(dt,passing);
    if(!to)return input;
    const dx=to.x-j.x,dz=to.z-j.z;
    const scale=1/Math.max(j.aboard?.48:.32,Math.hypot(dx,dz));
    const c=Math.cos(angle),s=Math.sin(angle);
    return {...input,moveX:(dx*c+dz*s)*scale,moveZ:(dz*c-dx*s)*scale,run:false,jog:false};
  }
  return {get active(){return active;},get platformOnly(){return platformOnly;},start,stop,steer};
}
