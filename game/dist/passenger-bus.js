import { projectStops } from './transit-network.js';
import { localPoint, worldPoint, turnBetween, clamp } from './subway-space.js';
import { FARE } from './subway-service.js';
import { payFor } from './money.js';

export const BUS_HALF_WIDTH=1.28, BUS_HALF_LENGTH=6, BUS_FRONT_DOOR=4, BUS_REAR_DOOR=-1.8, BUS_FLOOR=.36;
export const BUS_DOOR_SECONDS=.65;
const WIDTH=BUS_HALF_WIDTH, FRONT=BUS_FRONT_DOOR, REAR=BUS_REAR_DOOR, DWELL=11, WEEK=7*86400;
const inDoor=(z,door)=>Math.abs(z-door)<.43;
export const busClock=(now,base)=>now+Math.round((base-now)/WEEK)*WEEK;

export function busFare(route){
  if(/^Q70(?:-SBS)?$/i.test(route))return 0;
  return /^(?:BxM|BM|QM|SIM|X)\d/i.test(route)?7.25:FARE;
}

export function createScheduledBus(network,service,{kerb,heightAt,model}){
  const {pattern,k,offsets,base}=service, points=pattern.shape.points;
  const {along,distances}=projectStops(network,pattern);
  const stops=pattern.stops.map(id=>network.stops[id]),last=stops.length-1;
  const dwell=new Map(service.dwells);
  // GTFS often gives an identical arrival and departure. Fit the open-door
  // interval before departure. Preserve the published times where possible.
  const arrivals=[],departures=[];
  for(let i=0;i<=last;i++){
    const scheduled=base+offsets[i],scheduledDwell=dwell.get(i)||0;
    const earliest=i?departures[i-1]+Math.max(2,(along[i]-along[i-1])/15): -Infinity;
    arrivals[i]=Math.max(earliest,scheduled-Math.max(0,DWELL-scheduledDwell));
    departures[i]=Math.max(scheduled+scheduledDwell,arrivals[i]+DWELL);
  }
  function shapePoint(d){
    let lo=0,hi=distances.length-1;
    while(lo+1<hi){const mid=(lo+hi)>>1;if(distances[mid]<=d)lo=mid;else hi=mid;}
    const t=clamp((d-distances[lo])/(distances[hi]-distances[lo]||1),0,1);
    return {x:points[lo][0]+(points[hi][0]-points[lo][0])*t,z:points[lo][1]+(points[hi][1]-points[lo][1])*t};
  }
  function routeFrame(d){
    const p=shapePoint(d),a=shapePoint(d-3),b=shapePoint(d+3);
    const angle=Math.atan2(b.x-a.x,b.z-a.z);
    // GTFS shapes commonly trace the road centre. Stay in the right lane.
    return {x:p.x-1.65*Math.cos(angle),z:p.z+1.65*Math.sin(angle),angle};
  }
  const docks=new Map();
  function dock(i){
    const stop=stops[i],onRoute=routeFrame(along[i]);
    if(docks.has(i))return docks.get(i);
    const edge=kerb(stop.x,stop.z,onRoute.angle);
    const curbAngle=edge?Math.atan2(-edge.nz,edge.nx):onRoute.angle;
    // A nearby corner can supply the opposite curb. Keep the surveyed route
    // heading if its curb normal would make this bus drive against traffic.
    const aligned=edge && Math.abs(turnBetween(onRoute.angle,curbAngle))<Math.PI*.34;
    const angle=aligned?curbAngle:onRoute.angle,c=Math.cos(angle),s=Math.sin(angle);
    const frame={angle,x:(aligned?edge.x:stop.x)+1.44*c-FRONT*s,z:(aligned?edge.z:stop.z)-1.44*s-FRONT*c};
    if(aligned)docks.set(i,frame);
    return frame;
  }
  function interpolate(i,t){
    const span=along[i+1]-along[i],distance=along[i]+span*t;
    const point=routeFrame(distance);
    // Ease off the curb and back into the berth over the last bus lengths.
    for(const [index,weight] of [[i,1-t],[i+1,t]]){
      const w=clamp(1-(1-weight)*Math.max(2,span/22),0,1);
      if(!w)continue;
      const berth=dock(index),onRoute=routeFrame(along[index]);
      point.x+=(berth.x-onRoute.x)*w;point.z+=(berth.z-onRoute.z)*w;
      point.angle+=turnBetween(point.angle,berth.angle)*w;
    }
    return point;
  }
  const bus={model,service,stops,arrivals,departures,index:k,frame:null,door:0,requested:false,
    fare:busFare(pattern.line.name),allDoors:pattern.line.name.endsWith('-SBS'),
    frameAtStop(i){
      const frame=dock(i);
      return {...frame,y:heightAt(frame.x,frame.z)};
    },
    update(clock,occupied=false){
      const now=busClock(clock,base);
      this.finished=now>departures[last]+2 && !occupied;
      let i=clamp(this.index,0,last);
      while(i>0 && now<arrivals[i])i--;
      while(i<last && now>=arrivals[i+1])i++;
      if(this.requested && i>=this.requestIndex){this.requested=false;this.requestIndex=undefined;}
      this.index=i;
      const terminal=i===last, start=arrivals[i],end=departures[i];
      this.docked=now>=start && (now<=end || terminal && occupied);
      let frame;
      if(i===0 && now<start){
        frame=dock(i);
        const d=Math.min(80,(start-now)**2*.35);
        frame={...frame,x:frame.x-d*Math.sin(frame.angle),z:frame.z-d*Math.cos(frame.angle)};
      }else if(this.docked || terminal)frame=dock(i);
      else{
        const f=clamp((now-end)/(arrivals[i+1]-end||1),0,1);
        // Short acceleration and braking ramps meet the scheduled call at rest.
        const ramp=.12;
        const t=f<ramp?f*f/(2*ramp*(1-ramp)):f>1-ramp?1-(1-f)**2/(2*ramp*(1-ramp)):(f-ramp/2)/(1-ramp);
        frame=interpolate(i,t);
      }
      this.door=this.docked?clamp(Math.min(now-start,terminal&&occupied?1:end-now)/BUS_DOOR_SECONDS,0,1):0;
      this.frame={...frame,y:heightAt(frame.x,frame.z)};
      this.canBoard=this.door>=.98 && !terminal && !pattern.noBoard.has(i);
      this.canExit=this.door>=.98 && !pattern.noExit.has(i);
      this.next=stops[Math.min(i+1,last)];
    },
    draw(){
      const {root}=this.model,{frame}=this;
      root.position.set(frame.x,frame.y,frame.z);root.rotation.y=frame.angle;
      this.model.update({route:pattern.line.name,headsign:pattern.head,nextStop:this.docked?stops[this.index].name:this.next.name,atStop:this.docked,requested:this.requested,door:this.door});
    }};
  return bus;
}

export function busStreetContact(bus,p,previous,allowBoard=true){
  if(!bus.frame || Math.abs(p.y-bus.frame.y)>.85)return null;
  const a=localPoint(bus.frame,previous),b=localPoint(bus.frame,p);
  if(Math.abs(b.z)>BUS_HALF_LENGTH+.2 || Math.abs(b.x)>WIDTH+.22)return null;
  const door=bus.canBoard && (inDoor(b.z,FRONT) || bus.allDoors && inDoor(b.z,REAR)) && allowBoard;
  if(door && a.x<=-WIDTH+.02 && b.x>a.x){
    if(b.x>=-WIDTH)return {x:b.x,z:b.z};
    return null;
  }
  // Keep a walker outside the nearest side, including the closed rear door.
  if(Math.abs(b.z)>5.97 && Math.abs(a.z)>=6)b.z=Math.sign(b.z)*6.21;
  else b.x=(a.x<0?-1:1)*(WIDTH+.23);
  const point=worldPoint(bus.frame,b.x,0,b.z);
  p.x=point.x;p.z=point.z;
  return null;
}

export function createBusPassenger(bus,at,{sim,turnCamera,exit,paid}){
  let {x,z}=at,angle=bus.frame.angle,settled=bus.fare===0;
  const entryDoor=inDoor(z,REAR)?REAR:FRONT;
  function evade(){
    if(settled)return;
    settled=true;sim.offence('fare',{x:sim.player.x,y:sim.player.y,z:sim.player.z});
  }
  const visit={bus,
    get reader(){return !settled && Math.abs(z-entryDoor)<.87;},
    get x(){return x;},get z(){return z;},
    interact(){
      if(this.reader){
        if(payFor(sim,bus.fare,'Bus fare')){settled=true;paid();}
        else sim._say('Insufficient fare. Walk past the reader to continue.');
      }else{
        // Express trips can have several pickup-only calls before passengers
        // may leave. Keep the request lit through those intermediate stops.
        let next=bus.index+1;
        while(next<bus.stops.length && bus.service.pattern.noExit.has(next))next++;
        if(next<bus.stops.length){bus.requestIndex=next;bus.requested=true;}
      }
    },
    walk(p,dt){
      const frame=bus.frame,delta=turnBetween(angle,frame.angle);
      if(delta){
        p.angle+=delta;turnCamera(delta);
        const vx=p.velocityX,vz=p.velocityZ;
        p.velocityX=vx*Math.cos(delta)+vz*Math.sin(delta);p.velocityZ=vz*Math.cos(delta)-vx*Math.sin(delta);
      }
      angle=frame.angle;
      const c=Math.cos(angle),s=Math.sin(angle);
      const dx=(c*p.velocityX-s*p.velocityZ)*dt,dz=(s*p.velocityX+c*p.velocityZ)*dt;
      // The aisle connects the two vestibules. Seats fill the side bays.
      const vestibule=q=>inDoor(q,FRONT)||inDoor(q,REAR);
      const nextZ=clamp(z+dz,-4.85,4.46);
      if(Math.abs(x)<=.46 || vestibule(nextZ))z=nextZ;
      const through=bus.canExit && vestibule(z);
      x=clamp(x+dx,through?-1.65:vestibule(z)?-1.05:-.46,.46);
      if(!this.reader || !bus.docked)evade();
      const point=worldPoint(frame,x,BUS_FLOOR,z);
      Object.assign(p,{...point,speed:Math.hypot(dx,dz)/dt,grounded:true,vy:0});
      if(through && x< -WIDTH){
        // Clear the door contact volume and land on the sidewalk side.
        const curb=worldPoint(frame,-1.97,0,z);
        Object.assign(p,curb);exit();
      }
    }};
  return visit;
}
