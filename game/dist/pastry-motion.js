// A pastry lifts off its own plate. The cut runs across local +X,
// so both reaches grip the back half and the front edge meets the lip.
import {minis} from './pastry-specials.js';
import {Quaternion,Vector3} from './vendor/three.module.min.js';
import {qaxis,qinv,qmul,qrot,qslerp} from './body.js';
import {limbFit} from './limb-fit.js';
import {restOnLap} from './seated-rest.js';
import {pastryGrip} from './hand-poses.js';
import {lipPosition} from './drink-motion.js';
import {reachHand,wrist} from './hand-contact.js';

const X=[1,0,0],Y=[0,1,0];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
function turn(rig,pose,chain,bone,axis,angle){
  const i=rig.index.get(bone),base=chain.frame(rig.bones[i].parent).q;
  pose.q[i]=qmul(qmul(qmul(qinv(base),qaxis(axis,angle)),base),pose.q[i]);
}

// Width across the grip, bite height and the two bite edges in metres.
// An iced ring and a flat biscuit occupy different parts of the hand.
const ring=[.044,.021,.05,-.013];
const filled=[.044,.021,.05,-.002];
const profiles={
  ...Object.fromEntries(minis.map(({id})=>[id,[.019,.019,.02,0]])),
  'egg-tart':[.036,.016,.0348,-.004],
  concha:[.045,.028,.048,-.006],'concha-cocoa':[.045,.028,.048,-.006],
  bagel:[.051,.023,.056,-.006],lox:[.05,.031,.056,-.008],
  'bagel-bec':[.05,.032,.056,-.008],'bagel-everything':[.05,.018,.055,-.002],
  bialy:[.049,.017,.053,-.003],
  'doughnut-jelly':filled,'boston-cream':filled,
  cookie:[.038,.012,.043,-.005],'bw-cookie':[.044,.014,.049,-.004],
  croissant:[.031,.022,.052,-.01],pretzel:[.039,.021,.077,-.004],
  'ice-cream-sandwich':[.034,.022,.054,0],
  'pineapple-bun':[.049,.033,.053,-.006],'butter-roll':[.043,.031,.048,-.002],
  cupcake:[.031,.042,.034,-.006],muffin:[.039,.039,.04,.003],
};

export function fitPastry(rig,pose,task,matrix){
  const {meal}=task,{level,seed,pastry}=meal;
  const scale=new Vector3().setFromMatrixScale(matrix).x;
  const p=1-task.time/meal.duration;
  const [radius,h,edge,cut]=profiles[pastry.slice(11)]||ring;
  const anchor=new Vector3(meal.x,meal.y,meal.z).applyMatrix4(matrix.clone().invert());
  const yaw=Math.atan2(matrix.elements[8],matrix.elements[10]);
  const delta=meal.heading-yaw-Math.PI/2;
  const angle=Math.PI/2+Math.atan2(Math.sin(delta),Math.cos(delta));
  const sign=anchor.x>0?1:-1,side=sign===1?'l':'r';
  const lift=ease((p-.238)/.25)*(1-ease((p-.566)/.212));
  const reach=ease((p-.088)/.127)*(1-ease((p-.818)/.127));
  const inHand=level===2 || p<.544;
  const chain=limbFit(rig,pose);
  const done=level===1?ease((p-.567)/.225):0;
  // A shorter guest leans in to pick up the pastry and straightens
  // again on the lift. The arm can then stay bent above the plate.
  const stretch=.18*ease((1.664-rig.height*scale)/.24);
  const lean=(.128+stretch*(1-lift))*reach*(1-done)+.093*lift;
  turn(rig,pose,chain,'spine_01',X,lean);
  turn(rig,pose,chain,'spine_02',Y,sign*(-.103*reach*(1-done)+.147*lift));
  turn(rig,pose,chain,'neck_01',X,.226*reach*(1-done)-.172*lift);
  turn(rig,pose,chain,'Head',X,.082*reach*(1-lift)*(1-done));
  turn(rig,pose,chain,'Head',Y,Math.atan2(anchor.x,anchor.z)*reach*(1-lift)*(1-done));
  restOnLap(rig,pose,side,reach,chain);
  const mouth=lipPosition(rig,chain);
  const path=Math.sin(Math.PI*lift);
  const turnFood=angle+lift*(Math.PI/2-angle+.16*sign);
  const tilt=(.23+.12*seed)*lift;
  const rot=new Quaternion(...qmul(qaxis(X,tilt),qaxis(Y,turnFood)));
  const atLip=new Vector3(level===2?edge:cut,h,0).multiplyScalar(1/scale).applyQuaternion(rot);
  const pos=anchor.clone().lerp(mouth.clone().sub(atLip),lift);
  pos.x+=sign*.052*path;
  pos.y+=.067*path;
  const grip=pastryGrip(rig,side,radius,scale);
  // Pinch slightly behind the centre so the thumb keeps contact
  // even after the cut. Follow the pitch of the food as it rises.
  const goal=pos.clone().addScaledVector(new Vector3(-.011,Math.max(h,.019-.003*lift),0).applyQuaternion(rot),1/scale);
  const hand=rig.index.get('hand_'+side),rest=chain.frame(hand);
  const target=qmul(rot.toArray(),wrist([0,-sign,0],[-.11+lift*.27,0,-sign]));
  const contact=new Vector3(...qrot(target,grip.offset));
  const pivot=goal.clone().sub(contact);
  const t=p>.5?1-p:p;
  const slide=ease((t-.06)/.141),raise=ease((t-.031)/.069);
  const arc=Math.sin(Math.PI*slide);
  pivot.x+=(rest.p.x-pivot.x)*(1-slide)+sign*.037*arc;
  pivot.z+=(rest.p.z-pivot.z)*(1-slide);
  // Withdraw from under the table before crossing its edge.
  pivot.z-=.065*Math.sin(Math.PI*ease(t/.157));
  pivot.y+=(rest.p.y-pivot.y)*(1-raise)+.054*arc;
  // After the last bite the empty hand can drop straight to the lap.
  pivot.z-=done*(.246*slide+.039*arc);
  pivot.y+=.02*done*slide;
  const q=qslerp(rest.q,target,ease(t/.124)*(1-.5*done));
  const offset=new Vector3(...qrot(q,grip.offset));
  const hold=ease((t-.157)/.064)*(level===2?1:1-ease((p-.557)/.17));
  const rotations=grip.rotations.map(([i,a])=>[i,qslerp(pose.q[i],a,hold)]);
  const pole=new Vector3(sign*(.43+.59*reach-.51*lift),-1+.457*reach-.433*lift,-.526);
  const contactHand=reachHand(rig,pose,chain,side,'ball',q,pivot.add(offset),{
    offset:grip.offset,rotations,pole,amount:ease(t/.063)
  });
  const world=pos.applyMatrix4(matrix);
  const rotation=new Quaternion(...qaxis(Y,yaw)).multiply(rot);
  const open=ease((p-.407)/.073)*(1-ease((p-.515)/.049));
  const chew=ease((p-.556)/.042)*(1-ease((p-.884)/.116))*(.5-.5*Math.cos((61+12*seed)*(p-.55)));
  const key=inHand?(p<.516 && level===2?pastry:pastry+'@1'):null;
  return {key,point:world,rotation,open,chew,contact:contactHand?.actual,goal};
}
