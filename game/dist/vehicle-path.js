import {trafficAtHeight} from './road-level.js';
import {busBody,carBody} from './road-body.js';

// Test a walk against a vehicle's footprint in the moving vehicle's frame.
export function meetsVehicle(x, z, dx, dz, width, length) {
  if ((!dx && Math.abs(x)>width) || (!dz && Math.abs(z)>length)) return false;
  const x1 = dx ? (-width-x)/dx : -Infinity, x2 = dx ? (width-x)/dx : Infinity;
  const z1 = dz ? (-length-z)/dz : -Infinity, z2 = dz ? (length-z)/dz : Infinity;
  return Math.max(0,Math.min(x1,x2),Math.min(z1,z2)) <= Math.min(1,Math.max(x1,x2),Math.max(z1,z2));
}

export function vehicleMotion(car) {
  const sin=Math.sin(car.angle||0), cos=Math.cos(car.angle||0);
  const physical=car.controlled || car._loose>0 || car.mode==='drive' || car.mode==='skate';
  const stationary=(car._kerb || car.parked) && !physical;
  const speed=stationary?0:car.speed||0;
  const vx=physical?(car.velocityX??sin*speed):sin*speed;
  const vz=physical?(car.velocityZ??cos*speed):cos*speed;
  return {car,sin,cos,vx,vz,speed:Math.hypot(vx,vz)};
}

export function vehicleSweepsPath(motion, x, z, dx, dz, duration, delay, width, length) {
  const {car,sin,cos,vx,vz}=motion;
  const fromX=x-car.x-vx*delay, fromZ=z-car.z-vz*delay;
  const stepX=dx-vx*duration, stepZ=dz-vz*duration;
  return meetsVehicle(fromX*cos-fromZ*sin,fromX*sin+fromZ*cos,
    stepX*cos-stepZ*sin,stepX*sin+stepZ*cos,width,length);
}

// Check the next strides, including the rear bumper of a passing vehicle.
// Someone already in the lane keeps clearing it instead of freezing in front
// of a car. The same crossing is also in the drivers' braking calculation.
export function waitForTraffic(sim,actor,goal,pace){
  const dx=goal.x-actor.x,dz=goal.z-actor.z,length=Math.hypot(dx,dz);
  if(length<.03 || pace<.01)return false;
  const time=Math.min(1.65,length/pace),u=time*pace/length;
  const {x:ax,z:az}=actor;
  function blocked(cars,shape){
    if(!cars)return false;
    for(const car of cars){
      const x=ax-car.x,z=az-car.z;
      if(Math.abs(x)>55 || Math.abs(z)>55 || !trafficAtHeight(car,actor.y))continue;
      const motion=vehicleMotion(car);
      if(motion.speed<.76)continue;
      const body=shape(car),side=x*body.c-z*body.s;
      const width=body.w+.56;
      if(Math.abs(side)<width || (dx*body.c-dz*body.s)*side>=0)continue;
      if(vehicleSweepsPath(motion,ax,az,u*dx,u*dz,time,0,width,body.l+.58+motion.speed*.21))return true;
    }
    return false;
  }
  return blocked(sim.cars,carBody) || blocked(sim._roadBuses,busBody);
}
