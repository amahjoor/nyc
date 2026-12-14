import {PIVOT_SPEED} from './character-physics.js';
import {JOG_PACE,SPRINT_PACE} from './running-motion.js';
import {restingFoot} from './street-stance.js';
import {Vector3} from './vendor/three.module.min.js';
import {qmul,qaxis,qinv,qrot} from './body.js';
import {limbFit} from './limb-fit.js';
import {shoeHeight} from './personal-gait.js';

const X=[1,0,0], Y=[0,1,0];
const clip=(t,a,b)=>Math.max(a,Math.min(b,t));
const ease=t=>{t=clip(t,0,1);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const angle=t=>Math.atan2(Math.sin(t),Math.cos(t));
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const facing=(p,x,z)=>({
  x:p.x+Math.cos(p.angle)*x+Math.sin(p.angle)*z,
  z:p.z+Math.cos(p.angle)*z-Math.sin(p.angle)*x
});

function leg(rig,sign){
  const joint=name=>rig.index.get(name+(sign>0?'_l':'_r'));
  const thigh=joint('thigh'),shin=joint('calf'),foot=joint('foot');
  const length=id=>Math.hypot(...rig.bones[id].t);
  const rest=rig.bind[foot],{x,z}=restingFoot(rig,thigh,foot,sign);
  return {thigh,shin,foot,ball:joint('ball'),sign,rest,
    length:length(shin)+length(foot)-.002,x,z};
}

// All marks travel in world coordinates. Store the projected point of the
// flat sole, so rolling onto a toe doesn't translate the shoe down the road.
function mark(leg,p){
  return {...facing(p,leg.x,leg.z),yaw:p.angle,pitch:0,y:p.y,lift:0};
}

function move(a,b,t){
  return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),y:mix(a.y,b.y,t),
    yaw:a.yaw+angle(b.yaw-a.yaw)*t,pitch:mix(a.pitch,b.pitch,t),lift:mix(a.lift,b.lift,t)};
}

function roll(rig,pitch){
  return rig.stride*(.084*Math.sin(pitch)+(pitch<0?-.055:.149)*(1-Math.cos(pitch)));
}

// Preserve the motion capture's flight and leg recovery. During contact
// the heel and toe are constrained by the fitted boot and actual paving.
function strideTarget(rig,p,fit,l,cycle,floorAt){
  const {speed}=p;
  const duty=speed<JOG_PACE?mix(.547,.303,clip((speed-2.05)/(JOG_PACE-2.05),0,1)):
    mix(.303,.206,clip((speed-JOG_PACE)/(SPRINT_PACE-JOG_PACE),0,1));
  const k=cycle+(l.sign<0?.5:0),phase=k%1,serial=Math.floor(k);
  const ankle=fit.frame(l.foot),axis=qrot(qmul(ankle.q,qinv(l.rest.q)),[0,0,1]);
  const pitch=Math.asin(clip(-axis[1],-.67,.999));
  const flat=facing(p,ankle.p.x,ankle.p.z-roll(rig,pitch));
  const raw={...flat,y:p.y,yaw:p.angle,pitch,lift:Math.max(0,ankle.p.y-shoeHeight(rig,pitch))};
  if(phase<duty && l.released!==serial){
    l.start=null;
    if(!l.anchor || l.serial!==serial){
      l.serial=serial;
      l.anchor={...raw,lift:0};
      const tip=facing(p,ankle.p.x,ankle.p.z+.121*rig.stride);
      l.anchor.y=floorAt?.(tip.x,tip.z,p)??p.y;
    }
    const a=l.anchor;
    const yaw=p.angle+clip(angle(a.yaw-p.angle),-.45,.45);
    const floor=p.y+clip(a.y-p.y,-.14,.16)*ease(phase/(duty*.22));
    // When turning under load, pivot about the forefoot. Keeping the
    // ankle pinned makes the toe swing through the other shoe.
    const pivot=.127*rig.stride;
    let held={x:a.x+pivot*(Math.sin(a.yaw)-Math.sin(yaw)),
      z:a.z+pivot*(Math.cos(a.yaw)-Math.cos(yaw)),yaw,pitch,lift:0,y:floor};
    // Let a trailing toe leave before a turning hip drags the
    // knee straight. The reach limit is continuous on a tight corner.
    const miss=distance(held,raw);
    if(miss>.14){
      const t=miss-.14;
      const release=t*t/((t+.086)*miss);
      held=move(held,raw,release);
      held.y=floor;
      held.lift=0;
    }
    // A quick reversal may catch the new pivot foot halfway down.
    // Finish the interrupted landing instead of snapping to ground.
    if(l.age<.094 && l.anchor.lift>.002){
      held=move(l.anchor,held,ease(l.age/.094));
    }
    l.delta={x:held.x-raw.x,z:held.z-raw.z,y:held.y-p.y,yaw:angle(held.yaw-p.angle)};
    return held;
  }
  l.released=serial;
  const swing=Math.max(0,(phase-duty)/(1-duty));
  if(l.delta && l.serial===serial && swing<.51){
    const w=1-ease(swing/.51);
    raw.x+=w*l.delta.x;raw.z+=w*l.delta.z;
    raw.y+=w*l.delta.y;raw.yaw+=w*l.delta.yaw;
    raw.lift*=ease(swing/.169);
  }
  if(l.start){
    const u=Math.max(ease(l.age/.218),ease((swing-l.since)/(1-l.since)));
    const foot=move(l.start,raw,u);
    foot.lift+=.041*Math.sin(Math.PI*u);
    if(u>=1)l.start=null;
    return foot;
  }
  return raw;
}

// Choose the supporting leg before the captured stride collapses to idle.
// Set down the swinging foot first. Then bring the other alongside it.
function destination(l,p){
  const goal=mark(l,p);
  const lead=p.speed/(26+1.5*p.speed);
  goal.x+=p.velocityX*lead;goal.z+=p.velocityZ*lead;
  return goal;
}
function brake(legs,p){
  const score=l=>l.last.lift+Math.abs(l.last.pitch)*.067+.23*distance(l.last,destination(l,p));
  const support=score(legs[0])<=score(legs[1])?0:1;
  for(const [i,l] of legs.entries()){
    const goal=destination(l,p),d=distance(l.last,goal);
    l.from=l.last;
    // If a run ends in flight, the nearer foot must touch down before
    // the other one can complete a step. Keep its mark under the hip.
    const hold=move(l.from,goal,Math.max(0,1-.315/Math.max(.001,d)));
    hold.lift=0;
    hold.pitch=clip(hold.pitch,-.075,.283);
    l.hold=hold;
    l.delay=i===support;
    l.span=clip(.095+.238*d+.18*l.from.lift,.117,.287);
    l.rise=clip(d*.129,.004,.069);
    l.start=l.anchor=l.delta=null;
  }
  return legs[1-support].span;
}

function finish(l,p,time,first){
  const goal=destination(l,p);
  const t=clip((time-(l.delay?first:0))/l.span,0,1);
  const start=l.delay?move(l.from,l.hold,ease(time/.095)):l.from;
  const toe=move(start,goal,ease(t));
  toe.lift+=l.rise*Math.sin(Math.PI*t)**2;
  return toe;
}

// Preserve knee flexion on the loaded leg. Lower the pelvis only when
// the measured hip-to-ankle distance would otherwise straighten the knee.
function fitSteps(rig,pose,fit,legs,p,shift){
  const c=Math.cos(p.angle),s=Math.sin(p.angle);
  let down=0;
  for(const l of legs){
    const q=l.last,step=roll(rig,q.pitch),dx=q.x-p.x+Math.sin(q.yaw)*step,dz=q.z-p.z+Math.cos(q.yaw)*step;
    const x=dx*c-dz*s,z=dx*s+dz*c;
    // At an abrupt reversal the pivot can pass behind the other knee.
    // Release it before either foot crosses the centre line.
    l.goal=new Vector3(l.sign*Math.max(.042*rig.stride,x*l.sign),shoeHeight(rig,q.pitch)+q.lift+q.y-p.y,z);
    const hip=fit.frame(l.thigh).p;
    const usable=l.length*l.length-(l.goal.x-hip.x-shift)**2-(l.goal.z-hip.z)**2;
    down=Math.max(down,hip.y-l.goal.y-Math.sqrt(Math.max(.01,usable)));
  }
  if(down || shift){
    const root=rig.bones[rig.index.get('pelvis')].parent;
    const offset=qrot(qinv(rig.world[root].q),[shift,-Math.min(down,.089*rig.stride),0]);
    for(let i=0;i<3;i++)pose.pelvis[i]+=offset[i];
  }
  for(const l of legs){
    const {pitch,yaw}=l.last;
    const turn=clip(angle(yaw-p.angle),-.64,.64);
    const q=qmul(qaxis(Y,turn),qmul(qaxis(X,pitch),l.rest.q));
    fit.solve(l.thigh,l.shin,l.foot,l.goal,q,new Vector3(l.sign*.112+.68*turn,0,1));
    pose.q[l.ball]=rig.bones[l.ball].q.slice();
  }
}

// This controller belongs to one live player. Neither collision position
// nor the movement clock is altered by fitting to a particular sidewalk.
export function createFootwork(floorAt){
  let body,legs,previous,elapsed=0,first=null;
  return function step(rig,pose,p,cycle,dt){
    if(!p || rig!==body || dt>.18 || (previous && distance(previous,p)>1.51)){
      body=rig;previous=null;legs=null;first=null;
    }
    if(!p)return;
    if(!legs)legs=[leg(rig,1),leg(rig,-1)];
    const last=previous,still=p.speed<=PIVOT_SPEED;
    previous={x:p.x,z:p.z,y:p.y,angle:p.angle,speed:p.speed};
    if(!last || (still && last.speed<=PIVOT_SPEED && first===null)){
      for(const l of legs)l.last=mark(l,p);
      return;
    }
    // A new acceleration can interrupt the closing step, including on
    // the frame after a reversal. Never pin a boot the player has left.
    const launch=!still && (last.speed<=PIVOT_SPEED || first!==null && p.speed>last.speed+.029);
    if(launch){
      first=null;
      for(const l of legs){
        const k=cycle+(l.sign<0?.5:0),phase=k%1;
        l.serial=Math.floor(k);l.released=null;
        l.anchor=l.delta=l.start=null;
        l.age=0;
        if(phase<.547)l.anchor=l.last;
        else {l.start=l.last;l.since=(phase-.547)/.453;}
      }
    }
    if(first===null && last.speed>PIVOT_SPEED && p.speed<2.32 &&
       (still || p.strideStop && last.speed-p.speed>dt*5.6)){
      first=brake(legs,p);elapsed=0;
    }
    if(first!==null)elapsed+=dt;
    const fit=limbFit(rig,pose);
    let shift=0;
    for(const l of legs){
      l.age=(l.age||0)+dt;
      l.last=first===null?strideTarget(rig,p,fit,l,cycle,floorAt):finish(l,p,elapsed,first);
      if(first!==null){
        const u=clip((elapsed-(l.delay?first:0))/l.span,0,1);
        shift-=l.sign*.024*Math.sin(Math.PI*u)*rig.stride;
      }
    }
    fitSteps(rig,pose,fit,legs,p,shift);
    if(first!==null && elapsed>=first+Math.max(legs[0].span,legs[1].span))first=null;
  };
}
