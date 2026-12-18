import {busClock,BUS_HALF_LENGTH,BUS_HALF_WIDTH} from './passenger-bus.js';
import {controlAhead} from './traffic-junction.js';
import {vehicleAspect} from './signal-plan.js';
import {crossingLimit} from './traffic-motion.js';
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

function clearPath(bus,occupied,obstacles,delta,speed,sight,headway,braking,wet){
  const origin=bus.frame,here=busBody(origin);
  for(const o of obstacles)o.gap=roadGap(here,o.body);
  // Fine increments through this frame, then coarser ones out to the
  // driver's braking distance. Evaluate the actual bend and curb pull-out.
  let t=0,d=0,last=origin,corner=Infinity;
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
      const apex=Math.min(2.05*radius,(.46*radius)**2)*(1-.18*wet);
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
        // Retain the same stopping margin used to look along the street.
        const buffer=braking*headway;
        const limit=Math.sqrt(buffer*buffer+2*braking*space+moving*moving)-buffer;
        return {time:t+step*fraction,limit:Math.min(corner,limit)};
      }
      o.gap=gap;
    }
    t+=step;
    last=next;
  }
  return {time:Infinity,limit:corner};
}

// Schedule time freezes while the signal clock and the rest of the
// street keep moving. Remember the yellow decision or the full stop
// across frames, including through a road tile replacement.
function signalLimit(bus,sim,speed,dt){
  if(!sim.junctionsNear)return Infinity;
  const stop=controlAhead(sim,bus.frame,BUS_HALF_LENGTH,Math.min(75,26+speed*speed/4));
  if(!stop){bus.control=null;return Infinity;}
  const {junction,group,arm,gap}=stop;
  let state=bus.control;
  if(!state || state.id!==junction.id || state.arm!==arm){
    state=bus.control={id:junction.id,arm};
  }
  const {aspect}=vehicleAspect(junction.plan,group,sim.onlineClock??sim.elapsed);
  const previous=state.last;
  state.last=aspect;
  if(aspect==='green'){
    state.proceed=false;
    return Infinity;
  }
  if(aspect==='yellow' && previous!=='yellow')state.proceed=gap<speed*(.55+speed/4.6);
  if(speed<.25)state.proceed=false;
  if(state.proceed)return Infinity;
  if(aspect==='stop'){
    if(gap<.35 && speed<.1)state.release??=sim.elapsed+1;
    if(state.release!=null && sim.elapsed>=state.release)return Infinity;
  }
  // Leave a small margin to the stripe. Match the speed of the
  // service brake, then ease the passengers to rest for the last metre.
  const room=Math.max(0,gap-.18);
  // Newly streamed controls can come into view late. Limit service
  // braking even then. Vehicle collision checks still take priority.
  return Math.max((bus.frame.speed||0)-4.2*dt,
    Math.min(Math.sqrt(4.1*room+.64)-.8,room*1.48));
}

function streetLimit(bus,sim,scheduled,dt){
  const frame=bus.frame;
  const speed=frame.speed??scheduled;
  let limit=signalLimit(bus,sim,speed,dt);
  const s=Math.sin(frame.angle),c=Math.cos(frame.angle);
  const reach=BUS_HALF_LENGTH+6+speed*.8+speed*speed/4.2;
  function yieldTo(person){
    if(!trafficAtHeight(person,frame.y))return;
    // Waiting at the pole is clear of the bus. Allow extra space
    // for a moving person or a bicycle approaching the lane.
    const moving=person.speed>.1 || Math.abs(person.gaitX)>.1 || Math.abs(person.gaitZ)>.1;
    const width=BUS_HALF_WIDTH-(moving?0:.41);
    const hazard=crossingLimit(frame,person,s,c,BUS_HALF_LENGTH,width,reach);
    if(!hazard)return;
    const required=speed*speed/(2*Math.max(.05,hazard.room));
    const brake=Math.max(3.16,required*1.1);
    if(hazard.limit<speed+.1)bus.yieldUntil=sim.elapsed+.35;
    limit=Math.min(limit,Math.max((frame.speed||0)-brake*dt,hazard.limit));
  }
  for(const walker of sim._walkers||[])yieldTo(walker);
  const p=sim.player;
  if(p?.mode==='walk' && !sim.room && !sim.subway && !sim.busPassenger &&
      !p.standing?.bus && !p.move?.support?.bus && !p.airCarry?.bus)yieldTo(p);
  // A person leaving the lane can briefly fall outside the prediction
  // window as the bus slows. Look again before applying power.
  return sim.elapsed<bus.yieldUntil?Math.min(limit,speed):limit;
}

export function advanceStreetBus(bus,now,dt,occupied,cars,fleet,resync=false,sim=null){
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
      bus.control=null;
      bus.yieldUntil=0;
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
    const wet=sim?.roadWetness||0;
    const headway=1.14+.48*wet,braking=2.7*(1-.18*wet);
    const sight=3.1+scheduled*headway+scheduled*scheduled/(2*braking);
    const obstacles=nearby(bus,cars,fleet,Math.min(85,13.9+sight));
    const clear=clearPath(bus,occupied,obstacles,delta,scheduled,sight,headway,braking,wet);
    const limit=Math.min(previous+1.68*delta,clear.limit,sim?streetLimit(bus,sim,scheduled,delta):Infinity);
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

// The route of a crossing bus is wider than its centre line. A car which
// brakes only once the bus overlaps its lane can already have parked its
// nose in the path of the bus's front corner. Reserve that strip as soon
// as the bus commits to the intersection. Distances are from the bumpers.
export function crossingBus(car,bus,halfLength,halfWidth){
  const side=Math.sin(car.angle-bus.angle),across=Math.abs(side);
  if(across<.62)return null;
  const dx=bus.x-car.x,dz=bus.z-car.z;
  const sin=Math.sin(bus.angle),cos=Math.cos(bus.angle);
  const along=(dx*cos-dz*sin)/side;
  if(along<=0)return null;
  const align=Math.cos(car.angle-bus.angle);
  const buffer=halfWidth+halfLength*Math.abs(align);
  const meet=along*align-dx*sin-dz*cos;
  const gap=along-halfLength-(BUS_HALF_WIDTH+halfWidth*Math.abs(align))/across;
  const front=meet-BUS_HALF_LENGTH-buffer/across;
  // Keep the striped stop line available to traffic on green when a
  // cross-street bus is itself waiting for a light.
  if(meet<-BUS_HALF_LENGTH-buffer/across || front>Math.min(7,Math.max(.33,(bus.speed||0)*1.38)))return null;
  if(gap<-.65 && front>.05)return null; // already crossing in front
  return {gap,front};
}
