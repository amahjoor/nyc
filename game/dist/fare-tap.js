import {Vector3,Quaternion} from './vendor/three.module.min.js';
import {qmul,qrot,qinv,qaxis} from './body.js';
import {limbFit} from './limb-fit.js';
import {wrist,reachHand} from './hand-contact.js';
import {pinchOffset} from './hand-poses.js';
import {turn,lowerStance} from './standing-reach.js';
import {GATE_Z,READER} from './subway-service.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

// The gate's right-hand reader is on the opposite cabinet on the way out.
// Hold a transit pass even when cash funded it. The card travels with the
// actual pinch throughout the draw, presentation and return to the hip.
export function fitFareTap(rig,pose,j,p,items){
  const tap=j?.tap;
  if(!tap?.reach)return;
  const {dir,away,angle}=tap;
  const {x,z}=tap.release??j;
  const yaw=qaxis(Y,angle-(tap.release?.angle??p.angle)+(dir<0?Math.PI:0));
  const tilt=READER.tilt-Math.PI/2;
  const pad=qmul(yaw,qaxis(X,tilt));
  const center=new Vector3(...qrot(yaw,[-READER.x-dir*x,READER.y,dir*(GATE_Z-z)-READER.z]));
  // The grip is off centre. Leave room for the lower fingertip and the
  // raised edge around the glass. Keep the long edge along the reader.
  const size=rig.scale;
  const far=ease(((READER.x+dir*x)/size-.625)/.287);
  const ahead=dir*(GATE_Z-z)-READER.z;
  const slide=far*Math.max(-.073,Math.min(.06,(size-1)*.33-ahead*.156));
  const to=center.add(new Vector3(...qrot(pad,[.026+.053*far,.034,slide-.014])));
  const first=ease(tap.reach/.41),last=1-ease((away-.236)/.187);
  const arm=first*last;
  const reach=ease((tap.reach-.103)/.897)*(1-ease((away-.028)/.342));
  const sign=to.x<=0?-1:1,side=sign<0?'r':'l';
  const chain=limbFit(rig,pose);
  const turnTo=Math.atan2(to.x,Math.max(.07,to.z));
  const lean=.075+.278*far;
  const short=ease((.946-size)/.149);
  const bias=(.009+(.118+.058*short)*far)*reach;
  const forward=to.z*.339*far*reach;
  // Lower just enough for both shins to reach the original marks. The
  // furthest pad requires the largest shift on a shorter skeleton.
  let drop=.025*far*reach;
  for(const suffix of ['_l','_r']){
    const id=name=>rig.index.get(name+suffix);
    const foot=id('foot'),shin=id('calf');
    const length=Math.hypot(...rig.bones[foot].t)+Math.hypot(...rig.bones[shin].t)-.001;
    const v=chain.frame(id('thigh')).p.sub(chain.frame(foot).p);
    const vertical=Math.sqrt(Math.max(.01,length**2-(v.x+sign*bias*size)**2-(v.z+forward*size)**2));
    drop=Math.max(drop,(v.y-vertical)/size);
  }
  lowerStance(rig,pose,chain,sign*bias,drop,forward,0,0);
  turn(rig,pose,chain,'spine_01',X,to.z*.571*far*reach);
  turn(rig,pose,chain,'spine_01',Z,-sign*lean*reach);
  turn(rig,pose,chain,'spine_02',Y,turnTo*.158*reach);
  turn(rig,pose,chain,'neck_01',Z,sign*lean*.42*reach);
  turn(rig,pose,chain,'neck_01',X,.264*arm);
  turn(rig,pose,chain,'Head',Y,turnTo*.347*arm);
  turn(rig,pose,chain,'clavicle_'+side,Z,sign*short*far*reach*.384);
  const goal=new Vector3(sign*.256,.901,.053).multiplyScalar(size).lerp(to,reach);
  goal.y+=.136*Math.sin(Math.PI*reach);
  goal.z+=.097*Math.sin(Math.PI*reach);
  const q=wrist([-.184,-sign*.924,sign*.34],[sign*.628,-.342,.135+goal.z]);
  const offset=pinchOffset(rig,side);
  reachHand(rig,pose,chain,side,'pinch',q,goal,{amount:arm,offset,bendLimit:1.013,
    pole:new Vector3(sign*.29,-.374,-.981)});
  const hand=chain.frame(rig.index.get('hand_'+side));
  const point=hand.p.add(new Vector3(...qrot(hand.q,offset)));
  const card=qmul(pad,qaxis(Y,Math.PI));
  const rotation=new Quaternion().fromArray(qmul(qmul(hand.q,qinv(q)),card));
  rotation.slerp(new Quaternion().fromArray(card),reach);
  items.add('card',point,0,rotation);
}
