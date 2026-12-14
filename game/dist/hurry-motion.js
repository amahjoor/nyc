import {Vector3} from './vendor/three.module.min.js';
import {qaxis,qinv,qmul,qrot,qslerp} from './body.js';
import {limbFit} from './limb-fit.js';
import {restingFoot} from './street-stance.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));

// A change of direction starts in the eyes and shoulders. Keep the neck
// nearly vertical while the body pitches on push-off and banks in a bend.
export function fitHurry(rig,pose,actor,scale){
  const {index,bones,world}=rig,h=actor.haste;
  function turn(name,axis,angle){
    const i=index.get(name),frame=world[bones[i].parent].q;
    pose.q[i]=qmul(qmul(qmul(qinv(frame),qaxis(axis,angle)),frame),pose.q[i]);
  }
  const glance=smooth((h.age-h.check)/.24)*(1-smooth((h.age-h.check-.47)/.33));
  const behind=glance*h.shoulder*(1-Math.abs(h.turn))*smooth(h.speed/3);
  const lean=.2*h.drive+.054*Math.abs(h.turn);
  const bank=-.24*h.bank;
  turn('spine_01',X,lean);
  turn('spine_01',Z,bank);
  turn('spine_02',Y,.3*h.turn+.24*behind);
  turn('spine_03',Y,.18*h.turn+.21*behind);
  turn('neck_01',X,-.67*lean);
  turn('neck_01',Z,-.57*bank);
  turn('neck_01',Y,.31*h.turn+.43*behind);
  turn('Head',Y,.25*h.turn+.49*behind);
  for(const sign of [-1,1]){
    const side=sign>0?'l':'r';
    const brace=Math.abs(h.turn);
    turn('upperarm_'+side,Z,sign*(brace*.24+Math.abs(bank)*.51));
    turn('upperarm_'+side,X,-sign*(.3*h.turn+.14*behind));
    turn('lowerarm_'+side,X,-.25*brace);
  }
  if(h.pivot)fitPivot(rig,pose,actor,scale);
  return pose;
}

// Place two or three alternating steps over the *actual* arc travelled.
// Each supporting shoe retains the same world mark while the pelvis
// rotates. Blend out into the gait when the runner leaves that mark.
function fitPivot(rig,pose,actor,scale){
  const {index,bones,world,bind=world,gait}=rig;
  const {heading,x,z,haste:h}=actor,p=h.pivot;
  const progress=clamp((heading-p.heading)/p.arc);
  const weight=(1-smooth((h.speed-.53)/1.6))*(1-smooth((h.age-.66)/.25));
  if(!weight)return;
  const count=Math.ceil(Math.abs(p.arc)/1.16);
  const direction=Math.sign(p.arc),phase=progress*count;
  const root=world[bones[index.get('pelvis')].parent].q;
  const down=weight*smooth(h.age/.085)*(.043+.032*Math.sin(progress*Math.PI));
  const d=qrot(qinv(root),[0,-down*rig.stride,0]);
  for(let i=0;i<3;i++)pose.pelvis[i]+=d[i];
  const fit=limbFit(rig,pose),cs=Math.cos(heading),sn=Math.sin(heading);
  for(const sign of [1,-1]){
    let mark=0,lift=0;
    for(let i=sign===direction?0:1;i<count;i+=2){
      const landing=Math.min(1,(i+1.5)/count);
      if(phase>=i+1){mark=landing;continue;}
      if(phase>i){
        // Keep both soles down briefly while support changes feet.
        const part=smooth((phase-i-.081)/.838);
        mark+=(landing-mark)*part;
        lift=.093*Math.sin(Math.PI*part);
      }
      break;
    }
    const side=sign>0?'l':'r';
    const thigh=index.get('thigh_'+side),calf=index.get('calf_'+side),shoe=index.get('foot_'+side);
    const delta=p.arc*mark+p.heading-heading;
    const foot=restingFoot(rig,thigh,shoe,sign);
    const point=new Vector3(...qrot(qaxis(Y,delta),foot.toArray()));
    point.x+=((p.x-x)*cs-(p.z-z)*sn)/scale;
    point.z+=((p.z-z)*cs+(p.x-x)*sn)/scale;
    point.y+=lift*rig.stride;
    const yaw=Math.max(-.91,Math.min(.91,delta+sign*((gait?.turnout||0)+.058)));
    const ankle=qmul(qaxis(Y,yaw),bind[shoe].q);
    const now=fit.frame(shoe);
    fit.solve(thigh,calf,shoe,now.p.lerp(point,weight),qslerp(now.q,ankle,weight),
      new Vector3(sign*.154+yaw*.55,0,1));
  }
}
