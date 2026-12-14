import {hashOf} from './human-looks.js';
import {receiveImpulse} from './character-physics.js';
import {clearTravel} from './pedestrian-motion.js';

// A walker tends to favour the same side and cadence. Keep this separate
// from the random stream that assigns the next arrival's clothes and route.
const traits=new WeakMap();
function profile(actor){
  let style=traits.get(actor);
  if(!style){
    const id=actor.resident?.id??actor.id??actor.look?.voiceKey??actor.voiceKey??
      [actor.look?.height,actor.phase,actor.x,actor.z].join('/');
    const bits=hashOf('posture/'+id);
    style={lead:(bits&1)?1:-1,pace:(bits>>>1&255)/255,rotation:(bits>>>9&255)/255,
      rest:(bits>>>17&255)/255};
    traits.set(actor,style);
  }
  return style;
}

// Here hp is the street character's balance reserve. A pause between
// contacts gives the person a chance to plant their feet again.
export function loseBalance(actor,power,now){
  const prior=actor.lastStagger;
  const recovered=prior==null?0:Math.max(0,Math.floor((now-prior)/2.25));
  // Three limits passive recovery. A character can arrive with more
  // balance than that and must keep the unspent portion.
  const current=actor.hp??3;
  const regained=Math.min(recovered,Math.max(0,3-current));
  actor.hp=Math.max(0,current+regained-power);
  actor.lastStagger=now;
  actor.impactStep=(actor.impactStep||0)+1;
}

export function stagger(actor,vx,vz,clip){
  const style=profile(actor);
  const r=receiveImpulse(actor,vx,vz,{clip,brace:true});
  if(r.brace){
    const next=actor.impactStep%2===0?-1:1;
    r.brace.lead=style.lead*next;
    r.brace.twist=.58+.54*style.rotation;
    r.brace.duration=.412+style.pace*.132+.07*Math.min(1,r.brace.speed/7);
  }
  return r;
}

export function unsteadyFall(actor){
  const style=profile(actor);
  actor.down=2.76+.65*style.rest+.25*(actor.hp===0);
  actor.liftOff=.14+.33*style.pace;
}

export function varyFall(actor,r){
  if(r.down>0 || r.angle>1)return r;
  // Keep linear momentum. The trailing shoulder drops slightly away
  // from it, influencing which palm the walker uses to rise.
  const style=profile(actor),step=(actor.impactStep||1)%2?1:-1;
  const yaw=Math.atan2(r.side,r.forward)+step*style.lead*(.11+.27*style.rotation);
  r.side=Math.sin(yaw);r.forward=Math.cos(yaw);
  r.spin*=.93+.16*style.pace;
  r.riseRate=.81+.37*style.pace;
  return r;
}

// A recoil can meet the next walker in line. Sweep each substep up to
// shoulder contact, transferring a small part of the closing speed.
export function catchNeighbour(person,x,z,others){
  const dx=x-person.x,dz=z-person.z,reach=Math.hypot(dx,dz);
  if(reach<1e-6 || !others.length)return null;
  const ux=dx/reach,uz=dz/reach,hit={};
  const room=clearTravel(person,ux,uz,reach,others,person.x,person.z,hit);
  if(room>=reach)return null;
  const {nx,nz,person:next}=hit;
  const speed=-person.reaction.vx*nx-person.reaction.vz*nz;
  if(speed>2.15 && next.look && !next.reaction && !next.sitting && !next.visit && !next.mode &&
      !next.grappled && !next.driverCar && ['walk','wait','rest'].includes(next.state)){
    const nudge=Math.min(2.7,speed*.43);
    stagger(next,-nx*nudge,-nz*nudge,'stumble');
  }
  return {x:person.x+ux*room,z:person.z+uz*room,hit};
}

// The leg somebody favours: 1 for their left and -1 for their right. It is the one that goes when nobody saw which.
export const favouredLeg=actor=>profile(actor).lead;

// A walker with weight on the other foot can catch a bad step. Someone
// seated, already down or between supports has to get back up first.
// `side` is the leg that was hurt, where that is known.
export function hurtLeg(actor,side=profile(actor).lead){
  const style=profile(actor);
  const pace=actor.gaitSpeed ?? actor.walkSpeed ?? 0;
  const planted=Math.sin((actor.time||0)*Math.PI*2)*side;
  const caught=!actor.reaction && !actor.sitting && !actor.visit && !actor.limp &&
    actor.state==='walk' && pace>.55 && pace<2.2 && planted>.08;
  actor.limp=side*(.76+.24*style.rotation);
  actor.down=3.27+style.rest*1.83;
  return caught;
}

export function recoveryPace(actor){
  return 1.53-.47*Math.abs(actor.limp);
}
export const shortStride=limp=>1-.243*Math.abs(limp||0);
