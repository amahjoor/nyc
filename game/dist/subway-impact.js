import {startTumble,stepImpulse} from './character-physics.js';
import {TRACK_FLOOR,TRAIN_X,PLATFORM_EDGE} from './subway-service.js';
import {clamp,localPoint,worldPoint} from './subway-space.js';

// Impacts stay in the platform's own contact space. At a below-grade
// station the ordinary street floor can be a dozen metres above the rails.
export function trainImpact(sim,j,frame,hit){
  const p=sim.player;
  const x=clamp(hit.x,TRAIN_X-1.27,PLATFORM_EDGE-.31);
  const y=Math.max(p.y-frame.y,TRACK_FLOOR);
  Object.assign(p,worldPoint(frame,x,y,hit.z));
  j.x=x;j.z=hit.z;
  const sign=hit.sign,along=sign*clamp(hit.speed*.51,3.35,10.4);
  const side=x>TRAIN_X?-1:1,lateral=side*clamp(Math.abs(x-TRAIN_X)*1.44,.22,1.74);
  const s=Math.sin(frame.angle),c=Math.cos(frame.angle);
  sim.pushPlayer(along*s+lateral*c,along*c-lateral*s,{
    fall:true,lift:clamp(hit.speed*.108,.65,2.4),impact:hit.speed,rest:(sim.endingSeconds||3)+1,
  });
  const r=p.reaction;
  r.train=true;
  r.clearance=y-TRACK_FLOOR;
  if(hit.speed>9.5)startTumble(r,hit.speed,side*sign);
  j.impact={...hit,start:hit.offset,velocity:hit.speed,side};
  sim.hurt(sim.health,'train');
}

// In the short slow-motion shot the car brakes behind the rolling body.
// The collision face can never coast through the character as they settle.
export function stepTrainImpact(p,j,frame,dt){
  const impact=j.impact,r=p.reaction;
  const floor=frame.y+TRACK_FLOOR;
  const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
  const resolve=(actor,x,z)=>{
    const at=localPoint(frame,{x,z});
    const across=clamp(at.x,TRAIN_X-1.32,PLATFORM_EDGE-.32);
    const world=worldPoint(frame,across,TRACK_FLOOR,at.z);
    if(across!==at.x){
      const direction=Math.sign(across-at.x);
      world.hit={nx:c*direction,nz:-s*direction};
    }
    return world;
  };
  stepImpulse(p,dt,resolve,()=>floor);
  const at=localPoint(frame,p);
  j.x=at.x;j.z=at.z;
  p.velocityX=r.vx;p.velocityZ=r.vz;p.vy=r.vy;p.grounded=r.grounded;
  p.speed=Math.hypot(r.vx,r.vz);
  const travel=impact.sign*(at.z-impact.z);
  const elapsed=Math.min(1,r.age/1.16);
  const brake=impact.speed*.116*(1-(1-elapsed)**3);
  const offset=impact.start+impact.sign*Math.min(brake,Math.max(0,travel*.52));
  impact.velocity=impact.speed*(1-elapsed)**2;
  impact.offset=offset;
}

export function impactView(p,j,frame){
  const impact=j.impact;
  const t=clamp(p.reaction.age/1.65,0,1),ease=t*t*(3-2*t);
  // Look back toward the car from clear track. Stay below the tunnel
  // ceiling and inside the platform lip on either side of the figure.
  const x=TRAIN_X+impact.side*(1.19-.25*ease);
  const eye=worldPoint(frame,x,1.08+.72*ease,j.z+impact.sign*(3.45-.97*ease));
  const h=Math.max(.24,.94-.47*p.reaction.angle);
  const focus=worldPoint(frame,j.x,p.y-frame.y+h,j.z+.23*impact.sign);
  return {eye,focus,fov:54+ease*7};
}
