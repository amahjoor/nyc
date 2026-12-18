import {Vector3} from './vendor/three.module.min.js';
import {qaxis,qmul,qrot,qslerp} from './body.js';
import {steeringGrip} from './hand-poses.js';
import {limbFit} from './limb-fit.js';

export function responseGrip(a) {
  const h=(a.look?.height||1.74)/1.74;
  if(a.task==='carry')return a.contact;
  if(a.task==='photograph')return {vertical:true,side:.083,forward:.274,y:h*1.485,engage:1};
  if(a.task==='notes')return {vertical:true,side:.104,forward:.357,y:h*1.165,engage:1};
  if(a.task==='check'||a.task==='treat'||a.task==='evidence')
    return {side:.126,forward:.446,y:.274+.036*Math.sin(a.time*6),engage:.97};
  return null;
}

export function fitResponseHands(rig,pose,grip,scale=1){
  const arm=limbFit(rig,pose);
  const {side,forward,y,engage}=grip;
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
