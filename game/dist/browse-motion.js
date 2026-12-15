import {Matrix4,Vector3} from './vendor/three.module.min.js';
import {qaxis,qmul,qrot,qslerp} from './body.js';
import {fingerPose,pointingOffset} from './hand-poses.js';
import {limbFit} from './limb-fit.js';
import {turn,lowerStance} from './standing-reach.js';
import {streetStance} from './street-stance.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const palm=[0,Math.SQRT1_2,Math.SQRT1_2,0];
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// Eyes lead the hand along a row, then linger when the hand drops.
// For a moving display behind glass follow the motion at a distance.
export function fitBrowsing(rig,pose,stop,matrix,time){
  streetStance(rig,pose,time,0);
  const {time:t,duration,side,watch}=stop;
  const look=smooth(t/.38)*smooth((duration-t)/.42);
  if(!look)return;
  const inverse=new Matrix4().copy(matrix).invert();
  const target=new Vector3(stop.x,stop.y,stop.z).applyMatrix4(inverse);
  const metres=new Vector3().setFromMatrixScale(inverse).x;
  const size=rig.scale,track=t/duration;
  const reach=watch?0:smooth((track-.134)/.234)*smooth((.821-track)/.218);
  const scan=side*(watch?.32*Math.sin(t*1.417):.143-.296*smooth((track-.24)/.41));
  const low=smooth((1.27-target.y/size)/.403);
  const bend=(.064+.134*low)*look+.088*reach;
  const twist=scan*.234*look-.201*side*reach;
  const chain=limbFit(rig,pose);
  lowerStance(rig,pose,chain,side*.018*look,(.012+.057*low)*look,
    .026*look+.018*reach,twist*.43,side*.022*look,null,bend*.38);
  turn(rig,pose,chain,'spine_01',X,bend*.36);
  turn(rig,pose,chain,'spine_03',X,bend*.26);
  turn(rig,pose,chain,'spine_03',Y,twist*.57);
  const neck=chain.frame(rig.index.get('Head')).p;
  const pitch=Math.atan2(neck.y-target.y,Math.max(.25,target.z-neck.z));
  turn(rig,pose,chain,'neck_01',Y,look*(scan-.118)-twist);
  turn(rig,pose,chain,'Head',X,Math.min(.574,pitch*.74)*look-bend*.75);
  turn(rig,pose,chain,'Head',Z,side*look*(.055+.029*Math.cos(3.51*t)));
  if(!reach)return;

  // Trace the front of a label with the pad of the index finger. Leave
  // the object on its shelf and the other hand at the shopper's side.
  const key=side>0?'l':'r';
  const upper=rig.index.get('upperarm_'+key),elbow=rig.index.get('lowerarm_'+key),hand=rig.index.get('hand_'+key);
  const shoulder=chain.frame(upper).p;
  target.x+=side*(.103-.107*smooth((track-.361)/.26))*metres;
  target.z-=.042*metres;
  const down=Math.atan2(shoulder.y-target.y,Math.max(.31,target.z-shoulder.z));
  const wrist=qmul(qaxis(Y,-side*.329),qmul(qaxis(X,down*.81),qmul(qaxis(Z,side*.50),palm)));
  // Blend the fingertip in space. Blending the arm rotations instead
  // sweeps the fingers past the shelf on the way to a high label.
  const from=chain.frame(hand),offset=pointingOffset(rig,key);
  const finger=from.p.add(new Vector3(...qrot(from.q,offset))).lerp(target,reach);
  const rotation=qslerp(from.q,wrist,reach);
  const point=finger.sub(new Vector3(...qrot(rotation,offset)));
  const start=[pose.q[upper],pose.q[elbow],pose.q[hand]];
  chain.solve(upper,elbow,hand,point,rotation,new Vector3(side*.804,-1,-.35));
  chain.pronate(elbow,hand);
  const blend=smooth(reach/.46);
  for(const [i,j] of [upper,elbow,hand].entries())pose.q[j]=qslerp(start[i],pose.q[j],blend);
  for(const [i,q] of fingerPose(rig,'point',key))pose.q[i]=qslerp(pose.q[i],q,reach).slice();
}
