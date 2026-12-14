import {clearTravel} from './pedestrian-motion.js';

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Derive the response from the walker, not frame order or the crowd's
// random stream. A shopper coming through a door already has momentum.
function begin(person,course){
  const {height=1.76,pace=1.4,member=0}=person.look;
  const seed=(Math.imul(Math.round(height*1e6)+member*3217,0x6b43a9b5)>>>0)/4294967296;
  const spring=clamp(.5+(pace-1.4)*.88+(seed-.5)*.73,0,1);
  const exit=person.robbery && person.clip==='jog';
  const velocity=Math.hypot(person.gaitX||0,person.gaitZ||0);
  if(!Number.isFinite(person.heading))person.heading=course;
  return {
    speed:exit?Math.max(2.35,velocity):Math.min(velocity,4.5),
    pace:(exit?4.45:3.62)+1.46*spring,acceleration:7.8+3.2*spring,
    shoulder:seed<.5?-1:1,check:seed<.66?1.27+seed*2.1:Infinity,
    side:seed<.5?-1:1,hold:0,planIn:0,course,braced:false,
    // A person who has just finished getting up has already braced.
    windup:exit || person.limp?-.09:.035+seed*.129,age:0,turn:0,bank:0,drive:0,
  };
}

// A runner needs room beyond this frame's step, especially by a wall.
// Walk the same short intervals that will be checked during the step.
function room(person,heading,reach,others,allowed){
  const dx=Math.sin(heading),dz=Math.cos(heading);
  const clear=clearTravel(person,dx,dz,reach,others);
  // A ray grazing a corner can clear the wall again before the first
  // sample. Test a shoe-length step and the first few centimetres too.
  if(clear>.06 && !allowed(person.x+dx*.024,person.z+dz*.024))return 0;
  const n=Math.ceil(clear/.236);
  for(let k=1;k<=n;k++){
    const t=clear*k/n;
    if(!allowed(person.x+dx*t,person.z+dz*t))return clear*(k-1)/n;
  }
  return clear;
}

const detours=[.44,-.44,.78,-.78,1.05,-1.05,1.44,-1.44,1.67,-1.67,2.19,-2.19];
function choose(person,h,course,others,allowed){
  const reach=1.36+.22*h.speed;
  // If a step failed at a sharp corner, recheck the same distance
  // before accepting a longer line that happens to miss the corner.
  const path=angle=>{
    if(h.denied && !allowed(person.x+Math.sin(angle)*h.denied,person.z+Math.cos(angle)*h.denied))return 0;
    return room(person,angle,reach,others,allowed);
  };
  const direct=path(course);
  // Finish the sidestep, even when the direct path clears for a frame.
  if(h.hold>0 && direct<reach && path(h.course)>=reach*.45)return h.course;
  if(direct>=reach)return course;
  let best=direct/reach,steer=course;
  for(const offset of detours){
    const candidate=course+offset*h.side;
    const change=angle(candidate-h.course);
    const possible=(.55+.45*Math.cos(offset))*(.69+.31*Math.cos(change));
    if(best>=possible)continue;
    const clear=path(candidate);
    if(clear<.24)continue;
    // A sidestep into a narrow opening may not have a long straight
    // run-up. Credit the space to continue forward from that opening.
    let usable=clear;
    if(clear<reach){
      const x=person.x+Math.sin(candidate)*clear,z=person.z+Math.cos(candidate)*clear;
      const dx=Math.sin(course),dz=Math.cos(course);
      for(let d=.19;d<=reach-clear+.19;d+=.19){
        if(!allowed(x+dx*d,z+dz*d))break;
        usable=Math.min(reach,clear+d);
      }
    }
    const score=possible*usable/reach;
    if(score>best){steer=candidate;best=score;}
  }
  if(steer!==course){
    h.side=Math.sign(angle(steer-course));
    h.hold=.24+Math.abs(angle(steer-course))*.092;
  }
  return best>0?steer:null;
}

// Plant for a reversal, pivot, then push off. Move on the accepted arc,
// keeping the instantaneous heading and speed for the foot and torso pose.
export function hurry(person,course,dt,others,allowed,speedLimit=Infinity){
  if(!(dt>0))return;
  const h=person.haste??=begin(person,course);
  const n=Math.ceil(dt*30),step=dt/n;
  let distance=0;
  for(let i=0;i<n;i++){
    h.age+=step;h.hold-=step;h.planIn-=step;
    if(h.planIn<=0){
      const aim=choose(person,h,course,others,allowed);
      h.braced=aim==null;
      if(!h.braced)h.course=aim;
      h.planIn=h.braced?.16:.1;
    }
    let remaining=angle(h.course-person.heading);
    if(Math.abs(remaining)>Math.PI-.015)remaining=h.side*Math.abs(remaining);
    if(h.age===step && h.speed<1.65 && !h.braced && Math.abs(remaining)>.88){
      h.pivot={heading:person.heading,x:person.x,z:person.z,arc:remaining};
    }
    if(h.pivot && (h.speed>2.25 || h.age>.92))h.pivot=null;
    const ready=clamp((h.age-h.windup)*12,0,1);
    const maxTurn=step*ready*(8.8-1.28*Math.min(4.7,h.speed));
    const turn=h.braced?0:clamp(remaining,-maxTurn,maxTurn);
    const limit=Math.min(h.pace,speedLimit);
    const target=h.braced?0:limit*ready*clamp(1-Math.abs(remaining)*.72,0,1);
    const speed=h.speed+clamp(target-h.speed,-14*step,h.acceleration*step);
    const forward=person.heading+turn*.5;
    person.heading+=turn;
    let d=h.braced?0:(h.speed+speed)*.5*step;
    if(d>0){
      const attempt=d;
      d=room(person,forward,attempt,others,allowed);
      if(d>0){
        person.x+=Math.sin(forward)*d;
        person.z+=Math.cos(forward)*d;
        h.denied=0;
      }else{
        h.denied=attempt;
        h.planIn=h.hold=0;
      }
    }
    const actual=d>0?Math.min(speed,d/step+h.acceleration*step*.5):0;
    const mix=1-Math.exp(-13*step);
    h.turn+=((h.braced?0:clamp(remaining,-1,1))-h.turn)*mix;
    h.drive+=(clamp((actual-h.speed)/(10*step),-1,1)-h.drive)*mix;
    h.bank+=(clamp(turn/step*actual*.086,-1,1)-h.bank)*mix;
    h.speed=actual;
    distance+=d;
  }
  person.steerX=h.speed*Math.sin(person.heading);
  person.steerZ=h.speed*Math.cos(person.heading);
  return distance;
}
