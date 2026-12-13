import {Matrix4,Quaternion,Vector3} from './vendor/three.module.min.js';
import {qaxis,qmul} from './body.js';
import {fingertipOffset} from './hand-poses.js';
import {reachHand,wrist} from './hand-contact.js';
import {limbFit} from './limb-fit.js';
import {turn,bodyReach} from './standing-reach.js';
import {streetStance} from './street-stance.js';

const X=[1,0,0],Y=[0,1,0];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// The sole plane belongs to the folded shirt, independent of the
// person's height. Three passes, then lift the iron and smooth the cloth.
export function fitPress(rig,pose,work,matrix,time){
  const beat=(time+work.phase)%6.72;
  const p=beat/6.72;
  const sweep=Math.min(1,p/.699),cycle=Math.cos(6*Math.PI*sweep);
  const lift=ease((p-.7)/.096)*(1-ease((p-.898)/.102));
  const smooth=ease((p-.721)/.114)*(1-ease((p-.871)/.113));
  const move=Math.sin(sweep*Math.PI),rock=Math.sin(sweep*Math.PI*2);
  const inverse=new Matrix4().copy(matrix).invert();
  const scale=new Vector3().setFromMatrixScale(inverse).x;
  const center=new Vector3(work.x,work.y,work.z).applyMatrix4(inverse);
  const position=(x,y,z)=>new Vector3(x,y,z).multiplyScalar(scale).add(center);
  const x=-.159-.077*rock-.062*lift,z=-.038-cycle*.082+.047*move;
  const handle=position(x,.12+.106*lift,z-.042*lift);
  const anchor=position(.182-.176*smooth,.009+.017*Math.sin(Math.PI*smooth),-.002-.068*cycle+.026*smooth);
  const angle=.196+.183*cycle-.261*move;
  const tilt=qmul(qaxis(Y,angle),qaxis(X,-lift*.616));

  streetStance(rig,pose,time,0,true);
  const chain=limbFit(rig,pose);
  bodyReach(rig,pose,chain,position(0,.04,z*.5),.76+.109*move-.071*lift);
  turn(rig,pose,chain,'spine_03',Y,.298+.15*rock);
  turn(rig,pose,chain,'spine_02',X,.11-.063*cycle);
  turn(rig,pose,chain,'neck_01',X,.188);
  turn(rig,pose,chain,'Head',X,.259+.039*cycle);
  turn(rig,pose,chain,'Head',Y,-.306-.157*rock+.411*smooth);
  const grip=qmul(tilt,wrist([-.32,.94,0],[-.73,-.46,.54]));
  const reach=reachHand(rig,pose,chain,'r','wrap',grip,handle,{
    pole:new Vector3(-.91,-.51,-.839),offset:[-.038,.088,.004].map(v=>v*rig.scale),bendLimit:.992
  });
  const hold=reachHand(rig,pose,chain,'l','support',wrist([0,-1,0],[-.42-.354*smooth,-.201,.928]),
    anchor,{pole:new Vector3(.881,-.525,-.846),offset:fingertipOffset(rig,'l'),bendLimit:1.04});
  const rotation=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(matrix))
    .multiply(new Quaternion(...tilt));
  return {point:handle.clone().applyMatrix4(matrix),rotation,reach,hold};
}
