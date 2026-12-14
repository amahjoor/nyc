import {busClock} from './passenger-bus.js';
import {trafficAtHeight} from './road-level.js';
import {busBody,carBody,roadGap} from './road-body.js';

const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const close=(a,b,r)=>Math.abs(a.x-b.x)<r && Math.abs(a.z-b.z)<r && trafficAtHeight(b,a.y);

// The signal clock and other routes continue to run while this trip waits.
// Keep the delayed time on the bus so boarding, requests and the model all
// use the same stop, even when the week wraps or the traffic clears.
function nearby(bus,cars,fleet,radius,frame=bus.frame){
  const obstacles=[];
  for(const car of cars)if(close(frame,car,radius))obstacles.push({body:carBody(car),vehicle:car});
  for(const other of fleet)if(other!==bus && close(frame,other.frame,radius+4))
    obstacles.push({body:busBody(other.frame),vehicle:other.frame});
  return obstacles;
}

// Stream an approaching run in behind the last car. Starting the clock
// inside an occupied berth would trap both vehicles on their first tick.
export function lineUpBus(bus,cars,fleet){
  const now=bus.clock,others=[...fleet];
  bus.streetTime=now;
  for(let i=0;i<=48;i++){
    if(i)bus.update(now-i*.5);
    const body=busBody(bus.frame);
    if(!nearby(bus,cars,others,14).some(o=>roadGap(body,o.body)<.24))return true;
  }
  return false;
}

function clearPath(bus,occupied,obstacles,delta,speed){
  const origin=bus.frame,here=busBody(origin);
  for(const o of obstacles)o.gap=roadGap(here,o.body);
  // Fine increments through this frame, then coarser ones out to the
  // driver's braking distance. Evaluate the actual bend and curb pull-out.
  let t=0,d=0,last=origin,corner=Infinity;
  const sight=3.1+speed*1.14+speed*speed/5.4;
  const stride=Math.min(.18,.9/Math.max(1,speed));
  for(let i=0;i<84 && d<sight && t<5;i++){
    const step=t<delta?Math.min(delta-t,.035):stride;
    const next=bus.sample(bus.clock+t+step,occupied).frame;
    const footprint=busBody(next);
    const distance=range(last,next);
    // Look into the bend before accelerating. Limit both lateral
    // acceleration and the rate at which the long cabin swings around.
    const angle=next.angle-last.angle,turn=Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)));
    if(turn>.0001 && distance>.0001){
      const radius=distance/turn;
      const apex=Math.min(2.05*radius,(.46*radius)**2);
      corner=Math.min(corner,Math.sqrt(apex+3.85*Math.max(0,d-.8)));
    }
    d+=distance;
    for(const o of obstacles){
      const gap=roadGap(footprint,o.body);
      // Allow a door-to-door start to pull away from a neighbour.
      if(gap<.065 && gap<o.gap-1e-6){
        const projection=o.body.s*footprint.s+o.body.c*footprint.c;
        const moving=Math.max(0,(o.vehicle.speed||0)*projection);
        // Interpolate the first touch. Rounding to an entire probe
        // interval makes the bus brake in visible steps near a queue.
        const fraction=Math.max(0,(o.gap-.065)/(o.gap-gap));
        const space=Math.max(0,d-distance*(1-fraction)-1.24);
        // Leave 1.14 seconds behind a moving car plus enough distance
        // to match its speed with 2.7 m/s² of service braking.
        const headway=2.7*1.14;
        const limit=Math.sqrt(headway*headway+5.4*space+moving*moving)-headway;
        return {time:t+step*fraction,limit:Math.min(corner,limit)};
      }
      o.gap=gap;
    }
    t+=step;
    last=next;
  }
  return {time:Infinity,limit:corner};
}

export function advanceStreetBus(bus,now,dt,occupied,cars,fleet,resync=false){
  now=busClock(now,bus.streetTime??bus.clock);
  const elapsed=now-(bus.streetTime??bus.clock);
  bus.streetTime=now;
  const delta=dt>0?Math.min(.25,Math.max(0,elapsed)):0;
  const before=bus.frame;
  if(resync && occupied && Math.abs(elapsed)>15){
    // An explicit clock change relocates a seated passenger with the
    // service. Only use a clear berth, just as when streaming a new trip.
    // Regular slow frames and delays remain governed by the physical step.
    const target=bus.sample(now,true,true).frame;
    const body=busBody(target);
    if(!nearby(bus,cars,fleet,14,target).some(o=>roadGap(body,o.body)<.16)){
      bus.update(now,true);
      bus.frame.speed=0;
      return;
    }
  }
  if(!delta){
    bus.update(bus.clock,occupied);
    bus.frame.speed=before.speed||0;
    return;
  }
  const scheduled=range(before,bus.sample(bus.clock+delta,occupied).frame)/delta;
  let step=delta;
  if(scheduled>.0001){
    const previous=before.speed??scheduled;
    const obstacles=nearby(bus,cars,fleet,Math.min(85,17+scheduled*1.14+scheduled*scheduled/5.4));
    const clear=clearPath(bus,occupied,obstacles,delta,scheduled);
    const limit=Math.min(previous+1.68*delta,clear.limit);
    step=Math.min(step,clear.time,delta*limit/scheduled);
  }
  bus.update(bus.clock+step,occupied);
  bus.frame.speed=range(before,bus.frame)/delta;
}

// Newly filled parking spaces and traffic spawns do not yet have wheel
// heights or a chosen body. Reserve enough room for the longest regular car.
export function busOccupies(buses,x,z,angle){
  if(!buses?.length)return false;
  for(const bus of buses){
    if(Math.abs(x-bus.x)>11 || Math.abs(z-bus.z)>11)continue;
    const candidate={x,z,s:Math.sin(angle),c:Math.cos(angle),l:3.22,w:1.13};
    if(roadGap(candidate,busBody(bus))<.3)return true;
  }
  return false;
}

export function carBusContact(car,buses){
  if(!buses?.length)return null;
  for(const frame of buses){
    if(!close(car,frame,10))continue;
    const hit={bus:true,car:frame};
    if(roadGap(carBody(car),busBody(frame),hit)<0)return hit;
  }
  return null;
}
