import {wineStream} from './service-timing.js';
import {Matrix4,Quaternion,Vector3} from './vendor/three.module.min.js';
import {qaxis,qinv,qmul,qrot} from './body.js';
import {limbFit} from './limb-fit.js';
import {cupGrip} from './hand-poses.js';
import {reachHand} from './hand-contact.js';
import {rememberGrip} from './spill-motion.js';
import {wineLine} from './stemware.js';

const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const up=new Vector3(0,1,0),x=[1,0,0],palm=[0,Math.SQRT1_2,Math.SQRT1_2,0];

export function pourBeat(task){
  const p=1-task.time/task.wine.duration;
  const stretch=ease(p/.306)*(1-ease((p-.742)/.258));
  const tip=ease((p-.134)/.201)*(1-ease((p-.701)/.161));
  const flow=ease((p-wineStream.start)/.034)*(1-ease((p-.701)/(wineStream.end-.701)));
  return {stretch,tip,flow,amount:ease((p-.314)/.438)};
}

function turn(rig,pose,chain,name,axis,angle){
  const i=rig.index.get(name),q=chain.frame(rig.bones[i].parent).q;
  pose.q[i]=qmul(qmul(qmul(qinv(q),qaxis(axis,angle)),q),pose.q[i]);
}

// Author the bottle around the hand. The neck and stream are measured from
// the fitted grip, including the actual bend limit and the instance scale.
export function fitWineService(rig,pose,task,matrix,props){
  const {phase,target,white}=task.wine;
  const pouring=phase==='pour';
  const {stretch,tip,flow,amount}=pouring?pourBeat(task):{stretch:0,tip:0,flow:0,amount:0};
  const chain=limbFit(rig,pose),scale=new Vector3().setFromMatrixScale(matrix).x;
  const yaw=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(matrix));
  const glass=pouring?new Vector3(target.x,target.y,target.z).applyMatrix4(matrix.clone().invert()):null;
  const forward=glass?.z*scale||0;
  const lean=stretch*(.16+.457*ease((forward-.54)/.424));
  turn(rig,pose,chain,'spine_01',x,lean*.62);
  turn(rig,pose,chain,'spine_02',x,lean*.38);
  turn(rig,pose,chain,'neck_01',x,stretch*.276-lean*.32);
  turn(rig,pose,chain,'clavicle_l',[0,1,0],-.162*stretch);
  const reach=phase==='collect'?1-ease(1-task.time/task.wine.duration):
    phase==='return'?ease(1-task.time/task.wine.duration):0;
  const tilt=qaxis([.92,0,.391918],.12+1.76*tip);
  const q=qmul(tilt,qmul(qaxis([0,1,0],-.67-.59*tip),palm));
  const goal=new Vector3(.231*rig.scale,rig.height*.658,.284*rig.scale);
  goal.z+=.202*reach;
  goal.y-=.066*reach;
  if(glass){
    const mouth=glass.clone().add(new Vector3(.013,.255,.0).divideScalar(scale));
    const grip=mouth.sub(new Vector3(...qrot(tilt,[0,.18/scale,0])));
    goal.lerp(grip,stretch);
    goal.y+=.148*Math.sin(Math.PI*stretch)/scale;
  }
  const {rotations,offset}=cupGrip(rig,.035);
  const hold=reachHand(rig,pose,chain,'l','wrap',q,goal,{
    offset,rotations,pole:new Vector3(.894,-.86+.836*tip,-.537),bendLimit:.976
  });
  const point=hold.actual.clone().applyMatrix4(matrix);
  const rotation=yaw.multiply(new Quaternion().fromArray(tilt));
  const lip=new Vector3(0,.18,0).applyQuaternion(rotation).add(point);
  rememberGrip(task.wine,point,0,rotation);
  props.add(white?'prepChardonnay':'prepClaret',point,0,rotation);
  if(flow>0){
    const end=new Vector3(target.x,target.y+wineLine(amount),target.z);
    const drop=end.clone().sub(lip),length=drop.length();
    const radius=.45+.55*flow;
    props.add(white?'prepWhiteFlow':'prepWineFlow',lip.clone().lerp(end,.5),0,
      new Quaternion().setFromUnitVectors(up,drop.normalize()),null,new Vector3(radius,length,radius));
  }
  return {lip,point,hold};
}
