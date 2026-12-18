import {Vector3,Quaternion} from './vendor/three.module.min.js';
import {qmul,qinv,qrot,qaxis,qslerp} from './body.js';
import {limbFit} from './limb-fit.js';
import {fingerPose} from './hand-poses.js';

// Fit in the avatar's frame. Keep both feet planted and let the spine,
// collar and elbow share the reach for the moving crown of the head.
export function fitPetHand(rig,pose,matrix,crown,visit,time){
  const w=visit.weight;
  if(!w || !crown)return;
  const {frame,solve,pronate}=limbFit(rig,pose);
  const target=crown.clone().applyMatrix4(matrix.clone().invert());
  function swivel(joint,axis,angle){
    const i=rig.index.get(joint),basis=frame(rig.bones[i].parent).q;
    const delta=qmul(qmul(qinv(basis),qaxis(axis,angle*w)),basis);
    pose.q[i]=qmul(delta,pose.q[i]);
  }
  const forward=[1,0,0],up=[0,1,0];
  const lean=Math.min(.94, .843+Math.abs(1.67-rig.height)*.19);
  swivel('spine_01',forward,lean*.61);
  swivel('spine_02',forward,lean*.39);
  swivel('neck_01',forward,visit.snap?-.42:-.047);
  swivel('Head',forward,visit.snap?-.39:-.067);
  if(visit.snap){
    swivel('spine_03',up,.048);
    swivel('neck_01',up,-.326);
    swivel('Head',up,-.626);
  }
  swivel('clavicle_r',up,.466);
  swivel('upperarm_l',forward,-lean*.597);
  const phase=(time-visit.start)*7.64;
  target.z+=.056*Math.cos(phase);
  target.x+=.022*Math.sin(phase*.52);
  target.y+=.02+.008*Math.sin(phase);
  const joints=['upperarm_r','lowerarm_r','hand_r'].map(key=>rig.index.get(key));
  const base=joints.map(i=>pose.q[i]);
  const rest=rig.world[joints[2]].q,offset=rig.bones[rig.index.get('middle_01_r')].t;
  const axis=new Vector3(...qrot(rest,offset)).normalize();
  const fingers=new Vector3(.09,-.228+.063*Math.sin(phase),.997).normalize();
  const reach=qmul(new Quaternion().setFromUnitVectors(axis,fingers).toArray(),rest);
  const palm=new Vector3(...qrot(reach,[-1,0,0])),normal=new Vector3(0,-1,0);
  for(const v of [palm,normal])v.addScaledVector(fingers,-v.dot(fingers)).normalize();
  const twist=Math.atan2(palm.clone().cross(normal).dot(fingers),palm.dot(normal));
  const wrist=qmul(qaxis(fingers.toArray(),twist),reach);
  const goal=target.sub(new Vector3(...qrot(wrist,offset)));
  solve(...joints,goal,wrist,new Vector3(-.7,-1,-.38));
  pronate(joints[1],joints[2],.82);
  joints.forEach((i,k)=>pose.q[i]=qslerp(base[k],pose.q[i],w));
  for(const [i,q] of fingerPose(rig,'support','r'))pose.q[i]=qslerp(pose.q[i],q,w);
}
