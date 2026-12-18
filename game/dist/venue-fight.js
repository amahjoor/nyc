import {roomLocal,roomPoint,roomHasSight} from './room.js';
import {roomWalkStep,shopAisle} from './room-walk.js';
import {handGroup,nextStrike} from './melee-moves.js';
import {windUp,advanceSwing} from './npc-strike.js';
import {receiveImpulse} from './character-physics.js';
import {loseBalance,stagger,unsteadyFall,varyFall} from './pedestrian-balance.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angle=(p,theta)=>Math.atan2(Math.sin(theta-p.heading),Math.cos(theta-p.heading));
function face(a,p,dt){
  const turn=angle(a,Math.atan2(p.x-a.x,p.z-a.z));
  a.heading+=Math.max(-dt*7,Math.min(dt*7,turn));
  return Math.abs(turn)<.49;
}

// Reuse the connected aisle graph. A player leaning against a counter
// may stand outside the visitor grid, so approach their open shoulder.
function route(view,a,p,aisle){
  const room=view.plan,from=roomLocal(room,a.x,a.z),to=roomLocal(room,p.x,p.z);
  const toward=Math.atan2(a.z-p.z,a.x-p.x);
  for(const offset of [0,.83,-.83,1.61,-1.61,2.45,-2.45,Math.PI]){
    const pos=roomLocal(room,p.x+.89*Math.cos(toward+offset),p.z+.89*Math.sin(toward+offset));
    if(pos.b<.2 || pos.b>room.depth-.2 || Math.abs(pos.a)>room.width/2-.2 || !aisle.clear(pos,to,.06))continue;
    const path=aisle.route(from,pos);
    if(path)return path.map(point=>{
      const [x,z]=roomPoint(room,point.a,point.b);
      return {x,z};
    });
  }
  return [];
}

function pose(a,clip){
  if(a.clip===clip)return;
  a.from=a.clip || 'idle';a.fromTime=a.time||0;a.fade=1;
  a.clip=clip;a.time=0;
}

function inReach(view,a,p,aisle){
  return gap(a,p)<1.19 && Math.abs(a.y-p.y)<.5 && roomHasSight(view,a,p) &&
    aisle.clear(roomLocal(view.plan,a.x,a.z),roomLocal(view.plan,p.x,p.z),.06);
}

function takeSwing(d,sim,p,dt,open){
  const a=d.actor,swing=d.swing;
  pose(a,swing.clip);a.stride=0;
  const hit=advanceSwing(swing,a,p,dt,open);
  if(hit){
    sim.hurt(hit.heavy?12:8,'fight');
    if(!sim.ending)sim.pushPlayer(hit.vx,hit.vz,{brace:true,clip:hit.clip});
    sim.moveEvents?.push({kind:'counterblow',heavy:hit.heavy});
    d.hits=(d.hits||0)+1;
  }
  if(swing.time>=swing.end){
    d.swing=null;d.ready=sim.elapsed+.54+.18*((d.seed+d.punches)%4);
    pose(a,'guard');
  }
}

export function stepInside(d,sim,dt){
  const a=d.actor,p=sim.player,view=d.view;
  if(!dt)return;
  if(a.reaction || a.sitting || sim.seat){
    d.swing=null;
    if(!a.reaction && !a.sitting){pose(a,'guard');a.stride=0;}
    return;
  }
  const aisle=shopAisle(view);
  const open=inReach(view,a,p,aisle);
  if(d.swing){takeSwing(d,sim,p,dt,open);return;}
  if(open){
    d.path=null;d.stalled=0;pose(a,'guard');a.stride=0;
    if(!face(a,p,dt) || sim.elapsed<d.ready || p.reaction)return;
    const distance=gap(a,p);
    let clip=nextStrike(a,handGroup(0,distance));
    if(clip==='elbowTurn' && distance>.88)clip='bodyHook';
    if(distance>1.07 && clip!=='jab' && clip!=='cross')clip=d.punches%2?'cross':'jab';
    d.punches=(d.punches||0)+1;
    d.swing=windUp(clip);
    takeSwing(d,sim,p,dt,true);
    return;
  }
  if(!d.path || sim.elapsed>=d.checkAt){
    d.path=route(view,a,p,aisle);
    d.checkAt=sim.elapsed+.52;
  }
  while(d.path.length && gap(a,d.path[0])<.11)d.path.shift();
  const next=d.path[0];
  const walked=next && roomWalkStep(view,a,next.x,next.z,Math.min(gap(a,next),dt*1.95),undefined,null,null,dt);
  if(walked>.002){
    d.stalled=0;
    pose(a,'walk');
    if(!a.visit)a.time+=walked/(a.look?.pace||1.32)-dt;
  }else{
    d.stalled=(d.stalled||0)+dt;
    pose(a,'guard');a.stride=0;face(a,p,dt);
  }
}

// Balance recovers between exchanges. A knockdown is temporary and
// shares the existing room injury solver with ordinary falls.
export function recoil(a,p,action,now,impact=1){
  const move=action.timing,dx=a.x-p.x,dz=a.z-p.z,r=Math.hypot(dx,dz)||1;
  const power=(action.heavy || action.profile.limb==='foot'?2:1)*impact*(action.transfer??1);
  const force=3.4*power+.65*Math.max(0,action.momentum||0);
  const sweep=move.sweep||0,forward=Math.sqrt(1-sweep*sweep);
  const x=(dx*forward+dz*sweep)*force/r,z=(dz*forward-dx*sweep)*force/r;
  loseBalance(a,power,now);
  if(a.hp<=0 || a.reaction?.fall || action.momentum>5.5){
    unsteadyFall(a);
    const landed=a.reaction?.grounded && a.reaction.fall;
    const fall=receiveImpulse(a,x,z,{fall:true,lift:landed?0:a.liftOff,rest:Math.max(.3,a.down-2.2)});
    if(!landed)varyFall(a,fall);
  }else{
    const across=(dx*Math.cos(a.heading||0)-dz*Math.sin(a.heading||0))/r;
    const side=Math.abs(across)>.38?(across>0?'reelRight':'reelLeft'):null;
    stagger(a,x,z,side||move.reaction||(power>1?'stumble':'hitHead'));
  }
  a.clip=a.reaction.clip;a.time=0;a.fade=0;a.once=false;a.stride=0;
}
