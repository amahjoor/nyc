import * as THREE from './vendor/three.module.min.js';
import { dress, seeded } from './crowd.js';
import { courtTargets, createSoccerPractice, fromCourt, toCourt } from './pickup-match.js';
import { ballTexture, pickupHeading, soccerPose } from './pickup-play.js';

export function soccerBench(court) {
  return {u:-Math.min(5,court.length*.12),v:court.width*.481,height:.45};
}

export function soccerPracticeAssets() {
  return {
    geometry:new THREE.SphereGeometry(.11,16,10),
    material:new THREE.MeshStandardMaterial({map:ballTexture(false),roughness:.83}),
  };
}

export function createSoccerFieldLife(court,focus,assets,heightAt,sound) {
  const random=seeded(Math.round(court.x*173+court.z*941));
  const towards=toCourt(court,focus.x,focus.z).u;
  const defaultEnd=random()<.5;
  const turnField=Math.abs(towards)>3?towards<0:defaultEnd;
  const pitch=turnField?{...court,angle:court.angle+Math.PI}:court;
  const practice=createSoccerPractice(pitch);
  const ball=new THREE.Mesh(assets.geometry,assets.material),roll=new THREE.Vector3();
  ball.name='Soccer practice ball';ball.castShadow=true;
  const actors=practice.players.map((player,i)=>({look:dress('athletic',random),heading:pickupHeading(pitch,player),
    gait:i*.23,requiresFigure:true}));
  for(const player of practice.players)player.carryHeight=actors[player.id].look.height*.54;
  function place(actor,frame,u,v){
    const {x,z}=fromCourt(frame,u,v);
    Object.assign(actor,{x,z,y:heightAt(x,z)});
    return actor;
  }
  const bench=soccerBench(court),sitHeading=pickupHeading(court,{aimU:0,aimV:-1}),sitters=[];
  const benchWorld=fromCourt(court,bench.u,bench.v);
  for(const offset of [-.53,.53]){
    const sitter={look:dress(random()<.66?'athletic':'casual',random),heading:sitHeading+(random()-.5)*.22,
      sitting:true,seat:{seatKind:'bench',seatHeight:bench.height},requiresFigure:true};
    place(sitter,court,bench.u+offset,bench.v);
    sitter.y=heightAt(benchWorld.x,benchWorld.z);
    sitters.push(sitter);
  }
  actors.push(...sitters);
  const routines=[['soccerCalfLeft',3.2],['soccerShoulderRoll',3],['soccerCalfRight',3.2]];
  const warmups=[{u:bench.u-2.35,v:courtTargets(court).side-1.3,aimU:.24,aimV:-.97,time:.2+random()*.4,next:1,clip:'soccerCalfLeft',duration:3.2},
    {u:bench.u+2.35,v:courtTargets(court).side-1.65,aimU:-.49,aimV:-.87,time:0,next:1,clip:'idle',duration:1.7+random()*2}];
  for(const warmup of warmups){
    warmup.actor=place({look:dress('athletic',random),heading:pickupHeading(court,warmup),requiresFigure:true},court,warmup.u,warmup.v);
    warmup.actor.y+=.036;
    actors.push(warmup.actor);
  }
  let lastStrike=-1,lastImpact=-1;

  function animate(actor,clip,time,dt,from,weight){
    if(actor.clip!==clip){
      actor.from=actor.clip;actor.fromTime=actor.time;actor.fade=actor.from?1:0;
      actor.clip=clip;
    }
    actor.time=time;
    if(weight){actor.from=from;actor.fromTime=actor.gait;actor.fade=1-weight;}
    else actor.fade=Math.max(0,actor.fade-dt*6);
  }

  return {ball,actors,sitters,
    refreshTerrain(){
      const benchY=heightAt(benchWorld.x,benchWorld.z);
      for(const sitter of sitters)sitter.y=benchY;
      for(const {actor} of warmups)actor.y=heightAt(actor.x,actor.z)+.036;
    },
    update(dt,focus,previous){
      const travel=previous?Math.hypot(focus.x-previous.x,focus.z-previous.z):0;
      const nearGround=travel>.55*dt && travel<=10*dt && focus.mode==='walk' && focus.grounded && !focus.reaction && !focus.move
        && Math.abs(focus.y-heightAt(focus.x,focus.z))<.24 && Math.abs(previous.y-heightAt(previous.x,previous.z))<.24;
      const visitor=dt>0 && nearGround?{seconds:dt,from:toCourt(pitch,previous.x,previous.z),to:toCourt(pitch,focus.x,focus.z)}:null;
      practice.advance(dt,visitor);
      const b=practice.ball,pos=fromCourt(pitch,b.u,b.v);
      ball.position.set(pos.x,heightAt(pos.x,pos.z)+b.y,pos.z);
      for(const player of practice.players){
        const actor=place(actors[player.id],pitch,player.u,player.v);
        actor.y+=.036;
        const heading=pickupHeading(pitch,player),delta=heading-actor.heading;
        actor.heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*17));
        const speed=Math.hypot(player.du,player.dv);
        const gait=speed>5.35?'sprint':speed>2.3?'jog':speed>.15?'walk':'idle';
        actor.gait+=dt*(speed<.15?1:speed<2.3?Math.max(.26,speed/1.48):speed/(speed>5.35?5.4:3.75));
        const pose=player.practicePose??soccerPose(player,speed,actor.gait);
        animate(actor,pose?.clip??gait,pose?.time??actor.gait,dt,gait,pose?.weight);
        actor.soccerGrip=practice.hand?.player===player.id && practice.hand.weight>0
          ? {point:ball.position,weight:practice.hand.weight}:null;
      }
      for(const warmup of warmups){
        warmup.time+=dt;
        if(warmup.time>=warmup.duration){
          warmup.time=0;
          if(warmup.clip==='idle')[warmup.clip,warmup.duration]=routines[warmup.next++%routines.length];
          else{warmup.clip='idle';warmup.duration=5+random()*8;}
        }
        animate(warmup.actor,warmup.clip,warmup.time,dt);
      }
      const speed=Math.hypot(b.du,b.dv);
      if(speed>.025){
        const motion=fromCourt({...pitch,x:0,z:0},b.du,b.dv);
        roll.set(motion.z,0,-motion.x).normalize();
        ball.rotateOnWorldAxis(roll,speed*dt/.11*(b.y>.14?.23:1));
      }
      if(b.strikeTick!==lastStrike && b.strikeKind==='shot'){
        lastStrike=b.strikeTick;sound('soccer','contact',ball.position,.65);
      }
      if(b.impact && b.impact.tick!==lastImpact){
        lastImpact=b.impact.tick;sound('soccer',b.impact.kind,ball.position,b.impact.force*.75);
      }
    },
  };
}
