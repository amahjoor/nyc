// The station's local +Z points from the sidewalk into its fare hall.
// The street mesh owns the first flight. The second flight gives trains
// enough clearance below the pavement (or above it on a viaduct).
import {stairFlight} from './stair-flight.js';
import { TRAIN_X, RAMP_FRACTION } from './subway-service.js';

export const LIFT_TRAVEL=3.2;
export const JOIN=-21, HALL=-14, LANDING=2.24, FLIGHT=2.8;
export const STAIR_START=-4, STAIR_COUNT=14, STAIR_DEPTH=.42;
export const STAIR_END=STAIR_START+STAIR_COUNT*STAIR_DEPTH;
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
export const turnBetween=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
// Reserve street clearance for the mezzanine and approach footbridges.
export const RAISED_LEVEL=10.35;
export const raisedStation=structure=>['Elevated','Viaduct','Embankment'].includes(structure);

export function stationFrame(portal){
  const {x,z,angle,y,open,kind}=portal;
  const sign=open?1:-1, end=kind===0?2.15:.55;
  const distance=end-JOIN;
  return {x:x+Math.sin(angle)*distance,z:z+Math.cos(angle)*distance,angle,
    y:y+sign*((kind===0?(open?1.98:1.94):LIFT_TRAVEL)+FLIGHT+LANDING)+(portal.grade||0)*end,
    portal,open};
}

// JOIN..HALL is a normalised interval, even for a passage a block
// long. Transform both ends of a step so only the part inside the
// passage is scaled when the player crosses a threshold.
export function passageStep(z,dz,length){
  if((z<=JOIN && z+dz<=JOIN) || (z>=HALL && z+dz>=HALL) || length<.001)return dz;
  const d=z<JOIN?z-JOIN:z>HALL?length+z-HALL:(z-JOIN)*length/(HALL-JOIN);
  const next=d+dz;
  return (next<0?JOIN+next:next>length?HALL+next-length:JOIN+next*(HALL-JOIN)/length)-z;
}

export function platformFlight(frame,z){
  return stairFlight((z-STAIR_START)/STAIR_DEPTH-.5,STAIR_DEPTH,
    (frame.belowGrade?-1:1)*LANDING/STAIR_COUNT,STAIR_COUNT,frame.angle);
}

export function localFloor(z,open){
  const sign=open?1:-1;
  if(z<HALL)return -sign*(LANDING+FLIGHT*(1-clamp(Math.floor((z-JOIN)/.5)/14,0,1)));
  const pass=clamp(Math.floor((z-STAIR_START)/STAIR_DEPTH),0,STAIR_COUNT);
  return -sign*(STAIR_COUNT-pass)*(LANDING/STAIR_COUNT);
}

export function worldPoint(frame,x,y,z){
  const s=Math.sin(frame.angle),c=Math.cos(frame.angle);
  return {x:frame.x+c*x+s*z,y:frame.y+y,z:frame.z-s*x+c*z};
}
export function localPoint(frame,p){
  const dx=p.x-frame.x,dz=p.z-frame.z,s=Math.sin(frame.angle),c=Math.cos(frame.angle);
  return {x:dx*c-dz*s,z:dx*s+dz*c};
}

// The middle car stops on the mapped track. The entrance gets its own frame:
// a sidewalk kerb can face across the tracks or be on another block.
const BERTH_Z=12;
export function railFrame(x,y,z,angle){
  const s=Math.sin(angle),c=Math.cos(angle);
  return {x:x-TRAIN_X*c-BERTH_Z*s,y,z:z+TRAIN_X*s-BERTH_Z*c,angle};
}
export function platformAt(platform,portal,height){
  const open=platform.structure!=='Subway';
  const belowGrade=!open || platform.structure==='Open Cut';
  const elevation=belowGrade?(open?-6.4:-10):raisedStation(platform.structure)?RAISED_LEVEL:1.1;
  return {...railFrame(platform.x,height+elevation,platform.z,platform.angle),portal,open,belowGrade,platform};
}

function lengths(points){
  const dist=[0];
  for(let i=1;i<points.length;i++)dist.push(dist[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
  return dist;
}
function interval(dist,d){
  let lo=0,hi=dist.length-1;
  while(lo+1<hi){const mid=(lo+hi)>>1;if(dist[mid]<=d)lo=mid;else hi=mid;}
  return lo;
}

// A real distance along the paid or unpaid passage is used by both the floor
// mesh and walking. Its entrances meet their respective floors and headings.
export function passage(from,to){
  const points=[],span=Math.hypot(to.x-from.x,to.z-from.z);
  const handle=clamp(span*.35,3,18), count=Math.max(12,Math.ceil(span/3));
  const ax=from.x+Math.sin(from.angle)*handle,az=from.z+Math.cos(from.angle)*handle;
  const bx=to.x-Math.sin(to.angle)*handle,bz=to.z-Math.cos(to.angle)*handle;
  for(let i=0;i<=count;i++){
    const t=i/count,u=1-t;
    const x=u**3*from.x+3*u*u*t*ax+3*u*t*t*bx+t**3*to.x;
    const z=u**3*from.z+3*u*u*t*az+3*u*t*t*bz+t**3*to.z;
    const angle=Math.atan2(u*u*(ax-from.x)+2*u*t*(bx-ax)+t*t*(to.x-bx),
      u*u*(az-from.z)+2*u*t*(bz-az)+t*t*(to.z-bz));
    points.push({x,z,angle});
  }
  const dist=lengths(points),length=dist.at(-1);
  for(let i=0;i<points.length;i++)points[i].y=from.y+(to.y-from.y)*dist[i]/(length||1);
  return walkway(points,dist);
}

function walkway(points,dist=lengths(points)){
  const length=dist.at(-1),flights=[];
  for(let i=1;i<points.length;i++){
    if(!points[i].riser)continue;
    const start=i-1;
    while(points[i+1]?.riser)i++;
    const count=i-start;
    flights.push({d:dist[start],count,angle:points[start].angle,
      run:(dist[i]-dist[start])/count,rise:(points[i].y-points[start].y)/count});
  }
  return {points,length,stairs(d){
    for(const f of flights){
      const stair=stairFlight((d-f.d)/f.run,f.run,f.rise,f.count,f.angle);
      if(stair)return stair;
    }
    return null;
  },at(d){
    d=clamp(d,0,length);
    const i=interval(dist,d),f=(d-dist[i])/(dist[i+1]-dist[i]||1),a=points[i],b=points[i+1];
    const width=(a.width??1.45)+((b.width??1.45)-(a.width??1.45))*f;
    const clearance=(a.clearance??2.52)+((b.clearance??2.52)-(a.clearance??2.52))*f;
    const y=b.riser?(f<.5?a.y:b.y):a.y+(b.y-a.y)*f;
    return {x:a.x+(b.x-a.x)*f,y,z:a.z+(b.z-a.z)*f,angle:a.angle+turnBetween(a.angle,b.angle)*f,width,clearance};
  },containsEye(eye,d){
    let min=Infinity,nearest=d;
    for(let i=interval(dist,Math.max(0,d-4));i<points.length-1 && dist[i]<d+4;i++){
      const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z;
      const f=clamp(((eye.x-a.x)*dx+(eye.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
      const off=(eye.x-a.x-f*dx)**2+(eye.z-a.z-f*dz)**2;
      if(off<min){min=off;nearest=dist[i]+f*(dist[i+1]-dist[i]);}
    }
    const section=this.at(nearest);
    return min<(section.width-.12)**2 && eye.y<section.y+section.clearance-.09 && eye.y>section.y+.09;
  }};
}

// Connect skew entrances with the shortest forward tangent between two
// circular landings. A single cubic can double back at a narrow U-turn,
// putting one railing through the other. Both arcs exceed the path width.
function roundLink(a,b,width,points){
  const radius=2.08,tau=Math.PI*2;
  const sweep=delta=>{
    const d=(delta%tau+tau)%tau;
    return d>tau-1e-6?0:d;
  };
  const centre=(p,dir)=>({x:p.x+dir*radius*Math.cos(p.angle),z:p.z-dir*radius*Math.sin(p.angle)});
  let best;
  for(const u of [-1,1])for(const v of [-1,1]){
    const c=centre(a,u),d=centre(b,v);
    const dx=d.x-c.x,dz=d.z-c.z,r=Math.hypot(dx,dz),offset=(v-u)*radius;
    if(r<Math.abs(offset))continue;
    const tangent=r<1e-6?a.angle:Math.atan2(dx,dz)-Math.asin(offset/r);
    const first=sweep((tangent-a.angle)*u),second=sweep((b.angle-tangent)*v);
    const straight=Math.sqrt(Math.max(0,r*r-offset*offset));
    const length=(first+second)*radius+straight;
    if(!best || length<best.length)best={length,c,d,u,v,first,second,straight,tangent};
  }
  const arc=(p,dir,start,radians)=>{
    const n=Math.ceil(radians/(Math.PI/16));
    for(let i=1;i<=n;i++){
      const angle=start+dir*radians*i/n;
      points.push({x:p.x-dir*radius*Math.cos(angle),z:p.z+dir*radius*Math.sin(angle),y:a.y,angle,width});
    }
  };
  const {c,d,u,v,first,second,straight,tangent}=best;
  arc(c,u,a.angle,first);
  if(straight>1e-5)points.push({x:d.x-v*radius*Math.cos(tangent),z:d.z+v*radius*Math.sin(tangent),y:b.y,angle:tangent,width});
  arc(d,v,tangent,second);
  points[points.length-1]=b;
}

const WALK_WIDTH=1.019;
function advance(p,d,y=p.y,width=WALK_WIDTH){
  return {x:p.x+Math.sin(p.angle)*d,z:p.z+Math.cos(p.angle)*d,angle:p.angle,y,width};
}
function flight(points,a,b,count){
  const rise=(b.y-a.y)/count;
  for(let i=1;i<=count;i++){
    const f=i/count;
    points.push({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,angle:a.angle,y:a.y+rise*i,
      width:a.width+(b.width-a.width)*f,riser:true});
  }
}

function entryLanding(portal){
  const entry=stationFrame(portal);
  return {...worldPoint(entry,0,localFloor(JOIN,entry.open),JOIN),angle:entry.angle};
}

// An elevated concourse hangs below the running gear. Street flights
// approach from both kerbs. Keep the same structure above the street
// when another of its entrances becomes the active walking route.
function elevatedPassage(from,to,dock,heightAt){
  const size=WALK_WIDTH,radius=1.768;
  const level=to.y-2.98;
  const top=advance(to,-.608,to.y,1.34),base=advance(top,-18*.318,level,size);
  const turn=HALL-.608-18*.318-radius-.35;
  const deck=(x,z,angle,y=level)=>({...worldPoint(dock,x,y-dock.y,z),width:size,angle:dock.angle+angle});
  function landingY(z){
    const p=deck(TRAIN_X,z,0);
    const delta=heightAt(p.x,p.z)-(dock.y-RAISED_LEVEL);
    const range=Math.max(0,z-turn-radius)*.063;
    return level+clamp(delta,-range,range);
  }
  function approach(start){
    const a=advance(start,.48,start.y,.766);
    const straight=Math.cos(start.angle-dock.angle)>0?1:-1;
    const height=landingY(localPoint(dock,advance(a,6)).z+straight*radius);
    const n=clamp(Math.round(Math.abs(height-a.y)/.168),1,36);
    const b=advance(a,n*.318,height,.847),c=advance(b,.81,height);
    const points=[{...start,width:.72},a];
    flight(points,a,b,n);points.push(c);
    const {x,z}=localPoint(dock,c),cross=z+straight*radius;
    // Isolated or sharply skewed stairs get their own rounded approach.
    if(Math.abs(x-TRAIN_X)<2*radius+.18 || cross<turn+2*radius+1 ||
       Math.abs(Math.cos(start.angle-dock.angle))<.955)return {points,c};
    const dir=Math.sign(TRAIN_X-x);
    for(let i=1;i<=8;i++){
      const t=i*Math.PI/16;
      points.push(deck(x+dir*radius*(1-Math.cos(t)),z+straight*radius*Math.sin(t),
        dir*(straight>0?t:Math.PI-t),height));
    }
    points.push(deck(TRAIN_X-dir*radius,cross,dir*Math.PI/2,height));
    return {points,c,cross,dir,height};
  }
  const active=approach(from),points=active.points.slice();
  if(!active.dir){
    roundLink(active.c,base,size,points);
    flight(points,base,top,18);points.push({...to,width:1.432});
    const path=walkway(points);path.raised=true;
    return path;
  }

  const arms=[active];
  for(const p of dock.portal.approaches||[]){
    if(p.x===dock.portal.x && p.z===dock.portal.z)continue;
    const arm=approach(entryLanding(p));
    if(arm.dir && !arms.some(a=>a.dir===arm.dir && Math.abs(a.cross-arm.cross)<size*2.15))arms.push(arm);
  }
  const {height,dir,cross}=active;
  for(let i=1;i<=8;i++){
    const t=i*Math.PI/16;
    points.push(deck(TRAIN_X-dir*radius*(1-Math.sin(t)),cross-radius*(1-Math.cos(t)),
      dir*(Math.PI/2+t),height));
  }
  const levels=arms.slice().sort((a,b)=>a.cross-b.cross || a.dir-b.dir);
  const trunkStart=turn+radius;
  const atLevel=z=>{
    let previous=trunkStart,y=level;
    for(const a of levels){
      if(z<=a.cross+size)return y+(a.height-y)*clamp((z-previous)/Math.max(.01,a.cross-size-previous),0,1);
      previous=a.cross+size;y=a.height;
    }
    return y;
  };
  const trunk=z=>deck(TRAIN_X,z,Math.PI,atLevel(z));
  const cuts=[...new Set(arms.flatMap(a=>[a.cross+size,a.cross-size]))].sort((a,b)=>b-a);
  const spine=[];
  for(const z of cuts){
    const p=trunk(z);
    if(spine.length){
      const mid=(spine.at(-1).along+z)*.5;
      for(const arm of arms)if(Math.abs(arm.cross-mid)<size)p[arm.dir===1?'openR':'openL']=true;
    }
    p.along=z;spine.push(p);
    if(z<cross-radius-.025)points.push(p);
  }

  // The final return is on the platform side of the street. The camera
  // and feet follow quarter circles even where two approaches meet.
  const last=[];
  for(let i=0;i<=8;i++){
    const t=i*Math.PI/16;
    last.push(deck(TRAIN_X+radius*(1-Math.cos(t)),turn+radius*(1-Math.sin(t)),Math.PI-t));
  }
  for(let i=0;i<=8;i++){
    const t=i*Math.PI/16;
    last.push(deck(-radius*(1-Math.sin(t)),turn+radius*(1-Math.cos(t)),Math.PI/2-t));
  }
  last.push(base);
  flight(last,base,top,18);
  last.push({...to,width:1.432});
  points.push(...last);
  const path=walkway(points);path.raised=true;
  path.sections=levels.map(a=>[...a.points,deck(TRAIN_X-a.dir*size,a.cross,a.dir*Math.PI/2,a.height)]);
  path.sections.push([...spine,...last]);
  return path;
}

export function streetPassage(portal,dock,heightAt=()=>portal.y,tracks){
  const from=entryLanding(portal);
  const to={...worldPoint(dock,0,localFloor(HALL,!dock.belowGrade),HALL),angle:dock.angle};
  if(portal.open && !dock.belowGrade){
    const path=elevatedPassage(from,to,dock,heightAt);
    if(path.sections && tracks)path.hangers=tracks.hangers(path.sections.at(-1),heightAt);
    return path;
  }
  const path=passage(from,to);
  for(const [i,p] of path.points.entries()){
    const d=Math.hypot(p.x-path.points[0].x,p.z-path.points[0].z);
    p.width=.72+.73*clamp(d/5,0,1);
    if(portal.open || !dock.belowGrade)continue;
    const sideX=Math.cos(p.angle)*p.width,sideZ=-Math.sin(p.angle)*p.width;
    const pavement=Math.min(heightAt(p.x+sideX,p.z+sideZ),heightAt(p.x-sideX,p.z-sideZ));
    if(i>0 && i<path.points.length-1)p.y=Math.min(p.y,pavement-2.66);
    p.clearance=Math.min(2.52,pavement-p.y-.09);
  }
  return path;
}

// Each pattern carries directed segments from its own scheduled GTFS shape.
// Sample by chainage, using a car-length chord to smooth the yaw on bends.
export function railPath(flat,start,end){
  const points=[];
  for(let i=0;i<flat.length;i+=2)points.push({x:flat[i],z:flat[i+1]});
  const dist=lengths(points),length=dist.at(-1);
  function at(d){
    d=clamp(d,0,length);
    const i=interval(dist,d),f=(d-dist[i])/(dist[i+1]-dist[i]||1);
    const a=points[i],b=points[i+1];
    // A pair of direction-specific GTFS shapes can end on opposite ends of
    // the same platform. Join that short difference inside the station.
    const span=Math.min(length*.45,120),w0=Math.max(0,1-d/span),w1=Math.max(0,1-(length-d)/span);
    return {x:a.x+(b.x-a.x)*f+(start.x-points[0].x)*w0+(end.x-points.at(-1).x)*w1,
      z:a.z+(b.z-a.z)*f+(start.z-points[0].z)*w0+(end.z-points.at(-1).z)*w1};
  }
  return {at,length};
}

export function trainLeg(table,pattern,index,from,to){
  const start=worldPoint(from,TRAIN_X,0,BERTH_Z),end=worldPoint(to,TRAIN_X,0,BERTH_Z);
  const {at,length}=railPath(table.tracks[pattern.tracks[index]],start,end);
  const reverse=pattern.direction===1;
  return t=>{
    const ramp=RAMP_FRACTION;
    const f=t<ramp?t*t/(2*ramp*(1-ramp)):t>1-ramp?1-(1-t)**2/(2*ramp*(1-ramp)):(t-ramp/2)/(1-ramp);
    const d=length*f,p=at(d),a=at(d-9),b=at(d+9);
    let angle=Math.atan2(b.x-a.x,b.z-a.z)+(reverse?Math.PI:0);
    const berth=Math.min(22,length/2);
    if(d<berth)angle+=turnBetween(angle,from.angle)*(1-d/berth);
    else if(length-d<berth)angle+=turnBetween(angle,to.angle)*(1-(length-d)/berth);
    return {...railFrame(p.x,from.y+(to.y-from.y)*f,p.z,angle),distance:d};
  };
}

export function cabinCamera(j,frame,yaw,pitch,eye){
  const a=yaw-frame.angle,s=Math.sin(a),c=Math.cos(a);
  const centre=Math.round((j.z-12)/20)*20+12;
  // Slide the eye along the aisle when an orbit hits a side wall. Pulling the
  // camera straight into the character's head makes a sideways view unusable.
  const x=clamp(j.x-s*2.45,TRAIN_X-1.19,TRAIN_X+1.19);
  let z=clamp(j.z-c*2.45,centre-9.44,centre+9.44);
  if(Math.hypot(x-j.x,z-j.z)<.85){
    const side=Math.abs(c)>.08?-Math.sign(c):j.z<centre?-1:1;
    z=clamp(j.z+side*1.05,centre-9.44,centre+9.44);
    if(Math.abs(z-j.z)<.5)z=j.z-side*.95;
  }
  return worldPoint(frame,x,Math.min(2.37,eye-frame.y+.22+Math.sin(pitch)*.38),z);
}
