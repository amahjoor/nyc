import {Vector3,Quaternion} from './vendor/three.module.min.js';
import {qrot} from './body.js';
import {turn} from './standing-reach.js';
import {reachHand,wrist} from './hand-contact.js';
import {limbFit} from './limb-fit.js';
import {pinchOffset} from './hand-poses.js';
import {cupAt} from './subway-motion.js';

const ease=t=>t<0?0:t>1?1:t*t*(3-2*t);
const release=.454;
export const tipDuration=kind=>kind==='change'?.746:.943;

export function tipAt(act){
  if(act.kind==='change'){
    const [x,y,z]=cupAt(act);
    return [x,y+.078,z];
  }
  return act.kind==='juggle'?[.241,.085,.276]:[.113,.157,1.066];
}

// The release point and the target live in the same train or platform
// frame, even if the track curves or the player turns during the toss.
export function fitSubwayTip(rig,pose,j,p,items){
  const gift=j.gift;
  if(!gift || gift.t<.047)return;
  const {actor,t,angle}=gift;
  const a=actor.act,duration=tipDuration(a.kind);
  const s=Math.sin(p.angle-angle),c=Math.cos(p.angle-angle);
  const [x,y,z]=tipAt(a);
  const tx=actor.localX+x*Math.cos(actor.localHeading)+z*Math.sin(actor.localHeading);
  const tz=actor.localZ-x*Math.sin(actor.localHeading)+z*Math.cos(actor.localHeading);
  const local=(u,v,w)=>new Vector3((u-j.x)*c-(w-j.z)*s,v,(u-j.x)*s+(w-j.z)*c);
  const target=local(tx,y,tz);
  const amount=ease(t/.224)*(1-ease((t-release)/.29)),reach=ease((t-.066)/.365);
  const chain=limbFit(rig,pose),size=rig.scale;
  const goal=new Vector3(.23*size,.883*size,.097*size);
  const to=new Vector3(Math.max(-.09,Math.min(.38,target.x*.48+.146)),
    a.kind==='change'?Math.max(y+.09,1.16):1.12,Math.min(.633,Math.max(.272,target.z-.068)));
  goal.lerp(to,reach);
  goal.y+=.115*Math.sin(Math.PI*reach);
  turn(rig,pose,chain,'spine_01',[1,0,0],.104*amount);
  turn(rig,pose,chain,'Head',[1,0,0],.132*amount);
  const offset=pinchOffset(rig,'l');
  reachHand(rig,pose,chain,'l','pinch',wrist([-.47,-.811,.366],[-.42,.113,.861]),goal,
    {amount,pole:new Vector3(.52,-.833,-.92),offset,bendLimit:1.23});
  if(t>=duration)return;
  const hand=chain.frame(rig.index.get('hand_l'));
  const point=hand.p.add(new Vector3(...qrot(hand.q,offset)));
  const flight=Math.max(0,(t-release)/(duration-release));
  if(!gift.from){
    const u=t>release+.071?to:point;
    if(t>=release)gift.from=[j.x+c*u.x+s*u.z,u.y,j.z-s*u.x+c*u.z];
  }
  if(gift.from){
    point.copy(local(...gift.from)).lerp(target,flight);
    point.y+=4.905*(duration-release)**2*flight*(1-flight);
  }
  const rotation=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),-1.19+.63*flight);
  rotation.multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),.45*(1-reach)+.4*Math.sin(flight*6.28)+(a.kind==='change'?flight*1.51:.063)));
  if(flight>0)point.addScaledVector(new Vector3(.044,0,-.017).applyQuaternion(rotation),-flight);
  items.add('cash',point,0,rotation);
}
