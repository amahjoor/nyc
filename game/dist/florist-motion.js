import {Matrix4,Quaternion,Vector3} from './vendor/three.module.min.js';
import {qaxis,qmul} from './body.js';
import {cupGrip} from './hand-poses.js';
import {reachHand,wrist} from './hand-contact.js';
import {limbFit} from './limb-fit.js';
import {turn,bodyReach} from './standing-reach.js';
import {streetStance} from './street-stance.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const palmIn=[0,Math.SQRT1_2,Math.SQRT1_2,0];

// One hand carries the weight, the other pinches the paper on the ribbon
// and fans the sleeve before the florist raises it to check the shape.
export function fitFlorist(rig,pose,work,matrix,time){
  const t=((time+work.phase)%work.period)/work.period;
  const beat=t*2*Math.PI;
  const lift=ease((t-.398)/.219)*(1-ease((t-.781)/.219));
  const spread=ease((t-.184)/.141)*(1-ease((t-.683)/.228));
  const yaw=.588*Math.sin(beat*2-.45),sway=Math.sin(beat-.917);
  const tilt=qmul(qaxis(Z,.367-.241*lift+.113*sway),qaxis(X,.236+.114*Math.sin(beat*2)));
  const inverse=new Matrix4().copy(matrix).invert();
  const scale=new Vector3().setFromMatrixScale(inverse).x;
  const board=new Vector3(work.x,work.y,work.z).applyMatrix4(inverse);
  const short=ease((1.012-rig.scale/scale)/.145);
  const height=.178+(.217-.082*short)*lift+.008*Math.cos(2*beat);
  const handle=new Vector3(.079+.031*sway-.052*short,height,-.078+.04*Math.sin(beat)-.034*lift-(.063+.039*lift)*short).multiplyScalar(scale).add(board);

  streetStance(rig,pose,time,0,true);
  const chain=limbFit(rig,pose);
  // Raise the arms independently of the feet. The general high-shelf
  // reach lifts the heels, but a bouquet can come closer to the chest.
  const posture=handle.clone();
  posture.y=Math.min(posture.y,1.217*rig.scale);
  posture.z=Math.max(posture.z,.502*rig.scale);
  bodyReach(rig,pose,chain,posture,.718-.271*lift);
  turn(rig,pose,chain,'spine_03',Y,.324-.275*lift+.083*sway);
  turn(rig,pose,chain,'spine_02',Z,-.063*sway);
  turn(rig,pose,chain,'neck_01',X,.153-.101*lift);
  turn(rig,pose,chain,'Head',X,.263-.245*lift-.049*Math.sin(beat*2));
  turn(rig,pose,chain,'Head',Y,.085+.107*sway+.146*yaw);

  const grip=cupGrip(rig,.0255*scale);
  const q=qmul(tilt,qmul(qaxis(Y,-.549+.437*yaw),palmIn));
  const hold=reachHand(rig,pose,chain,'l','wrap',q,handle,{
    pole:new Vector3(.731,-1,-.697),offset:grip.offset,rotations:grip.rotations,bendLimit:1.165
  });
  const turnBunch=new Quaternion().fromArray(qmul(tilt,qaxis(Y,yaw)));
  const angle=.338*Math.sin(beat*4)-.266;
  const slide=spread*(1-.274*short*lift);
  const radius=.046+.046*slide;
  const target=new Vector3(-radius*Math.cos(angle),.086+.067*slide,radius*Math.sin(angle))
    .multiplyScalar(scale).applyQuaternion(turnBunch).add(hold.actual);
  const pinch=reachHand(rig,pose,chain,'r','pinch',
    wrist([.734,-.224,.312],[.54-.153*lift,.09+.36*lift,.725]),target,{
      pole:new Vector3(-.861,-.775,-.617),bendLimit:1.051
    });
  const rotation=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(matrix)).multiply(turnBunch);
  return {rotation,point:hold.actual.clone().applyMatrix4(matrix),hold,pinch};
}
