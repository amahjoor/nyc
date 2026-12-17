import * as THREE from './vendor/three.module.min.js';
import {basketballLayout,jumpLift} from './basketball.js';
import {basketballPose} from './basketball-motion.js';
import {courtRegulars} from './basketball-regulars.js';
import {courtBench} from './court-hardware.js';
import {createPickupMatch,fromCourt} from './pickup-match.js';
import {ballTexture,pickupFrame,pickupHeading} from './pickup-play.js';

export function warmupAssets(){
  return {geometry:new THREE.SphereGeometry(.12,20,12),
    material:new THREE.MeshStandardMaterial({map:ballTexture(true),roughness:.83})};
}

function animate(actor,clip,time,dt,base,weight){
  if(clip!==actor.clip){
    actor.from=actor.clip;actor.fromTime=actor.time;actor.fade=actor.from?1:0;actor.clip=clip;
  }
  actor.time=time;
  if(weight){actor.from=base;actor.fromTime=actor.gait;actor.fade=1-weight;}
  else actor.fade=Math.max(0,actor.fade-dt*7);
}
function face(actor,angle,dt){
  const d=angle-actor.heading;
  actor.heading+=Math.atan2(Math.sin(d),Math.cos(d))*(1-Math.exp(-dt*13));
}

// Run an ordinary AI game during free roam. It has the same ball contacts,
// crossovers, releases and rebounds as pickup. The street player has no
// reserved slot until they actually join. No lobby seat or clock is needed.
export function createBasketballLife(court,assets,floor,sound,swish){
  const locals=courtRegulars(court),bench=courtBench(court),target=basketballLayout(court);
  const ball=new THREE.Mesh(assets.geometry,assets.material);
  ball.name='Playground basketball';ball.castShadow=true;
  const spin=new THREE.Vector3();
  const actors=[],people=locals.map((regular,i)=>({
    regular:regular.id,shotOwner:regular,look:regular.look,heading:0,gait:regular.phase,
    clip:'idle',time:regular.phase,sitting:i===6 || i===7,requiresFigure:true
  }));
  const practice=createPickupMatch(court);
  practice.start();
  // Neighbouring courts shouldn't tip off in synchrony.
  for(let i=0;i<4+Math.floor(locals[0].phase*.75);i++)practice.advance(.24);
  const sidelines=people.map((actor,i)=>{
    const u=actor.sitting?bench.u+(i===6?-.52:.52):i>=8?bench.u+1.71+(i-8)*1.05:
      court.length*(i-2.5)*.112;
    const v=actor.sitting?bench.v:i>=8?target.side+.08:-target.side-.16;
    if(actor.sitting)actor.seat={seatKind:'bench',seatHeight:bench.height};
    return fromCourt(court,u,v);
  });
  const benchCenter=fromCourt(court,bench.u,bench.v);
  let clock=0,lastImpact=-1,lastAction=-1,match=null;
  function sideline(actor,i,at,dt){
    actor.pickupHands=null;
    const goal=sidelines[i];
    if(actor.x==null)Object.assign(actor,goal);
    const dx=goal.x-actor.x,dz=goal.z-actor.z,d=Math.hypot(dx,dz);
    const jogging=d>.075;
    if(jogging){
      const step=Math.min(d,dt*Math.min(3.6,d*2+1.2));
      actor.x+=dx/d*step;actor.z+=dz/d*step;actor.gait+=step/3.3;
      face(actor,Math.atan2(dx,dz),dt);
      animate(actor,d<1.1?'walk':'jog',actor.gait,dt);
    }else{
      const look=Math.atan2(at.x-actor.x,at.z-actor.z);
      if(actor.sitting){
        const ahead=pickupHeading(court,{aimU:0,aimV:-1}),delta=look-ahead;
        actor.heading=ahead+Math.atan2(Math.sin(delta),Math.cos(delta))*.12;
        const talk=(clock+locals[i].phase)%14;
        animate(actor,talk<3.2 && people.length>7?'sitTalk':'sit',talk,dt);
      }else{
        face(actor,look,dt);
        const elapsed=clock-(actor.cheerAt??-100),phase=(clock+locals[i].phase)%18;
        if(elapsed>0 && elapsed<1.28)animate(actor,'basketballCelebrate',elapsed,dt);
        else if(phase<3)animate(actor,'soccerShoulderRoll',phase,dt);
        else if(phase>14.8)animate(actor,i%2?'soccerCalfLeft':'soccerCalfRight',phase-14.8,dt);
        else animate(actor,'idle',phase,dt);
      }
    }
    actor.y=actor.sitting?floor(benchCenter.x,benchCenter.z):floor(actor.x,actor.z);
    actors.push(actor);
  }
  function active(actor,p,b,dt,visual=p){
    const at=fromCourt(court,visual.u,visual.v),height=floor(at.x,at.z);
    const speed=Math.hypot(p.du,p.dv),owns=p.id===b.owner;
    if(actor.x==null)actor.heading=pickupHeading(court,p);
    Object.assign(actor,at);actor.y=height+jumpLift(p);
    face(actor,pickupHeading(court,p),dt);
    actor.gait+=dt*(speed<.15?1:speed/(speed>4.65?6.25:speed>2.3?3.75:1.48));
    const gait=speed>4.65?'sprint':speed>2.3?'jog':speed>.15?'walk':'idle';
    const pose=basketballPose(p,owns,speed,actor.gait);
    animate(actor,pose?.clip??gait,pose?.time??actor.gait,dt,gait,pose?.weight);
    actor.pickupHands=null;
    if(owns){
      const dx=ball.position.x-at.x,dz=ball.position.z-at.z,c=Math.cos(actor.heading),s=Math.sin(actor.heading);
      const hand=p.dribblePhase<.5?p.dribbleFrom:p.dribbleHand;
      actor.pickupHands={x:dx*c-dz*s,y:ball.position.y-actor.y,z:dx*s+dz*c,
        dribbleHand:p.gather || p.delivery || p.catchPoint?null:hand<0?'l':'r',
        releaseHand:p.delivery && ['release','layup'].includes(p.action)?(p.dribbleHand<0?'l':'r'):null};
    }
    actors.push(actor);
  }
  let frame=null;
  return {
    actors,ball,locals,
    update(dt,pickup,injured,watch){
      actors.length=0;
      clock+=dt;
      const stopped=!watch && people.some(a=>injured(a.shotOwner));
      if(!pickup && !watch && !stopped){
        if(practice.phase==='finished')practice.start();
        practice.advance(dt);
      }
      const state=pickup || watch?.state || practice,b=state.ball;
      frame=watch?pickupFrame(frame,state,dt,true,(performance.now()-watch.received)/1000):null;
      const position=frame?.ball??b,at=fromCourt(court,position.u,position.v);
      ball.visible=!pickup;
      const mode=pickup?1:watch?2:0;
      if(mode!==match){lastImpact=lastAction=-1;match=mode;}
      if(!pickup){
        ball.position.set(at.x,floor(at.x,at.z)+position.y,at.z);
        const speed=Math.hypot(b.du,b.dv);
        if(speed>.02 && !stopped){
          const dx=b.du*Math.cos(court.angle)-b.dv*Math.sin(court.angle);
          const dz=b.du*Math.sin(court.angle)+b.dv*Math.cos(court.angle);
          spin.set(dz,0,-dx).normalize();
          ball.rotateOnWorldAxis(spin,dt*speed*(b.shot?-2.2:3.7));
        }
        if(b.strikeTick!=null && b.strikeTick!==lastAction){
          lastAction=b.strikeTick;sound('basketball','contact',ball.position,.55);
        }
      }
      if(b.impact && b.impact.tick!==lastImpact){
        lastImpact=b.impact.tick;
        if(!pickup)sound('basketball',b.impact.kind,ball.position,b.impact.force*.68);
        if(b.impact.kind==='score'){
          if(!pickup)swish();
          for(const [i,a] of people.entries())a.cheerAt=clock+.04+locals[i].phase*.023;
        }
      }
      for(const [i,a] of people.entries()){
        const player=state.players[i];
        if(player?.user===null){
          if(!pickup)active(a,frame?.handler?.id===i?frame.handler:player,b,stopped?0:dt,frame?.players[i]);
          else Object.assign(a,fromCourt(court,player.u,player.v),{heading:pickupHeading(court,player)});
        }else sideline(a,i,at,dt);
      }
    }
  };
}
