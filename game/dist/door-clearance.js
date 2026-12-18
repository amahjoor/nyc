import {doorFrame,DOOR_SWING} from './door-hardware.js';
import {carPoint,doorMotion,DOOR_TIME} from './car-door.js';
import {doorPanel} from './vehicle-damage.js';

// Sample the moving panel once, at the beginning of an interaction.
// A post at the latch can limit the opening even when the handle and
// the player's standing position are both clear.
export function clearDoor(sim,car,side,seatSide=1,seatAlong=0){
  const f=doorFrame(sim,car,side,seatSide,seatAlong),base=car.y??sim.player?.y??0;
  const free=(x,z,r,hardware=false)=>{
    const at=carPoint(car,x,z);
    const probe=hardware?{baseHeight:base+.22,height:Math.max(.55,f.h-.34)}:{baseHeight:base,height:1.7};
    if(sim.isBlocked(at.x,at.z,r,probe))return false;
    const other=sim._nearCar(at.x,at.z,r,car.id,base)?.car;
    return !other || other===car;
  };
  const full=f.swing;
  if(!(car.missingDoors & doorPanel(side,f.rear))){
    const length=f.hinge-f.latch;
    const rows=Math.ceil(length/.13),arcs=Math.ceil(length*DOOR_SWING*full/.125);
    sweep: for(let i=1;i<=arcs;i++){
      const angle=DOOR_SWING*full*i/arcs,sin=Math.sin(angle),cos=Math.cos(angle);
      for(let j=rows;j>0;j--){
        const radius=length*j/rows;
        if(!free(side*(f.w+radius*sin),f.hinge-radius*cos,.09,true)){
          f.swing=full*(i-1)/arcs;
          break sweep;
        }
      }
    }
    if(length*Math.sin(DOOR_SWING*f.swing)<.318)return null;
  }
  const narrow=1-f.swing/full;
  // Small changes in footing are enough to fit around a hydrant. Keep
  // enough room to bring the trailing foot through the same gap.
  for(const along of [0,-.17,.13,-.31,-.45])for(const inset of [0,.103]){
    const x=f.standX-side*inset,z=f.standZ+along;
    if(!free(x,z,.305)||!free(x,z-.156,.256))continue;
    if(!free(side*(f.w+.18),z+.116,.219))continue;
    const fit={...f,standX:x,standZ:z,squeeze:Math.min(1,Math.max(narrow*1.72,inset*5,Math.abs(along)*1.3))};
    const move={kind:'door',T:DOOR_TIME.door+fit.cross,access:{...fit,start:{x,z},angle:0}};
    let path=true;
    for(let i=3;i<=13;i++){
      move.t=DOOR_TIME.door*i/20;
      const p=doorMotion(move);
      if(Math.abs(p.x)>f.w-.07 && !free(p.x,p.z,.263)){path=false;break;}
    }
    if(path)return fit;
  }
  return null;
}

// Look for a clear walking path from the player's actual side of the
// vehicle. A short jog around a post is preferable to changing doors.
export function entryPath(sim,car,player,preferred,seatSide,canCross,seatAlong=0){
  const c=Math.cos(car.angle),s=Math.sin(car.angle);
  const x=player.x-car.x,z=player.z-car.z;
  const across=x*c-z*s,along=x*s+z*c;
  for(const side of canCross?[preferred,-preferred]:[preferred]){
    const access=clearDoor(sim,car,side,seatSide,seatAlong);
    if(!access)continue;
    const door=carPoint(car,access.standX,access.standZ);
    const point=(out,forward)=>carPoint(car,side*(access.w+out),forward);
    const clear=route=>{
      let last=player;
      for(const next of route){
        const dx=next.x-last.x,dz=next.z-last.z;
        const steps=Math.ceil(Math.hypot(dx,dz)/.2);
        for(let i=1;i<=steps;i++){
          const x=last.x+dx*i/steps,z=last.z+dz*i/steps;
          const other=sim._nearCar(x,z,.235,car.id,player.y)?.car;
          if(other && other!==car || sim.isBlocked(x,z,.288,{baseHeight:player.y}))return false;
        }
        last=next;
      }
      return true;
    };
    if(side*across<-.45){
      const end=(car.identity?.asset?.design?.L||4.7)/2+.55;
      for(const sign of [Math.sign(along)||1,-(Math.sign(along)||1)]){
        const route=[-side,side].map(s=>carPoint(car,s*(access.w+.57),sign*end));
        route.push(door);
        if(clear(route))return {access,door,approach:route};
      }
      continue;
    }
    const close=Math.hypot(player.x-door.x,player.z-door.z)<=1.43;
    if((close||side*across>=access.w+.28) && clear([door]))return {access,door,approach:close?null:[door]};
    for(const out of [.44,.86,1.28,1.65]){
      const route=[point(out,along),point(out,access.standZ),door];
      if(clear(route))return {access,door,approach:route};
    }
  }
  return null;
}

export function canStepOut(sim,car,f,spot){
  const start=carPoint(car,f.standX,f.standZ),dx=spot.x-start.x,dz=spot.z-start.z;
  const steps=Math.ceil(Math.hypot(dx,dz)/.21);
  for(let i=1;i<steps;i++){
    const x=start.x+dx*i/steps,z=start.z+dz*i/steps;
    if(sim.isBlocked(x,z,.277,{baseHeight:car.y}) || sim._nearCar(x,z,.245,car.id,car.y))return false;
  }
  return true;
}
