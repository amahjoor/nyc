import {Vector3} from './vendor/three.module.min.js';
import {qaxis,qmul,qrot,qslerp,qinv} from './body.js';
import {steeringGrip} from './hand-poses.js';
import {limbFit} from './limb-fit.js';

export function responseGrip(a) {
  const h=(a.look?.height||1.74)/1.74;
  if(a.task==='carry' && a.contact)return {...a.contact,rail:true};
  if(a.task==='photograph')return {vertical:true,side:.083,forward:.274,y:h*1.485,engage:1};
  if(a.task==='notes')return {vertical:true,side:.104,forward:.357,y:h*1.165,engage:1};
  if(a.task==='check'||a.task==='treat'||a.task==='evidence')
    return {side:.126,forward:.446,y:.274+.036*Math.sin(a.time*6),engage:.97};
  return null;
}

export function fitResponseHands(rig,pose,grip,scale=1){
  const arm=limbFit(rig,pose);
  const {side,forward,y,engage}=grip;
  if(grip.rail && grip.side<.2){
    // Straighten out of the forward walk lean before fitting either hand.
    // Leave the hip and leg chains untouched, even when stepping sideways.
    const i=rig.index.get('spine_01'),parent=arm.frame(rig.bones[i].parent);
    const neck=arm.frame(rig.index.get('Head')).p,base=arm.frame(i).p;
    const reach=grip.forward<.185?-.044:.065;
    const delta=Math.min(.4,Math.max(0,Math.atan2(neck.z-reach,Math.max(.4,neck.y-base.y))))*engage;
    pose.q[i]=qmul(qmul(qinv(parent.q),qmul(qaxis([1,0,0],-delta),parent.q)),pose.q[i]);
  }
  for(const sign of [1,-1]){
    const which=sign===1?'l':'r';
    const ids=['upperarm','lowerarm','hand'].map(k=>rig.index.get(k+'_'+which));
    const before=ids.map(i=>pose.q[i]);
    const hold=steeringGrip(rig,which);
    // The local Z axis follows the cylinder through the curled fingers.
    const q=grip.vertical
      ? qaxis([1,0,0],Math.PI/2)
      : qmul(qaxis([1,0,0],-.22),qaxis([0,0,1],Math.PI-.24*sign));
    const goal=new Vector3(side*sign,y,forward).divideScalar(scale).sub(new Vector3(...qrot(q,hold.offset)));
    arm.solve(...ids,goal,q,new Vector3(sign*.66,-.94,-.7));
    arm.pronate(ids[1],ids[2]);
    if(engage<1)ids.forEach((joint,i)=>pose.q[joint]=qslerp(before[i],pose.q[joint],engage));
    for(const [i,rotation] of hold.rotations)pose.q[i]=qslerp(pose.q[i],rotation,engage);
  }
}
