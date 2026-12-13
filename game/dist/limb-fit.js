import { Vector3, Quaternion } from './vendor/three.module.min.js';
import { qmul, qinv, qrot, qaxis } from './body.js';

// A two-link chain with a prescribed bend direction and end orientation.
export function limbFit(rig,pose){
  const {bones}=rig,pelvis=rig.index.get('pelvis');
  function frame(i){
    const bone=bones[i],t=i===pelvis?pose.pelvis:bone.t;
    if(bone.parent<0)return {p:new Vector3(...t),q:pose.q[i]};
    const parent=frame(bone.parent);
    // Imported clips have quantized rotations. Each inverse below is a
    // conjugate, so keep the accumulated frame a unit quaternion when
    // several targets are solved successively on the same skeleton.
    const q=qmul(parent.q,pose.q[i]);
    const inv=1/Math.sqrt(q[0]**2+q[1]**2+q[2]**2+q[3]**2);
    for(let k=0;k<4;k++)q[k]*=inv;
    return {p:parent.p.add(new Vector3(...qrot(parent.q,t))),q};
  }
  function solve(upper,lower,end,goal,endQ,bend){
    const a=frame(upper),b=frame(lower),c=frame(end);
    const ab=b.p.clone().sub(a.p),bc=c.p.clone().sub(b.p);
    const axis=goal.clone().sub(a.p),d=Math.max(Math.abs(ab.length()-bc.length())+.00001,Math.min(axis.length(),ab.length()+bc.length()-.00001));
    axis.normalize();bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    const along=(ab.lengthSq()-bc.lengthSq()+d*d)/(2*d);
    const middle=a.p.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,ab.lengthSq()-along*along)));
    const align=(from,to)=>new Quaternion().setFromUnitVectors(from.normalize(),to.normalize()).toArray();
    const first=align(ab,middle.clone().sub(a.p)),upperQ=qmul(first,a.q);
    const second=align(new Vector3(...qrot(first,bc.toArray())),a.p.clone().addScaledVector(axis,d).sub(middle));
    const lowerQ=qmul(second,qmul(first,b.q));
    pose.q[upper]=qmul(qinv(frame(bones[upper].parent).q),upperQ);
    pose.q[lower]=qmul(qinv(upperQ),lowerQ);pose.q[end]=qmul(qinv(lowerQ),endQ);
  }

  // Let the radius and ulna rotate the palm. Putting all axial twist at
  // the wrist collapses the mesh just above the hand in a raised grip.
  // Rotate about the fitted segment, preserving the wrist target and grip.
  function pronate(lower,end,share=.82){
    const parent=frame(bones[lower].parent),forearm=frame(lower),wrist=frame(end);
    const axis=wrist.p.sub(forearm.p).normalize().toArray();
    const neutral=qmul(forearm.q,bones[end].q);
    const delta=qmul(wrist.q,qinv(neutral));
    const dot=axis[0]*delta[0]+axis[1]*delta[1]+axis[2]*delta[2];
    const angle=2*Math.atan2(dot,delta[3]);
    const twist=Math.atan2(Math.sin(angle),Math.cos(angle));
    const placed=qmul(qaxis(axis,share*twist),forearm.q);
    pose.q[lower]=qmul(qinv(parent.q),placed);
    pose.q[end]=qmul(qinv(placed),wrist.q);
  }
  return {frame,solve,pronate};
}
