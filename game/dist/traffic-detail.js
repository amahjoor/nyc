import {phaseAt} from './signal-plan.js';

const clamp=(x,limit)=>Math.max(-limit,Math.min(x,limit));
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function attend(actor,yaw,pitch,dt){
  const delta=turn(actor.heading,yaw);
  actor.heading+=clamp(delta,dt*2.38);
  const job=actor.traffic;
  job.look=clamp(turn(actor.heading,yaw),.68);
  job.dip=pitch;
}

// Only look down the live approach. Once the signal changes an officer
// finishes the stop, checks the cross street and brings traffic through.
export function directTraffic(actor,time,dt){
  const {junction,approaches=[],hash}=actor.post;
  const phase=phaseAt(junction.plan,time),{elapsed,remaining,name}=phase;
  const green=name.startsWith('green'),yellow=name.startsWith('yellow');
  const crossing=name.endsWith('1')||name==='walk';
  const axis=junction.plan.axis+(crossing?Math.PI/2:0);
  const sin=Math.sin(axis),cos=Math.cos(axis);
  let focus=null,near=26;
  for(const car of approaches){
    if(car.parked||car.destroyed||Math.abs((car.y??actor.y)-actor.y)>2.1)continue;
    const x=car.x-junction.x,z=car.z-junction.z;
    const ahead=x*sin+z*cos,across=Math.abs(x*cos-z*sin);
    if(Math.abs(ahead)<2 || across>7 || Math.abs(ahead)>near)continue;
    if(Number.isFinite(car.angle) && Math.cos(car.angle-axis)*ahead>0)continue;
    focus=car;near=Math.abs(ahead);
  }
  const job=actor.traffic??={look:0,scan:0};
  // Don't switch arms every time two cars pass on opposing approaches.
  if(job.crossing!==crossing || !job.chosen && focus){
    const aim=focus||actor;
    const side=(aim.x-junction.x)*sin+(aim.z-junction.z)*cos;
    job.axis=axis+(side<0?Math.PI:0);job.crossing=crossing;job.chosen=!!focus;
  }
  const face=job.axis,seen=focus?Math.atan2(focus.x-actor.x,focus.z-actor.z):face;
  const scanning=.31*Math.sin(.97*time+hash)+.14*Math.sin(1.9*time);
  const look=focus && Math.cos(seen-face)>.25?clamp(turn(face,seen),.52):scanning;
  job.scan+=clamp(look-job.scan,dt*1.75);
  attend(actor,face+.18*job.scan,.065+.02*Math.sin(time*1.71),dt);
  job.look=clamp(job.look+job.scan,.75);
  const facing=ease(1-Math.abs(turn(actor.heading,face))/.87);
  // Two distinct sweeps, with the hand dropping between groups of cars.
  const t=elapsed%5.8;
  job.wave=green && (elapsed<2.7 || focus)?facing*ease(t/.4)*ease((2.59-t)/.46)*ease(remaining/.42):0;
  job.sweep=.5-.5*Math.cos(t*5.7);
  job.stop=yellow?facing*ease(elapsed/.39)*ease(remaining/.65):0;
  job.device=null;
}

export function inspectParking(actor,dt){
  const {target,hash}=actor.post;
  const job=actor.traffic??={look:0};
  const t=job.elapsed=(job.elapsed||0)+dt;
  const plate=(actor.visits%2?1:-1)*1.6;
  const dx=target.x+Math.sin(target.angle||0)*plate-actor.x;
  const dz=target.z+Math.cos(target.angle||0)*plate-actor.z;
  const lift=ease((t-.82)/.6)*ease((actor.pause-.25)/.54);
  const writing=ease((t-1.35)/.43)*ease((actor.pause-.79)/.27);
  const down=ease(t/.54)*(1-lift);
  attend(actor,Math.atan2(dx,dz),down*(.28+.06*Math.cos(t*3)),dt);
  job.device=lift>0?{seed:(hash%61)/61,time:t-1.2,lift,typing:writing,rose:false,pocket:lift}:null;
}
