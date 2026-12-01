import { Quaternion, Vector3 } from './vendor/three.module.min.js';
import { qaxis, qinv, qmul, qrot, qslerp } from './body.js';
import { fingerPose } from './hand-poses.js';
import { limbFit } from './limb-fit.js';

export function fitPitchFeet(rig, pose, surfaceAt) {
  const {frame}=limbFit(rig,pose),bind=rig.bind??rig.world;
  let lowest=0;
  for(const side of ['l','r'])for(const joint of ['foot','ball']){
    const i=rig.index.get(joint+'_'+side),rest=bind[i],now=frame(i);
    const sole=qrot(qmul(now.q,qinv(rest.q)),[0,-rest.p[1],0]);
    const surface=surfaceAt?.(now.p.x+sole[0],now.p.z+sole[2])??0;
    lowest=Math.min(lowest,now.p.y+sole[1]-surface);
  }
  if(lowest<0){
    const root=rig.bones[rig.index.get('pelvis')].parent;
    const rise=qrot(qinv(frame(root).q),[0,Math.min(-lowest,.22),0]);
    for(let i=0;i<3;i++)pose.pelvis[i]+=rise[i];
  }
}

export function fitSoccerGrip(rig, pose, matrix, {point,weight}) {
  const center=point.clone().applyMatrix4(matrix.clone().invert());
  const radius=.11/new Vector3().setFromMatrixScale(matrix).x;
  fitBallGrip(rig,pose,center,radius,weight);
}

// Targets and ball radius are in the fitted body's local metres. A dribble
// uses one open palm over the ball, recovering at knee height between touches.
export function fitBallGrip(rig,pose,center,radius,weight,dribbleHand=null,releaseHand=null){
  const {solve}=limbFit(rig,pose);
  for(const side of ['l','r']){
    if((dribbleHand || releaseHand) && side!==(dribbleHand || releaseHand))continue;
    const sign=side==='l'?1:-1,id=name=>rig.index.get(name+'_'+side);
    const upper=id('upperarm'),lower=id('lowerarm'),hand=id('hand');
    const knuckle=rig.bones[id('middle_01')].t,rest=rig.world[hand].q;
    const forward=new Vector3(-sign*(dribbleHand?.14:.31),dribbleHand?-.32:-.19,.93).normalize();
    const restForward=new Vector3(...qrot(rest,knuckle)).normalize();
    const aligned=qmul(new Quaternion().setFromUnitVectors(restForward,forward).toArray(),rest);
    const palm=new Vector3(...qrot(aligned,[sign,0,0]));
    const inward=dribbleHand?new Vector3(-sign*.12,-1,0):releaseHand?new Vector3(-sign*.22,.88,.34):new Vector3(-sign,.19,.10);
    for(const v of [palm,inward])v.addScaledVector(forward,-v.dot(forward)).normalize();
    const twist=Math.atan2(forward.dot(palm.clone().cross(inward)),palm.dot(inward));
    const wrist=qmul(qaxis(forward.toArray(),twist),aligned);
    const offset=qrot(wrist,knuckle.map(n=>n*.73));
    const target=center.clone().add(new Vector3(sign*radius*(dribbleHand?.14:releaseHand?.23:1),
      radius*(dribbleHand?.91:releaseHand?-.89:-.20),-radius*(releaseHand?.4:.15)));
    if(dribbleHand)target.y=Math.max(.76*(rig.stride||1),target.y);
    target.sub(new Vector3(...offset));
    const joints=[upper,lower,hand],base=joints.map(i=>pose.q[i]);
    solve(upper,lower,hand,target,wrist,new Vector3(sign*.73,-1,-.45));
    for(const [j,i] of joints.entries())pose.q[i]=qslerp(base[j],pose.q[i],weight);
    for(const [i,q] of fingerPose(rig,'ball',side))pose.q[i]=qslerp(pose.q[i],q,weight);
  }
}
