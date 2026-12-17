import {breathe} from './swimming.js';
import {leaveMovingCar} from './car-exit.js';
import {commitVelocity} from './vehicle-dynamics.js';
import {doorPanel} from './vehicle-damage.js';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const gap=(x,z)=>Math.hypot(x,z);
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};

export function carWater(sim,car){
  if(!sim.city.waterColumn || car.transportId || car.flood || car.onlineDriver)return;
  const water=sim.city.waterColumn(car.x,car.z,car);
  if(!water || water.level-water.bed<.2)return;
  if(water.level-water.bed<.55){
    // Shallow fords and puddles slow the tires. Only deep water
    // takes over the suspension and disables the drivetrain.
    const wet=1-clamp((water.level-water.bed)*.08,0,.07);
    car.velocityX*=wet;car.velocityZ*=wet;commitVelocity(car);return;
  }
  const speed=gap(car.velocityX,car.velocityZ);
  car.flood={level:water.level,bed:water.bed,tidal:water.tidal,age:0,vy:0,wet:0,
    speed,dir:car.speed<0?-1:1,
    fill:0,air:1,depth:0,effort:0,held:0,nextBubbles:.9};
  car.y=Math.max(water.level,car.y??water.level);
  car._edge=null;car._kerb=false;car._loose=0;car.parked=true;car.errand=null;
  car._route=[];car._shoved=false;
  car.supportSurface=null;car.wheelHeights=null;car.wheelSupported=null;
  car._steering=0;car._spin=0;car.yawRate=0;
}

function contact(sim,car,w){
  const force=clamp(.63+w.speed*.032-w.vy*.051,.45,1.88);
  sim.moveEvents.push({kind:'splash',waterEffect:true,x:car.x,z:car.z,y:w.level,beam:1.04,
    angle:car.angle,amount:force});
  w.entered=true;w.vy=Math.max(-3.2,w.vy*.36);
  car.burningSince=null;car.evacuating=false;
  car.damage=Math.max(.56,car.damage||0);
  if(sim.player.vehicleId===car.id)sim._say('Engine stalled. Exit the car and swim up.',5);
}

function drift(sim,car,w,dt){
  const v=gap(car.velocityX,car.velocityZ);
  if(v<.025)return;
  const drag=w.entered?Math.exp(-(1.08+.085*v)*dt):Math.exp(-.018*dt);
  car.velocityX*=drag;car.velocityZ*=drag;
  const x=car.x+car.velocityX*dt,z=car.z+car.velocityZ*dt;
  const water=sim.city.waterColumn?.(x,z,car);
  if(!water || water.level-water.bed<.38 ||
    sim.isBlocked(x,z,.74,{ignoreWater:true,baseHeight:car.y}) ||
    sim._nearCar(x,z,.88,car.id,car.y)){
    car.velocityX=car.velocityZ=0;
  }else{
    car.x=x;car.z=z;w.level=water.level;w.bed=water.bed;
  }
  commitVelocity(car);
}

export function receiveFlood(sim,car,report){
  if(!report){
    if(car.flood){
      if(sim.player.cabinWater===car.flood)sim.player.cabinWater=null;
      car.flood=null;car.pitch=car.roll=0;
    }
    return;
  }
  const column=sim.city.waterColumn?.(car.x,car.z,car);
  const w=car.flood??={age:0,wet:0,held:0,air:1,depth:0,effort:0,nextBubbles:.9,
    speed:Math.abs(car.speed),level:-.12,bed:Math.min(-3,car.y),tidal:true,vy:0};
  Object.assign(w,column,report,{remote:true});
  w.wet=Math.max(w.wet,w.fill*10.8);
  w.settled=w.fill>=.94 && car.y<=w.bed+.02;
  car.wheelHeights=car.wheelSupported=null;car.transportId=null;
  const lean=smooth((car.y-w.bed)/.98);
  car.pitch=w.dir*(w.entered ? .058+.34*smooth((w.fill-.4)/.54):.19)*lean;
  car.roll=.094*w.fill*Math.sin(car.angle+1.3)*lean;
}

// The leading end dips first. Door seals hold air for a short time
// before water fills the cabin. Open doors and broken glass speed it up.
export function stepFloodedCar(sim,car,dt){
  const w=car.flood;
  const p=sim.player, occupied=p.vehicleId===car.id;
  w.age+=dt;
  if(w.remote && !car.onlineDriver && !sim.onlineReplica)w.remote=false;
  if(!w.settled && !w.remote){
    drift(sim,car,w,dt);
    if(!w.entered){
      w.vy=Math.max(-32,w.vy-9.81*dt);car.y+=w.vy*dt;
      car.pitch=w.dir*.19*smooth(w.age/.64);
      if(car.y<=w.level+.03)contact(sim,car,w);
    }
    if(w.entered){
      w.wet+=dt;
      const leak=car.doorOpen>.2 || car.missingDoors ? 3 : car.brokenGlass?1.7:1;
      w.fill=Math.min(1,w.fill+dt*leak/10.8);
      const sinking=smooth((w.fill-.4)/.54);
      const draft=w.level-.36-.53*w.fill+.071*Math.sin(w.wet*3.4);
      const aWater=(draft-car.y)*16-w.vy*4.9;
      const aSink=(-1.1-w.vy)*3.1;
      w.vy=clamp(w.vy+dt*((1-sinking)*aWater+sinking*aSink),-4,2);
      car.y+=w.vy*dt;
      const clearance=car.y-w.bed;
      const pitch=(.058+sinking*.34)*w.dir+.096*Math.sin(w.wet*5+1)*Math.exp(-1.3*w.wet);
      const roll=.045*Math.sin(w.wet*2.46)+.094*sinking*Math.sin(car.angle+1.3);
      const lean=smooth(clearance/.98);
      car.pitch+=((pitch*lean)-car.pitch)*(1-Math.exp(-7*dt));
      car.roll=(car.roll||0)+(roll*lean-(car.roll||0))*(1-Math.exp(-5*dt));
      if(w.wet>=w.nextBubbles && clearance>.2){
        w.nextBubbles=w.wet+1.28;
        if(gap(p.x-car.x,p.z-car.z)<23)sim.moveEvents.push({kind:'bubbles',waterEffect:true,
          x:car.x,y:w.level,z:car.z,angle:car.angle,amount:w.fill,depth:Math.max(.3,w.level-car.y-.53)});
      }
      if(clearance<=0){
        car.y=w.bed;
        w.vy=0;
        if(w.fill>=.94){
          w.settled=true;car.pitch=car.roll=0;car.velocityX=car.velocityZ=0;commitVelocity(car);
        }
      }
    }
  }
  if(occupied){
    Object.assign(p,{x:car.x,y:car.y,z:car.z,angle:car.angle,speed:car.speed,velocityX:car.velocityX,
      velocityZ:car.velocityZ,vy:w.vy,grounded:false,cabinWater:w});
    const prev=w.depth;
    w.depth=Math.max(0,w.level-car.y-1.15);
    breathe(sim,w,prev,dt);
  }
}

export function escapeCar(sim,car,side,along,passenger){
  const p=sim.player;
  const cos=Math.cos(car.angle),sin=Math.sin(car.angle);
  for(const offset of [1.98*side,-1.98*side,2.55*side,-2.55*side]){
    const x=car.x+cos*offset+sin*along,z=car.z-sin*offset+cos*along;
    const free=sim.city.waterColumn?.(x,z,p);
    if(!free || sim.isBlocked(x,z,.38,{ignoreWater:true,baseHeight:car.y}) ||
      sim._nearCar(x,z,.38,car.id,car.y))continue;
    car.doorSide=Math.sign(offset);
    car.doorOpen=car.missingDoors & doorPanel(car.doorSide)?0:1;
    car.controlled=false;car.doorHold=2;
    p.onlineRide=null;
    leaveMovingCar(p,car,{x,z,side:offset,unsupported:true},side,along,passenger);
    p.move.waterExit={air:p.cabinWater?.air??1,depth:p.cabinWater?.depth??0};
    p.move.T=car.y<free.level-.8 ? .9 : .61;
    p.cabinWater=null;
    return true;
  }
  sim._say('No clear way out yet. Try again as the car drifts.',2);
  return false;
}
