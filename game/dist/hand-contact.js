import {Vector3,Quaternion,Matrix4} from './vendor/three.module.min.js';
import {qinv,qrot,qmul,qslerp} from './body.js';
import {fingerPose,pinchOffset} from './hand-poses.js';

export const wrist=(normal,forward)=>{
  const x=new Vector3(...normal).normalize(),y=new Vector3(...forward);
  const z=new Vector3().crossVectors(x,y).normalize();
  y.crossVectors(z,x);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)).toArray();
};

// A pen and a fork share the same pinch. Aim the fixed axis between
// the thumb and index finger at the target, then set the wrist roll
// from the direction the knuckles should travel.
export function toolWrist(side,dir,forward){
  const shaft=new Vector3(side==='l'?.68:-.68,.52,-.51).normalize();
  const frame=(axis,along)=>{
    const x=along.cross(axis).normalize(),y=axis.clone().cross(x);
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,axis));
  };
  const q=frame(dir,forward).multiply(frame(shaft,new Vector3(0,1,0)).invert()).toArray();
  return {q,shaft};
}

// The index tip is farther out than its last knuckle. The terminal
// segment has the same proportion as the tip used by pinchOffset.
function fingertip(rig,chain,side,hand){
  const i=rig.index.get('index_03_'+side),tip=chain.frame(i);
  const bone=rig.bones[i],delta=qrot(tip.q,qrot(qinv(bone.q),bone.t));
  tip.p.addScaledVector(new Vector3(...delta),.74);
  return qrot(qinv(hand.q),tip.p.sub(hand.p).toArray());
}

// Place a specific point on the held object, accounting for the size of
// the posed fingers. Callers can attach the object at the actual grip if
// the target fell a fraction outside the arm's reach.
export function reachHand(rig,pose,chain,side,style,q,goal,{offset,pole,amount=1,bendLimit,rotations=fingerPose(rig,style,side)}={}){
  if(amount<=0)return;
  const upper=rig.index.get('upperarm_'+side),elbow=rig.index.get('lowerarm_'+side),hand=rig.index.get('hand_'+side);
  const prev=amount<1 || bendLimit?pose.q.slice():null;
  for(const [i,rot] of rotations)pose.q[i]=rot.slice();
  const contact=offset || (style==='pinch'?pinchOffset(rig,side):fingertip(rig,chain,side,chain.frame(hand)));
  const pivot=new Vector3();
  const outside=pole||new Vector3(side==='l'?.74:-.74,-.989,-.466);
  // Keep the grip fixed as an arm folds back toward the mouth. Move
  // the elbow and wrist together, limiting bend in the hand's rest frame.
  for(let pass=0;;pass++){
    pivot.fromArray(qrot(q,contact));
    chain.solve(upper,elbow,hand,goal.clone().sub(pivot),q,outside.clone());
    chain.pronate(elbow,hand,.753);
    if(!bendLimit || pass===3)break;
    const rest=rig.bones[hand].q;
    const angle=2*Math.acos(Math.min(1,Math.abs(qmul(qinv(rest),pose.q[hand])[3])));
    if(angle<=bendLimit)break;
    q=qmul(chain.frame(elbow).q,qslerp(rest,pose.q[hand],bendLimit/angle));
    for(const j of [upper,elbow,hand])pose.q[j]=prev[j];
  }
  if(amount<1){
    for(const j of [upper,elbow,hand,...rotations.map(([j])=>j)])pose.q[j]=qslerp(prev[j],pose.q[j],amount);
    return;
  }
  return {goal,actual:chain.frame(hand).p.add(pivot)};
}
