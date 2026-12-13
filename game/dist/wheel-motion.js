import {Matrix4,Quaternion,Vector3} from './vendor/three.module.min.js';
import {qmul,qaxis,qrot} from './body.js';
import {fingerPose} from './hand-poses.js';
import {limbFit} from './limb-fit.js';
import {streetStance} from './street-stance.js';
import {turn,bodyReach} from './standing-reach.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// Polish a sector of the wheel, ease the pad off, look down the face,
// then move to the next sector. The contact plane belongs to the actual
// model, so a raised truck and a sedan on ramps get different poses.
export function fitWheelWork(rig,pose,work,matrix,time){
  const second=(time+work.phase)%13.2;
  const outer=second*Math.PI/6.6,beat=(second%4.4)/4.4;
  const check=ease((beat-.615)/.155)*(1-ease((beat-.846)/.154));
  const rub=beat*10*Math.PI;
  const s=Math.sin(outer),c=Math.cos(outer);
  const radius=work.radius;
  const inverse=new Matrix4().copy(matrix).invert();
  const center=new Vector3(work.x,work.y,work.z).applyMatrix4(inverse);
  const scale=new Vector3().setFromMatrixScale(inverse).x;
  const contact=new Vector3(.022+radius*(.34*s+.139*Math.cos(rub)),radius*(.316*c+.155*Math.sin(rub)),-.014);
  contact.lerp(new Vector3(.095,.042,-.141),check).multiplyScalar(scale).add(center);
  streetStance(rig,pose,time,0);
  const chain=limbFit(rig,pose);
  const low=ease((.944-center.y/rig.scale)/.32);
  const posture=center.clone();
  posture.y-=low*(.085*rig.scale+.45*Math.max(0,center.y-contact.y));
  bodyReach(rig,pose,chain,posture,1-.168*check);
  turn(rig,pose,chain,'spine_02',Z,.05*s+.029*Math.cos(rub));
  turn(rig,pose,chain,'Head',Y,.224-.174*s);
  turn(rig,pose,chain,'Head',X,.148-.139*c+.063*check);

  const twist=.216*Math.sin(rub)+.186*s+.228*check;
  const flat=qmul(qaxis(Z,twist),qaxis(X,-.374*check));
  const grip=qmul(flat,qmul(qaxis(Z,1.81+.476*low),qaxis(Y,-Math.PI*.5)));
  const hand=rig.index.get('hand_l'),elbow=rig.index.get('lowerarm_l');
  const length=rig.bones[rig.index.get('middle_01_l')].t[1];
  const point=new Vector3(...qrot(grip,[.041*scale,length*.875,0]));
  chain.solve(rig.index.get('upperarm_l'),elbow,hand,contact.clone().sub(point),
    grip,new Vector3(.968,-.31,-.593));
  chain.pronate(elbow,hand,.73);
  for(const [i,q] of fingerPose(rig,'support'))pose.q[i]=q.slice();
  const placed=chain.frame(hand).p.add(point).applyMatrix4(matrix);
  const rotation=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(matrix)).multiply(new Quaternion().fromArray(flat));
  return {point:placed,rotation,target:contact.applyMatrix4(matrix),check};
}
