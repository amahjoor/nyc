import {turn,bodyReach} from './standing-reach.js';
import {Vector3,Quaternion,Matrix4} from './vendor/three.module.min.js';
import {qaxis,qmul,qrot,qslerp} from './body.js';
import {carryPose,fitCarryingArm,gripOffsetFor} from './body-motion.js';
import {fingerPose,cupGrip} from './hand-poses.js';
import {limbFit} from './limb-fit.js';
import {groceries,groceryGrip} from './grocery-stock.js';
import {streetStance} from './street-stance.js';

const X=[1,0,0],Y=[0,1,0];
const up=new Vector3(0,1,0);
const palmIn=[0,Math.SQRT1_2,Math.SQRT1_2,0];
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const mul=(...args)=>args.reduce(qmul);
const centre={box:.105,apple:.039,orange:.041,tin:.058,bottle:.102,can:.061,carton:.092,oil:.115,pouch:.119};

// Align a single labelled package in the shopper's left hand. The local
// grip point is measured from its base. A box rests against the fingers
// with the palm under its near edge, a can sits inside the curved fingers.
function takeGrip(rig,shape){
  if(shape==='box'||shape==='pouch')return {offset:[.078,.061,.012],rotations:fingerPose(rig,'support')};
  if(shape==='apple'||shape==='orange')return {offset:gripOffsetFor(rig,'cup'),rotations:fingerPose(rig,'ball')};
  return cupGrip(rig,shape==='tin'?.04:shape==='carton'?.038:.034);
}

// Both service tickets and independent visitors drive this pose with the
// elapsed fraction of the same action. Hold the item against the shelf
// through contact, extract it horizontally, then stand and read the label.
export function fitStockPick(rig,pose,work,matrix,t,time){
  const item=groceries[work.id],shape=item.shape;
  // Finish in the same carrying pose and grip as the walking sheet. Start
  // from the uncluttered idle pose so the far hand remains free to balance.
  const settle=smooth((t-.819)/.181),kind=carryPose(item.id);
  const holding=settle?{q:pose.q.slice(),pelvis:pose.pelvis.slice()}:null;
  if(holding){
    fitCarryingArm(rig,holding,kind);
    streetStance(rig,holding,time,0,true);
  }
  streetStance(rig,pose,time,0);
  const chain=limbFit(rig,pose),size=rig.scale;
  const inverse=new Matrix4().copy(matrix).invert();
  const scale=new Vector3().setFromMatrixScale(inverse).x;
  const restHeight=shape==='tin'&&work.id==='grocery-salmon'?.039:centre[shape];
  const target=new Vector3(work.x,work.y+restHeight,work.z).applyMatrix4(inverse);
  const contact=smooth(t/.415),rise=smooth((t-.607)/.315);
  const grasp=smooth((t-.297)/.146),out=smooth((t-.465)/.166);
  const look=smooth((t-.581)/.267)*(1-smooth((t-.836)/.164));
  const reach=contact*(1-rise);
  bodyReach(rig,pose,chain,target,reach);
  const neck=chain.frame(rig.index.get('Head')).p;
  const pitch=Math.atan2(neck.y-target.y,Math.max(.04,target.z-neck.z));
  turn(rig,pose,chain,'Head',X,(Math.max(-.51,Math.min(.35,pitch*.62-.451*reach))*reach+.277*look));
  turn(rig,pose,chain,'Head',Y,.239*reach+.183*look);
  const goal=target.clone();
  goal.z-=Math.min(.249*scale,Math.max(0,target.z-.30*size))*out;
  goal.y+=.021*scale*out;
  goal.x+=.177*size*out*smooth((target.y/size-1.084)/.348);
  const ready=new Vector3(.204,1.164,.31).multiplyScalar(size);
  goal.lerp(ready,rise);
  goal.y+=.161*size*look;
  goal.z+=.091*size*look;
  // Drop the elbow and bring high cartons outside the chin on the way out.
  goal.y-=.086*size*smooth((target.y/size-1.216)/.362)*out*(1-rise);
  const upper=rig.index.get('upperarm_l'),elbow=rig.index.get('lowerarm_l'),hand=rig.index.get('hand_l');
  const grip=takeGrip(rig,shape);
  const neutral=chain.frame(hand);
  const wristLift=smooth((target.y/size-1.397)/.324);
  const down=mul(qaxis(X,-.819*wristLift*reach),qaxis(Y,-.438*(1-reach)-.235),palmIn);
  const q=qslerp(neutral.q,down,contact);
  const wrist=goal.clone().sub(new Vector3(...qrot(q,grip.offset)));
  const oldUpper=pose.q[upper],oldElbow=pose.q[elbow],oldHand=pose.q[hand];
  chain.solve(upper,elbow,hand,wrist,q,new Vector3(.996,-.647,-.289));
  chain.pronate(elbow,hand,.74);
  for(const [i,base] of [[upper,oldUpper],[elbow,oldElbow],[hand,oldHand]])pose.q[i]=qslerp(base,pose.q[i],contact);
  for(const [i,rotation] of grip.rotations)pose.q[i]=qslerp(pose.q[i],rotation,grasp).slice();
  if(holding)for(let i=0;i<pose.q.length;i++){
    if(pose.q[i]!==holding.q[i])pose.q[i]=qslerp(pose.q[i],holding.q[i],settle);
  }
  const placed=chain.frame(hand);
  const center=placed.p.clone().add(new Vector3(...qrot(placed.q,grip.offset))).applyMatrix4(matrix);
  const rotation=new Quaternion().setFromAxisAngle(up,work.heading);
  const actor=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(matrix));
  const reading=actor.multiply(new Quaternion().fromArray(mul(qaxis(Y,.172*look),qaxis(X,.543*look))));
  rotation.slerp(reading,smooth((t-.559)/.219));
  const lift=up.clone().applyQuaternion(rotation).multiplyScalar(restHeight-groceryGrip(item));
  const point=center.sub(lift);
  if(holding){
    const palm=placed.p.add(new Vector3(...qrot(placed.q,gripOffsetFor(rig,kind)))).applyMatrix4(matrix);
    point.lerp(palm,settle);
  }
  return {point,rotation,center:point.clone().add(lift),target:goal.applyMatrix4(matrix)};
}
