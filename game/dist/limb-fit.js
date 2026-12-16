import { Vector3, Quaternion } from './vendor/three.module.min.js';
import { qmul, qinv, qrot, qaxis, qmulTo, qrotTo } from './body.js';

// A two-link chain with a prescribed bend direction and end orientation.
export function limbFit(rig,pose){
  const {bones}=rig,pelvis=rig.index.get('pelvis');
  // Walk the spine once per chain. Each result owns its rotation and
  // point, so later joint edits and successive solves cannot alias it.
  const offset=[0,0,0];
  function advance(at,i){
    qrotTo(offset,at.q,i===pelvis?pose.pelvis:bones[i].t);
    at.p.x+=offset[0];at.p.y+=offset[1];at.p.z+=offset[2];
    // Imported clips have quantized rotations. Each inverse below is a
    // conjugate, so keep the accumulated frame a unit quaternion when
    // several targets are solved successively on the same skeleton.
    const q=qmulTo(at.q,at.q,pose.q[i]);
    const inv=1/Math.sqrt(q[0]**2+q[1]**2+q[2]**2+q[3]**2);
    for(let k=0;k<4;k++)q[k]*=inv;
    return at;
  }
  function frame(i){
    const p=bones[i].parent;
    if(p>=0)return advance(frame(p),i);
    const q=pose.q[i];
    return {p:new Vector3().fromArray(i===pelvis?pose.pelvis:bones[i].t),q:[q[0],q[1],q[2],q[3]]};
  }
  function child(at,parent,i){
    if(bones[i].parent!==parent)return frame(i);
    return advance({p:at.p.clone(),q:at.q.slice()},i);
  }
  function solve(upper,lower,end,goal,endQ,bend){
    const root=bones[upper].parent,parent=frame(root);
    const a=child(parent,root,upper),b=child(a,upper,lower),c=child(b,lower,end);
    const ab=b.p.clone().sub(a.p),bc=c.p.clone().sub(b.p);
    const axis=goal.clone().sub(a.p),d=Math.max(Math.abs(ab.length()-bc.length())+.00001,Math.min(axis.length(),ab.length()+bc.length()-.00001));
    axis.normalize();bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    const along=(ab.lengthSq()-bc.lengthSq()+d*d)/(2*d);
    const middle=a.p.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,ab.lengthSq()-along*along)));
    const align=(from,to)=>new Quaternion().setFromUnitVectors(from.normalize(),to.normalize()).toArray();
    const first=align(ab,middle.clone().sub(a.p)),upperQ=qmul(first,a.q);
    const second=align(new Vector3(...qrot(first,bc.toArray())),a.p.clone().addScaledVector(axis,d).sub(middle));
    const lowerQ=qmul(second,qmul(first,b.q));
    pose.q[upper]=qmul(qinv(parent.q),upperQ);
    pose.q[lower]=qmul(qinv(upperQ),lowerQ);pose.q[end]=qmul(qinv(lowerQ),endQ);
  }

  // Let the radius and ulna rotate the palm. Putting all axial twist at
  // the wrist collapses the mesh just above the hand in a raised grip.
  // Rotate about the fitted segment, preserving the wrist target and grip.
  function pronate(lower,end,share=.82){
    const root=bones[lower].parent,parent=frame(root);
    const forearm=child(parent,root,lower),wrist=child(forearm,lower,end);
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

// Keep each toe planted as a short guest reaches above the display.
// Rotate about the forefoot and redistribute the rise through both legs.
export function tiptoe(rig,pose,chain,amount){
  if(amount<=0)return;
  const tilt=qaxis([1,0,0],.902*amount);
  const feet=['l','r'].map(side=>{
    const foot=chain.frame(rig.index.get('foot_'+side));
    const toe=chain.frame(rig.index.get('ball_'+side));
    const shift=new Vector3(...qrot(tilt,foot.p.clone().sub(toe.p).toArray())).add(toe.p).sub(foot.p);
    return {side,foot,toe,shift};
  });
  const offset=feet[0].shift.clone().add(feet[1].shift).multiplyScalar(.47);
  const root=rig.bones[rig.index.get('pelvis')].parent;
  const delta=qrot(qinv(chain.frame(root).q),offset.toArray());
  for(let i=0;i<3;i++)pose.pelvis[i]+=delta[i];
  for(const {side,foot,toe,shift} of feet){
    const ankle=rig.index.get('foot_'+side),ball=rig.index.get('ball_'+side);
    const turned=qmul(tilt,foot.q);
    chain.solve(rig.index.get('thigh_'+side),rig.index.get('calf_'+side),ankle,foot.p.add(shift),turned,
      new Vector3(side==='l'?.223:-.223,0,1));
    pose.q[ball]=qmul(qinv(turned),toe.q);
  }
}
