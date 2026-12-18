import {designFor} from './vehicle-designs.js';
import {resetVehicleDynamics} from './vehicle-dynamics.js';

// These are ordinary traffic actors with service paint. They obey the same
// intersections, stopping distances and pedestrian checks as other drivers.
const investigation={model:'Explorer',shape:'suv',color:'#323b46',pace:11.8};
const transport={model:'Transit',shape:'van',color:'#232e3b',pace:10.5};
const ambulance={...transport,color:'#f1f2ed',pace:13.6};
export const isServiceUnit=unit=>unit==='medical' || unit==='recovery' || unit==='investigation';

export function sendResponseCar(sim,file,unit) {
  const edge=sim._graph.edges[0];
  if(!edge)return null;
  const spec=unit==='medical'?ambulance:unit==='recovery'?transport:investigation;
  const id=unit+'-'+ ++sim.police._serial;
  const car=sim._makeCar(id,'sedan',{x:sim.player.x+1e6,z:sim.player.z},0,edge);
  const {model,shape,color,pace}=spec;
  const identity={make:'Ford',model,shape,year:2023,asset:designFor('Ford',model,2023,shape)};
  Object.assign(car,{unit,shape,color,identity,_cruise:pace,_pace:.8});
  if(!sim._joinTraffic(car,160,file))return null;
  // Turn previews must not consume a waypoint. Follow the same exit even
  // when traffic reads through two short segments before reaching the turn.
  const route=sim._patrolRoutes(file).route(car),turns=new Map();
  let last=car._edge;
  for(const next of route){turns.set(last,next);last=next;}
  const dest=sim._laneProjection(last,0,file);
  const stop=sim._lanePoint(last,Math.max(0,Math.min(1,dest.t)),0);
  const curbY=sim.groundHeight(stop.x,stop.z);
  car._response={turns,stop,curbY,stall:0,limit:Infinity};
  sim.cars.push(car);
  return car;
}

// A crew can finish the last part on foot if traffic has already filled
// the block. A bridge crossing the street is not a place to pull over.
export function atResponseStop(car,dt) {
  const trip=car._response;
  if(!trip || car._bypass)return false;
  const d=Math.hypot(car.x-trip.stop.x,car.z-trip.stop.z);
  const level=Math.abs((car.y??trip.curbY)-trip.curbY)<3;
  const investigate=car.unit==='investigation';
  trip.stall=level && d<(investigate?100:48) && Math.abs(car.speed)<.6 ? trip.stall+dt : 0;
  if(level && (d<12 || trip.stall>(d<48?2.8:6.5)))trip.brake=true;
  trip.limit=trip.brake?0:level?Math.sqrt(Math.max(0,d-10)*5.1):Infinity;
  return Boolean(trip.brake && Math.abs(car.speed)<.25);
}

export function parkResponseCar(car) {
  car._crewOut=true;car.parked=true;car.siren=false;
  car.indicator=0;
  resetVehicleDynamics(car,0);car.braking=true;
}

export function leaveResponseStop(car) {
  car._crewOut=false;car.parked=false;car.braking=false;
  car._response=null;
  car._turn=car._nextTurn=null;
  car._held=car._stuckTime=car._wait=0;
}
