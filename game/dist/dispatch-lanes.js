import {carBody,roadGap} from './road-body.js';
import {vehicleAspect} from './signal-plan.js';

// One snapshot per dispatch. Price queued drivers on every block leading
// to the address, including those beyond the first turn. The routing tree
// itself stays reusable and measured in metres.
export function dispatchCost(sim,car){
  const traffic=new Map(),now=sim.elapsed;
  for(const other of sim.cars){
    const e=other._edge;
    if(!e || other._kerb || other===car)continue;
    const wait=other._jam>3 || other._held>4 || other._crewOut ? 20 :
      Math.abs(other.speed)<.55 ? 4 : 1.25;
    traffic.set(e,(traffic.get(e)||0)+wait/e.lanes);
  }
  const priority=car.type==='police' || car.unit==='medical';
  return function cost(first,plan){
    let edge=first,leg=plan.first,seconds=0;
    let length=plan.meters-(leg?.f||0);
    for(;;){
      seconds+=length/9+(traffic.get(edge)||0);
      if(now-edge._blockedAt<9)seconds+=28;
      if(!leg)break;
      if(!priority && edge.to.plan && edge.arrives>=0){
        const light=vehicleAspect(edge.to.plan,edge.arrives,(sim.onlineClock??now)+seconds);
        if(light.aspect==='red')seconds+=Math.min(32,light.remaining);
        else if(light.aspect==='stop')seconds+=2.8;
      }
      edge=leg.edge;
      length=leg.f-(leg.next?.f||0);
      leg=leg.next;
    }
    return seconds*9;
  };
}

// A normal traffic spawn reserves a broad empty area. Service vehicles
// need a usable lane alongside a full row of parked cars. Check the whole
// outline, and leave extra braking distance in both directions on the lane.
export function dispatchSpace(sim,car,point,angle){
  const body=carBody({...point,angle,identity:car.identity});
  for(const other of sim.cars){
    const dx=other.x-point.x,dz=other.z-point.z;
    if(Math.abs(dx)>19 || Math.abs(dz)>19 || other===car)continue;
    const gap=roadGap(body,carBody(other));
    if(gap<.45)return false;
    const along=body.s*dx+body.c*dz,across=body.c*dx-body.s*dz;
    if(Math.abs(across)<2.4 && gap<(along>0?6:Math.max(3,(other.speed||0)*.7)))return false;
    if(!other.parked && gap<2.1)return false;
  }
  return true;
}
