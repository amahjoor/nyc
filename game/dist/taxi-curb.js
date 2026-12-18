import {trafficAtHeight} from './road-level.js';

// The kerb list is already filtered for bus stops, hydrants and cycle
// lanes. Require a forward approach AND a way to pull out of the space.
// No sudden lateral move into the last empty slot between parked cars.
export function pickupBay(sim,car,stop,pickup,spaces){
  if(!spaces?.length || car._edge!==stop.edge || car._bypass || car._merge || car.transportId)return null;
  const edge=stop.edge,sin=Math.sin(edge.angle),cos=Math.cos(edge.angle);
  if(Math.cos(edge.angle-car.angle)<.98)return null;
  const along=(a,b)=>(a.x-b.x)*sin+(a.z-b.z)*cos;
  const across=(a,b)=>(a.x-b.x)*cos-(a.z-b.z)*sin;
  const kerb=across(pickup,stop.point);
  let best=null,score=15;
  for(const space of spaces){
    const d=Math.hypot(space.x-pickup.x,space.z-pickup.z);
    if(!(d<score) || Math.cos(space.angle-edge.angle)<.986)continue;
    const ahead=along(space,car),side=across(space,car);
    if(ahead<14 || ahead>40 || Math.abs(side)<2 || Math.abs(side)>5.15 ||
       side*kerb<=0 || along(edge.to,space)<11 || along(space,edge.from)<15)continue;
    if(sim.cars.some(c=>c!==car && (c.errand?.space.id===space.id || c.cabBay?.space.id===space.id)))continue;
    if(sim._carContact(space.x,space.z,space.angle,car))continue;
    if(sim._roadBuses?.some(b=>Math.abs(across(b,space))<2.6 && Math.abs(along(b,space))<11 && trafficAtHeight(b,car.y)))continue;
    if(Math.abs(across(sim.player,space))<1.45 && Math.abs(along(sim.player,space))<2.85)continue;
    let clear=true;
    for(let i=-12;i<=11;i++){
      const entry=i<0,reach=entry?12:11,t=Math.abs(i)/reach;
      const offset=side*t*t*(3-2*t);
      const x=space.x+i*sin-offset*cos,z=space.z+i*cos+offset*sin;
      const angle=edge.angle+Math.atan((entry?1:-1)*6*t*(1-t)*side/reach);
      if(sim._carContact(x,z,angle,car) || sim._nearCar(x,z,2.01,car.id,car.y)){clear=false;break;}
    }
    if(!clear)continue;
    score=d;
    best={space,phase:'approach',side:Math.sign(side),since:sim.elapsed};
  }
  return best;
}
