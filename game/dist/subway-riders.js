// These are actors in the same crowd batches as shop staff and sidewalk walkers.
// Local positions let riders keep their place when a train moves or turns.
import {platformAct,carAct,stepAct} from './subway-acts.js';
import { dress, seeded, figureOf } from './crowd.js';
import { DOORS, PLATFORM_EDGE, TRAIN_X, WAITING_RIDERS } from './subway-service.js';
import { CAR_CENTRES, CAR_ROWS, PLATFORM_ROWS } from './subway-seating.js';
import { localFloor, turnBetween, worldPoint } from './subway-space.js';

export function createSubwayRiders(){
  const platform=[],car=[],visible=[];
  let station,service,dwell,tick=0,platformGuest,carGuest;
  function cast(group,spots,seed,aboard){
    group.length=0;
    const used=new Set((aboard?platform:car).map(actor=>actor.look.member));
    const outfits=['office','casual','visitor','suit','worker','athletic','evening'];
    for(const [i,spot] of spots.entries()){
      const seat=spot.seatKind?spot:null;
      const [x,z]=seat?[seat.x,seat.z]:spot;
      const rand=seeded(seed+97*i);
      let look;
      for(let k=0;k<6;k++){
        look=dress(outfits[(i+k)%outfits.length],rand);
        if(!used.has(look.member))break;
      }
      used.add(look.member);
      group.push({localX:x,localZ:z,aboard,subway:true,localHeading:seat?.heading??(aboard?1.45:-1.3),
        phase:i*.73,stride:0,look,idlePhase:rand()*2.4,seat,sitting:!!seat});
    }
  }
  function passengers(seed){
    // Leave gaps in the longer rows. The busiest car is the one that
    // usually meets the stairs. Keep the vestibule free for transfers.
    const random=seeded(seed*3+19),spots=[[TRAIN_X-.91,32]];
    for(const row of CAR_ROWS){
      const middle=row.z>2 && row.z<22;
      if(random()>(middle?.85:.42))continue;
      const index=Math.floor(random()*row.seats.length);
      spots.push(row.seats[index]);
      if(middle && row.seats.length===7 && random()<.71)spots.push(row.seats[(index+3)%7]);
    }
    for(const z of CAR_CENTRES){
      if(!spots.some(a=>Math.abs(a.z-z)<10)){
        const row=CAR_ROWS.find(r=>r.z===z-3);
        spots.push(row.seats[2]);
      }
    }
    return spots;
  }
  const nearestDoor=actor=>DOORS.reduce((a,b)=>Math.abs(b-actor.localZ)<Math.abs(a-actor.localZ)?b:a);
  function cross(actor,boarding){
    if(!actor)return;
    const door=nearestDoor(actor);
    // Line up with the opening on this side before crossing the threshold.
    actor.boarding=boarding;
    actor.goalHeading=boarding?1.47:-1.23;
    actor.path=boarding?[[actor.localX,door],[TRAIN_X-.91,door]]:
      [[TRAIN_X,door],[-1.7,door],[-1.7,door+1.4]];
  }
  function step(j,shownStation,dt){
    tick++;
    if(station!==shownStation){
      station=shownStation;
      const seed=8123+station.index*1171,random=seeded(seed);
      const resting=PLATFORM_ROWS.map(row=>row.seats[Math.floor(random()*row.seats.length)]);
      cast(platform,[...WAITING_RIDERS,[1.24,-8.3],...resting],seed,false);
      platformGuest=platformAct(station,j.now);
      if(platformGuest)platform.push(platformGuest);
    }
    if(service!==j.service){
      service=j.service;
      const seed=3401+Math.floor(service?.base||0);
      cast(car,service?passengers(seed):[],seed,true);
      carGuest=carAct(service);
      if(carGuest)car.push(carGuest);
    }
    stepAct(platformGuest,j,dt);
    stepAct(carGuest,j,dt);
    if(j.doorsOpen && dwell!==j.platform){
      dwell=j.platform;
      // Different doors let passengers get off without meeting the boarding queue.
      const leaving=car.find(a=>!a.sitting && !a.act);
      cross(leaving,false);
      if(j.nextPlatform){
        const queue=[platform[1],platform[0],platform[3],platform[2]];
        const boarding=queue.find(a=>a && !a.sitting && !car.some(b=>!b.sitting && !b.act && nearestDoor(b)===nearestDoor(a)));
        cross(boarding,true);
      }
    }else if(j.phase!=='dwell')dwell=null;
    for(const group of [platform,car]){
      for(let i=group.length-1;i>=0;i--){
        const a=group[i];
        if(a.stepTick===tick)continue;
        a.stride=0;
        if(!a.path){
          if(a.goalHeading!==undefined)a.localHeading+=turnBetween(a.localHeading,a.goalHeading)*Math.min(1,dt*7);
          continue;
        }
        if(!j.doorsOpen){a.path=null;continue;}
        // A player can hold up either side of the queue. Finish or step
        // clear before the leaves close. Never carry a half-boarded rider
        // away on the outside of the car.
        if(j.remaining<1.56 && a.boarding!==undefined){
          const towardCar=a.boarding?-1:1;
          const through=(a.localX-PLATFORM_EDGE)*towardCar;
          const blocked=(j.x-a.localX)*towardCar>0 &&
            Math.abs(j.z-a.localZ)<.58 && (j.x-PLATFORM_EDGE)*towardCar<1.18;
          if(through<.53 && (through<-.54 || blocked)){
            a.path=through<-.54 ? null : [[PLATFORM_EDGE-.62*towardCar,a.localZ]];
            a.goalHeading=a.boarding?-1.2:1.4;
          }
          a.boarding=undefined;
          if(!a.path)continue;
        }
        const [x,z]=a.path[0],dx=x-a.localX,dz=z-a.localZ;
        a.stepTick=tick;
        const d=Math.hypot(dx,dz),step=Math.min(d,1.5*dt);
        const nextX=a.localX+dx*step/(d||1),nextZ=a.localZ+dz*step/(d||1);
        // Let the player pass through a door first if they meet there.
        if(Math.hypot(nextX-j.x,nextZ-j.z)<.57 &&
           Math.hypot(a.localX-j.x,a.localZ-j.z)>=Math.hypot(nextX-j.x,nextZ-j.z))continue;
        a.localX=nextX;a.localZ=nextZ;
        if(step){a.localHeading+=turnBetween(a.localHeading,Math.atan2(dx,dz))*Math.min(1,dt*14);a.stride=1;a.phase+=step*4.6;}
        if(step===d){a.path.shift();if(!a.path.length)a.path=null;}
        if(a.aboard!==(a.localX<PLATFORM_EDGE)){
          a.aboard=!a.aboard;group.splice(i,1);(a.aboard?car:platform).push(a);
        }
      }
    }
  }
  function draw(view,frame,figures){
    visible.length=0;
    // Keep airborne props and prompts hidden while the actor's skinned
    // figure is loading. Leave the player in the cast so loading finishes.
    const ready=actor=>{
      if(!actor)return null;
      actor.act.ready=!figures?.ready || figures.ready(figureOf(actor.look));
      return actor.act.ready?actor:null;
    };
    view.acts?.(ready(platformGuest),ready(carGuest));
    for(const [group,actors] of [[view.station,platform],[view.train,car]]){
      if(!group.visible)continue;
      const f={x:group.position.x,y:group.position.y,z:group.position.z,angle:group.rotation.y};
      for(const actor of actors){
        Object.assign(actor,worldPoint(f,actor.localX,actor.aboard?0:localFloor(actor.localZ,!frame.belowGrade),actor.localZ));
        actor.heading=f.angle+actor.localHeading;visible.push(actor);
      }
    }
  }
  function clear(x,z,aboard,pad=0){
    return !(aboard?car:platform).some(a=>{
      const dz=Math.abs(a.localZ-z);
      const dx=a.localX-x;
      if(a.act?.score && Math.abs(dx-.65)<.99+pad && dz<.96+pad)return true;
      if(dz>.54+pad)return false;
      if(dx*dx+dz*dz<(.54+pad)**2)return true;
      if(!a.sitting)return false;
      const knees=dx+.4*Math.sign(a.localHeading);
      return knees*knees+dz*dz<(.39+pad)**2;
    });
  }
  return {step,draw,visible,clear,guest:aboard=>aboard?carGuest:platformGuest};
}
