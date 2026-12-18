import {trafficAtHeight} from './road-level.js';
import {junctionSpeed} from './traffic-junction.js';
import {trafficSpeed} from './traffic-motion.js';

// A low-speed manoeuvre for a genuinely obstructed lane. The driver
// still owns the same road, booked route and next turn throughout.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

function movingObjects(sim,car,range){
  const nearby=[];
  function add(other,body){
    if(!other || other===car || other.gone || !trafficAtHeight(other,car.y))return;
    const speed=other.parked?0:other.speed||0;
    const reach=range+Math.abs(speed)*5;
    if(Math.abs(other.x-car.x)>reach || Math.abs(other.z-car.z)>reach)return;
    const angle=other.heading??other.angle??0;
    const sin=Math.sin(angle),cos=Math.cos(angle);
    const bike=other.edge?.lane || other.pedal!=null;
    const width=body?body==='bus'?1.36:(other.identity?.asset?.design?.W??1.94)*.5:bike?.53:.42;
    const length=body?body==='bus'?6.25:(other.identity?.asset?.design?.L??4.6)*.5:bike?1:width;
    nearby.push({actor:other,sin,cos,width,axle:length-width,
      vx:other.gaitX??(body?sin*speed:other.velocityX??sin*speed),
      vz:other.gaitZ??(body?cos*speed:other.velocityZ??cos*speed)});
  }
  for(const c of sim.cars)add(c,true);
  for(const b of sim._roadBuses||[])add(b,'bus');
  for(const p of sim._walkers||[])add(p,false);
  if(!sim.room && !['drive','passenger'].includes(sim.player.mode))add(sim.player,false);
  return nearby;
}

// Test both axles and the middle of the car against a capsule aligned
// with each occupied vehicle, bicycle or pedestrian. Predict moving
// traffic on both sides of the expected arrival time, including behind.
function overlaps(p,objects,seconds,leaving=null){
  const sin=Math.sin(p.angle),cos=Math.cos(p.angle);
  for(const o of objects){
    const x=p.x-o.actor.x,z=p.z-o.actor.z;
    const moving=Math.abs(o.vx)+Math.abs(o.vz)>.25;
    // A close bumper can already be inside the comfort margin. A
    // straight reverse may increase that gap, never close it further.
    if(leaving && x*x+z*z<25){
      const u=leaving.x-o.actor.x,v=leaving.z-o.actor.z;
      // The car can also be nose-to-door at a shallow angle. In a
      // straight reverse every axle sample must open up a gap.
      if(u*sin+v*cos<0 && u*u+v*v<22 && [-1,0,1].every(j=>{
        const a=u+sin*j*1.17,b=v+cos*j*1.17;
        const f=clamp(a*o.sin+b*o.cos,-o.axle,o.axle);
        const q=a-f*o.sin,r=b-f*o.cos;
        return q*sin+r*cos<0 && (!moving || q*o.vx+r*o.vz<=0);
      }))continue;
    }
    const radius=o.width+1.11,reach=o.axle+radius+1.24;
    for(let k=0;k<(moving?4:1);k++){
      const t=k===0?0:k===1?seconds:k===2?Math.max(0,seconds-.52):seconds+.52;
      const dx=x-t*o.vx,dz=z-t*o.vz;
      if(Math.abs(dx)>reach || Math.abs(dz)>reach)continue;
      for(let j=-1;j<=1;j++){
        const ax=dx+sin*1.17*j,az=dz+cos*1.17*j;
        const v=clamp(ax*o.sin+az*o.cos,-o.axle,o.axle);
        if((ax-v*o.sin)**2+(az-v*o.cos)**2<radius*radius)return true;
      }
    }
  }
  return false;
}

function clearGround(sim,car,p){
  if(sim._unsupportedDeckExit(car,p.x,p.z,'drive'))return false;
  const hit=sim._carContact(p.x,p.z,p.angle,car);
  if(!hit)return true;
  if(hit.kind!=='prop' || !hit.body)return false;
  const old=sim._carContact(car.x,car.z,car.angle,car);
  return old?.body===hit.body && old.depth>hit.depth+.00001;
}

// Cubic Hermite lane change with the actual entry heading as the first
// tangent. No spin in place, even when a bumper starts against a post.
function change(d,run,from,slope,to){
  const t=d/run,u=1-t,diff=to-from;
  const side=from+diff*t*t*(3-2*t)+slope*run*u*u*t;
  const rate=6*diff*t*u/run+slope*u*(1-3*t);
  return {side,rate};
}

function candidate(sim,car,frame,shift,back,end,objects){
  const {edge,lane,station,sin,cos,width,side,entry}=frame;
  const turn=delta(edge.angle,car.angle);
  const start=station-back*Math.cos(turn),initial=side-back*Math.sin(turn);
  const out=clamp(4.05+Math.abs(shift-initial)*.94,4.4,8.6);
  const hold=Math.max(start+out+1,station+end);
  const merge=hold+Math.max(5,4.2+Math.abs(shift));
  if(merge>edge.length-1.8 || start<.1)return null;
  const points=[],allowVerge=car.hired && car.rideHurry && !car.transportId;
  const originSide=(car.x-edge.from.x)*cos-(car.z-edge.from.z)*sin;
  let previous=car,length=0,verge=false;
  function add(p,reverse){
    const step=Math.hypot(p.x-previous.x,p.z-previous.z);
    if(step<.0001)return true;
    const curvature=delta(previous.angle,p.angle)/step;
    if(Math.abs(curvature)>.41)return false;
    const surface=sim.trafficSurface?.(p.x,p.z);
    const signed=(p.x-edge.from.x)*cos-(p.z-edge.from.z)*sin,center=Math.abs(signed);
    if(surface && surface!=='road' && surface!=='sidewalk')return false;
    const rx=Math.cos(p.angle)*.95,rz=-Math.sin(p.angle)*.95;
    const left=sim.trafficSurface?.(p.x+rx,p.z+rz);
    const right=sim.trafficSurface?.(p.x-rx,p.z-rz);
    // The kerb survey can put a bay outside the nominal street width.
    // A tyre already at that edge may follow it while pulling away.
    const leavingBay=center>width-.99 && signed*originSide>0 && center<=Math.abs(originSide)+.04 && surface==='road' &&
      (left==='road' || right==='road');
    if(!leavingBay && (surface==='sidewalk' || left==='sidewalk' || right==='sidewalk')){
      if(!allowVerge || center>width+1.35)return false;
      verge=true;
    }else if(!leavingBay && center>width-.99 && (left!=='road' || right!=='road'))return false;
    const at=(length+step)/3.15+(reverse||back?1.35:0);
    if(overlaps(p,objects,at,reverse?car:null) || !clearGround(sim,car,p))return false;
    length+=step;
    points.push({...p,length,reverse,curvature});
    previous=p;
    return true;
  }
  for(let i=1,n=Math.ceil(back/.37);i<=n;i++){
    const d=back*i/n;
    if(!add({x:car.x-Math.sin(car.angle)*d,z:car.z-Math.cos(car.angle)*d,angle:car.angle},true))return null;
  }
  const reverseEnd=length;
  for(let i=1,n=Math.ceil((merge-start)/.42);i<=n;i++){
    const d=start+(merge-start)*i/n;
    const ref=sim._lanePoint(edge,d/edge.length,lane);
    const lateral=d<start+out?change(d-start,out,initial,entry,shift):
      d<=hold?{side:shift,rate:0}:change(d-hold,merge-hold,shift,0,0);
    if(!add({x:ref.x+cos*lateral.side,z:ref.z-sin*lateral.side,angle:edge.angle+Math.atan(lateral.rate)},false))return null;
  }
  if(!points.length)return null;
  return {edge,lane,points,length,reverseEnd,verge,side:Math.sign(shift-initial),start:sim.elapsed,d:0,index:0,
    origin:{x:car.x,z:car.z,angle:car.angle,length:0},stopped:0,check:0};
}

function choose(sim,car){
  const edge=car._edge,lane=car._lane||0;
  const projection=sim._laneProjection(edge,lane,car);
  const turn=delta(edge.angle,car.angle);
  if(Math.abs(turn)>.63)return null;
  const sin=Math.sin(edge.angle),cos=Math.cos(edge.angle);
  const station=projection.t*edge.length;
  const side=(car.x-projection.x)*cos-(car.z-projection.z)*sin;
  const frame={edge,lane,station,sin,cos,side,entry:Math.tan(turn),width:(edge.road.width??9)*.5};
  const objects=movingObjects(sim,car,34);
  // Stay outside the last bumper of a short queue before merging back.
  let end=7.25;
  for(const o of objects){
    const dx=o.actor.x-car.x,dz=o.actor.z-car.z,along=dx*sin+dz*cos;
    if(along<0 || along>19 || Math.abs(side+dx*cos-dz*sin)>o.width+1.2 || Math.hypot(o.vx,o.vz)>.7)continue;
    end=Math.max(end,along+o.axle+o.width+1.2);
  }
  const leftFirst=side<.25?1:-1;
  let alternative=null;
  const offsets=[2.35,3.05,1.84,3.64,4.28];
  if(Math.abs(side)>1.6)offsets.unshift(0);
  for(const back of [0,1.35,2.65,3.9]){
    for(const offset of offsets){
      for(const sign of [leftFirst,-leftFirst]){
        const plan=candidate(sim,car,frame,offset*sign,back,end,objects);
        if(!plan)continue;
        if(!plan.verge)return plan;
        alternative??=plan;
      }
    }
  }
  return alternative;
}

export function noteBlockage(sim,car,leader,walker,signal,dt){
  // A queue for a light, a moving pedestrian, or a passenger at the
  // curb isn't evidence of an obstruction.
  const fixed=car._stuckTime>.24 || car._contactUntil>sim.elapsed;
  if(car.speed>.51 || car.siren || car.errand || car.cabBay || car.threat || car.parked || !car._edge ||
     car._cruise<.5 || signal<.6){
    car._jam=0;return;
  }
  const stopped=leader && Math.abs(leader.speed||0)<.42 && (leader.parked || leader.destroyed ||
    leader.controlled || leader._crewOut || leader._jam>4 || !leader._edge && !leader.route);
  const waiting=walker && Math.hypot(walker.gaitX??walker.velocityX??walker.speed??0,walker.gaitZ??walker.velocityZ??0)<.4;
  if(!fixed && !stopped && !waiting){car._jam=0;return;}
  car._jam=(car._jam||0)+dt;
  if(car._jam>(car.hired?1:3))car._edge._blockedAt=sim.elapsed;
  // An unmeasured road has no guarantee that a second car can fit.
  if(!sim.trafficSurface && !car.hired && !waiting && !fixed)return;
  // Let a lane change start normally. If a pedestrian has stopped
  // in front of the original lane the merge can itself need a reverse.
  if(car._merge?.committed && !fixed && sim.elapsed-car._merge.since<3)return;
  if(car._jam<(car.rideHurry?.75:car.hired?1.9:fixed?1.2:3.3) || car._retryPass>sim.elapsed)return;
  car._retryPass=sim.elapsed+1.12+(car._pace??.5)*.6;
  const plan=choose(sim,car);
  if(!plan)return;
  car._bypass=plan;
  car._merge=car._turn=car._nextTurn=car._finishingTurn=car._ridePlan=null;
  car._jam=car._held=car._wait=car._launchDelay=0;
}

export function driveDetour(sim,car,dt){
  const plan=car._bypass;
  const {edge,lane,points,length,reverseEnd}=plan;
  if(edge!==car._edge || car.siren || car.threat || car.parked || car._cruise<.5 ||
      plan.stopped>2.6 || Math.hypot(car.x-plan.origin.x,car.z-plan.origin.z)>length+1){
    car._bypass=null;return false;
  }
  car.indicator=(sim.elapsed-plan.start)%.8<.4?plan.side*(plan.d>length*.67?-1:1):0;
  const reverse=plan.d<reverseEnd-.0001,remaining=(reverse?reverseEnd:length)-plan.d;
  let limit=reverse?1.2:plan.verge?1.75:car.rideHurry?5.6:3.8;
  if(!reverse)limit=Math.min(limit,junctionSpeed(sim,car,edge,lane,sim._lanePoint(edge,1,lane),car._pace??.5,2.35));
  if(sim.elapsed<plan.start+.44 || plan.gearAt>sim.elapsed)limit=0;
  if(reverse)limit=Math.min(limit,Math.sqrt(4.5*remaining));
  // Recheck moving hazards as the wheel follows the chosen track. A
  // person stepping into the gap after signalling still has priority.
  plan.check-=dt;
  if(plan.check<=0){
    plan.check=.085;
    plan.clear=Infinity;
    const objects=movingObjects(sim,car,14);
    for(let i=plan.index;i<points.length && points[i].length-plan.d<9;i++){
      const p=points[i],d=p.length-plan.d;
      if(p.reverse!==reverse)break;
      if(overlaps(p,objects,d/Math.max(1.4,Math.abs(car.speed)),reverse?car:null) || !clearGround(sim,car,p)){
        plan.clear=Math.max(0,p.length-.56);break;
      }
    }
  }
  const room=Math.max(0,plan.clear-plan.d);
  limit=Math.min(limit,Math.sqrt(room*5),room*2);
  const before=Math.abs(car.speed);
  car.speed=before;
  trafficSpeed(car,limit,car._pace??.5,dt,room);
  car.braking=car.speed<before || limit<.22;
  car.reversing=reverse;
  plan.stopped=car.speed<.08?(plan.stopped+dt):0;
  const step=Math.min(remaining,room,car.speed*dt);
  car.speed=(reverse?-1:1)*Math.min(car.speed,room/dt);
  if(step<=0)return true;
  plan.d+=step;
  while(plan.index+1<points.length && points[plan.index].length<plan.d)plan.index++;
  const a=points[plan.index-1]??plan.origin,b=points[plan.index];
  const mix=clamp((plan.d-a.length)/(b.length-a.length),0,1);
  car.x=a.x+(b.x-a.x)*mix;
  car.z=a.z+(b.z-a.z)*mix;
  car.angle=a.angle+delta(a.angle,b.angle)*mix;
  car._steering=Math.atan(2.64*b.curvature);
  car.yawRate=b.curvature*car.speed;
  car.lateralAcceleration=car.speed*car.yawRate;
  if(step>=remaining-.0001){
    if(reverse){
      car.speed=0;car.reversing=false;plan.d=reverseEnd;plan.gearAt=sim.elapsed+.31;plan.check=0;
      if(plan.index+1<points.length && b.reverse)plan.index++;
    }else{
      car._bypass=null;car._stuckTime=0;car._touching=false;car._steering=0;car.indicator=0;
    }
  }
  return true;
}

// Two stopped vehicles at a crossing: if the car's front corner is in
// the bus's way, let it make room. Check the entire retreat and room for
// a pedestrian or bike coming up the back on every step.
export function backFromBus(sim,car,bus,gap,dt){
  const distance=Math.min(1.12,.71-gap);
  if(distance<=0 || car.speed>.15 || car._loose || car._bypass || car._crewOut ||
     car.parked || car.threat || car.errand || car.cabBay || car._response?.brake)return false;
  const sin=Math.sin(car.angle),cos=Math.cos(car.angle);
  const objects=movingObjects(sim,car,10).filter(o=>o.actor!==bus);
  const p={angle:car.angle};
  for(const amount of [.38,.75,1]){
    p.x=car.x-sin*distance*amount;p.z=car.z-cos*distance*amount;
    if(!clearGround(sim,car,p) || overlaps(p,objects,distance*amount/.81))return false;
  }
  car.speed=-Math.min(.93,distance/dt,Math.max(0,-car.speed)+dt*1.84);
  car.braking=false;car.reversing=true;
  car._steering=car.yawRate=car.lateralAcceleration=car.longitudinalAcceleration=0;
  car._jam=car._wait=car._launchDelay=0;
  car.x+=sin*car.speed*dt;car.z+=cos*car.speed*dt;
  return true;
}
