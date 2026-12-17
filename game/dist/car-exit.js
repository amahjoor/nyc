import {swimStep} from './swimming.js';
import { startTumble } from './character-physics.js';

// While the body is still on the sill the door moves with the car.
// Once both legs are clear there is no connection to its future path.
const ease=(a,b,x)=>{
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
};

export function leaveMovingCar(player,car,spot,seatSide,seatAlong,passenger){
  const speed=Math.hypot(car.velocityX,car.velocityZ);
  const angle=car.angle,ux=Math.cos(angle),uz=-Math.sin(angle);
  const side=Math.sign(spot.side)||seatSide;
  const across=side!==seatSide;
  const exit=player.move={
    kind:'bail',car:car.id,t:0,T:.462-.123*ease(4,22,speed)+(across?.19:0),
    seatSide,seatAlong,side,passenger,across,hasDoor:car.doorOpen>0,
    startX:.39*seatSide,endX:spot.side*.86,
    endZ:(spot.z-car.z)*ux-(spot.x-car.x)*uz,
    speed,angle,origin:{x:car.x,y:car.y??player.y??0,z:car.z},
  };
  car.doorOpen=0;
  Object.assign(player,{mode:'walk',vehicleId:null,standing:null,airCarry:null,reaction:null,
    transportId:spot.unsupported?null:car.transportId||null,
    x:car.x+exit.startX*ux-seatAlong*uz,y:exit.origin.y,z:car.z+exit.startX*uz+seatAlong*ux,
    angle,speed,velocityX:car.velocityX,velocityZ:car.velocityZ,
    airGap:0,vy:0,grounded:false,lift:0,slide:0,swing:0});
}

export function stepCarExit(sim,dt,radius) {
  const p=sim.player,m=p.move,car=sim.cars.find(c=>c.id===m.car);
  m.t+=dt;
  const phase=car?Math.min(1,m.t/m.T):1;
  const side=m.side,angle=car?.angle??m.angle,ux=Math.cos(angle),uz=-Math.sin(angle);
  if(car && m.hasDoor)car.doorOpen=ease(.007,.522,phase);
  const slide=ease(.14,1.14,phase)/ease(.14,1.14,1);
  const along=m.seatAlong*(1-slide)+m.endZ*slide-.28*ease(.06,.86,phase);
  const across=m.startX+(m.endX-m.startX)*slide;
  if(car){
    // Decelerating or turning before release also moves the person on
    // the sill. Clear the edge of the panel on its trailing side.
    p.velocityX=car.velocityX;p.velocityZ=car.velocityZ;
    p.speed=Math.hypot(p.velocityX,p.velocityZ);
    p.angle=angle;
    p.y=(car.y??m.origin.y)+.081*ease(.56,.985,phase);
    p.x=car.x+across*ux-along*uz;p.z=car.z+across*uz+along*ux;
  }
  if(phase<1)return;
  p.move=null;
  const next=sim._resolvePosition(p.x,p.z,radius,null,p,true);
  p.x=next.x;p.z=next.z;
  const outward=side*(1.23+1.068*ease(5,25,p.speed));
  p.velocityX+=ux*outward;p.velocityZ+=uz*outward;
  p.speed=Math.hypot(p.velocityX,p.velocityZ);
  p.vy=-.53;
  if(m.waterExit){
    const column=sim.city.waterColumn?.(p.x,p.z,p);
    if(column && p.y<=column.level+.24){
      swimStep(sim,column,{},dt);
      p.water.air=m.waterExit.air;
    }
    return;
  }
  const forward=p.velocityZ*ux-p.velocityX*uz;
  if(p.speed<6.32 && forward>0){
    // A running step and normal braking are sufficient at low speeds.
    p.angle=Math.atan2(p.velocityX,p.velocityZ);
    return;
  }
  const roll=ease(8.5,22,p.speed);
  sim.pushPlayer(p.velocityX,p.velocityZ,{fall:true,rest:.13+.31*roll,impact:p.speed*.55});
  if(!p.reaction)return;
  p.reaction.exit=m;
  p.reaction.fromHeight=true;
  if(p.speed>8.5 && forward>.55*p.speed)startTumble(p.reaction,p.speed,side);
}
