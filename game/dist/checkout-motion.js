import {Matrix4,Vector3} from './vendor/three.module.min.js';
import {qinv,qrot} from './body.js';
import {limbFit} from './limb-fit.js';
import {turn} from './standing-reach.js';
import {reachHand,wrist} from './hand-contact.js';
import {streetStance} from './street-stance.js';
import {tillBeat} from './till-input.js';

const idle={id:'idle'};
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

// Shift the weight toward the active hand, keeping both soles in place.
// Use one anchor for the whole amount so the torso doesn't follow each tap.
export function counterLean(rig,pose,chain,anchor,sign,amount,look){
  const size=rig.scale;
  const h=anchor.y/size,d=anchor.z/size,side=anchor.x/size;
  const reach=clamp((Math.hypot(d,side-.18*sign)-.615)*2,0,1);
  const high=clamp((h-1.22)*3,0,1);
  const bend=clamp(.167+.361*reach-.055*high+(.233*Math.max(0,1.15-h)),.064,.49);
  const yaw=clamp(side*.366,-.217,.217)-sign*(.213+.219*reach);
  const across=clamp((side-.215*sign)*.44,-.106,.106);
  const forward=clamp(.032+.141*reach+.08*high,.024,.167);
  const pelvis=rig.index.get('pelvis'),root=rig.world[rig.bones[pelvis].parent];
  const feet=['l','r'].map(side=>chain.frame(rig.index.get('foot_'+side)));
  const lower=.014+forward*forward+across*across+.085*Math.max(0,1.167-h);
  const delta=qrot(qinv(root.q),[across,-lower,forward]);
  for(let i=0;i<3;i++)pose.pelvis[i]+=amount*size*delta[i];
  turn(rig,pose,chain,'pelvis',X,bend*.32*amount);
  turn(rig,pose,chain,'spine_01',X,bend*.415*amount);
  turn(rig,pose,chain,'spine_03',X,bend*.265*amount);
  turn(rig,pose,chain,'spine_02',Z,-across*.823*amount);
  turn(rig,pose,chain,'spine_03',Y,yaw*amount);
  turn(rig,pose,chain,sign>0?'clavicle_l':'clavicle_r',Z,sign*(.092+.312*high)*amount);
  const down=Math.atan2(1.53-h,Math.max(.281,d-.204));
  const direction=Math.atan2(side,d);
  const head=clamp(.857*down,-.12,.914)*look-bend*.766*amount;
  turn(rig,pose,chain,'neck_01',X,head*.35);
  turn(rig,pose,chain,'Head',X,head*.65);
  turn(rig,pose,chain,'Head',Y,.839*direction*look-yaw*amount);
  for(const [j,s] of ['l','r'].entries()){
    const thigh=rig.index.get('thigh_'+s),calf=rig.index.get('calf_'+s),foot=rig.index.get('foot_'+s);
    const turnout=rig.gait?rig.gait.turnout+.058:0;
    const outward=(j? -1:1)*(.12+turnout+.213*amount);
    chain.solve(thigh,calf,foot,feet[j].p,feet[j].q,new Vector3(outward,0,1));
  }
}

export function fitCheckout(rig,pose,entry,matrix,time){
  const {age,points,left}=entry,sign=left?1:-1;
  const beat=tillBeat(entry,age);
  const {i,next,slide,lift,amount,look}=beat;
  streetStance(rig,pose,time,0,false,1,idle);
  if(look<=0 && amount<=0)return;
  const inverse=new Matrix4().copy(matrix).invert();
  const local=i=>new Vector3(...points[i]).applyMatrix4(inverse);
  const anchor=local(0),chain=limbFit(rig,pose);
  counterLean(rig,pose,chain,anchor,sign,amount*amount,look);
  const goal=local(i).lerp(local(next),slide);
  // The skinned pad projects beyond the last phalanx, by an amount
  // proportional to hand size, along the normal of the sloping display.
  const normal=new Vector3(...entry.normal).transformDirection(inverse);
  goal.addScaledVector(normal,(.0163+.036*lift)*rig.scale);
  // Fold the elbow first. Crossing the counter before the wrist lifts
  // clips shorter operators' hands through the edge of the bench.
  const home=new Vector3(.257*sign,1.157,.303).multiplyScalar(rig.scale);
  const path=amount*amount;
  goal.lerp(home,1-path);
  goal.y+=(.007*lift+.086*(1-path)*path)*rig.scale;
  const aim=clamp((anchor.x/rig.scale-.284*sign)*1.7,-.53,.53);
  const rising=clamp((goal.y/rig.scale-1.213)*1.67,-.248,.469);
  const q=wrist([-.93,-sign*.62,0],[aim,rising-.204+.134*lift,1]);
  return reachHand(rig,pose,chain,left?'l':'r','point',q,goal,{
    pole:new Vector3(sign*.693,-.88,-.615),amount:Math.min(1,amount*1.32),bendLimit:1.035
  });
}
