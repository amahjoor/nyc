import {Quaternion,Vector3} from './vendor/three.module.min.js';
import {qaxis,qmul,qslerp} from './body.js';
import {limbFit} from './limb-fit.js';
import {reachHand,wrist} from './hand-contact.js';
import {fingerPose} from './hand-poses.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
const hands=[1,-1].map(sign=>({
  sign,side:sign>0?'l':'r',
  // Flatten the four finger pads under the base. The open thumb
  // stays outside the end panel, bracing the carton as it turns.
  q:qmul(qaxis(Y,-sign*.54),qmul(qaxis(X,-.008),qmul(qaxis(Z,.12*sign),wrist([0,sign,0],Z))))
}));

// During a fitting or exchange the caller has already posed the single
// supporting hand. Slide it under the base before freeing the other one.
export function carryBox(rig,pose,scale=1,single=null,transfer=0){
  return supportBox(rig,pose,scale,single,transfer,.1685,.302,1,.093);
}

// The lid overhangs the carton by 5 mm. Brace the wall below that lip,
// keeping the near edge of the flat 46 cm box clear of the stomach.
export function carryPizzaBox(rig,pose,scale=1,hand=null,actor=null){
  const reach=ease(hand?.reach||0);
  let pass;
  if(reach && hand.target && actor){
    const {target,receive}=hand,yaw=actor.heading??actor.angle;
    const x=target.x-actor.x,z=target.z-actor.z,sin=Math.sin(yaw),cos=Math.cos(yaw);
    pass={position:new Vector3(x*cos-z*sin,target.y-actor.y,z*cos+x*sin).divideScalar(scale),
      rotation:new Quaternion().fromArray(qaxis(Y,target.angle+(receive?Math.PI:0)-yaw)),reach};
  }
  return supportBox(rig,pose,scale,null,0,.23,.38+.108*reach,hand?.grip??1,.138,pass);
}

function supportBox(rig,pose,scale,single,transfer,halfWidth,depth,grasp,inset,pass){
  const chain=limbFit(rig,pose),s=rig.scale;
  const joint=(name,side)=>chain.frame(rig.index.get(name+'_'+side));
  const left=joint('upperarm','l').p,right=joint('upperarm','r').p;
  const position=left.clone().lerp(right,.5).add(new Vector3(0,-.251*s,depth*s));
  const yaw=.34*Math.atan2(right.z-left.z,left.x-right.x);
  const rotation=new Quaternion().fromArray(qaxis(Y,yaw));
  if(pass){
    position.lerp(pass.position,pass.reach);
    rotation.slerp(pass.rotation,pass.reach);
  }
  if(single){
    position.lerp(single.position,transfer);
    rotation.slerp(single.rotation,transfer);
  }
  const grip=[];
  for(const {side,sign,q} of hands){
    const amount=side==='r'?grasp*(1-ease(transfer/.78)):grasp;
    if(!amount)continue;
    const size=rig.bones[rig.index.get('middle_01_'+side)].t[1]/.104;
    const goal=new Vector3(sign*(halfWidth/scale+.027*size),-.0287*size,-inset*size)
      .applyQuaternion(rotation).add(position);
    const pole=new Vector3(sign*.596,-1,-.39);
    let orientation=qmul(rotation.toArray(),q),rotations=fingerPose(rig,'support',side);
    if(transfer && side==='l'){
      const end=joint('hand',side);
      // Work in the carton frame during the regrip. The two holds
      // are at different heights when the clerk goes down on one knee.
      const local=end.p.sub(single.position).applyQuaternion(single.rotation.clone().invert());
      goal.lerp(local.applyQuaternion(rotation).add(position),ease((transfer-.17)/.83));
      goal.y-=.0042*size*Math.sin(Math.PI*transfer);
      pole.lerp(joint('lowerarm',side).p.sub(left).normalize(),transfer);
      orientation=qslerp(orientation,end.q,transfer);
      rotations=rotations.map(([i,rot])=>[i,qslerp(rot,pose.q[i],ease(transfer/.28))]);
    }
    if(transfer && side==='r')goal.x-=.036*Math.sin(Math.PI*amount)*size;
    const contact=reachHand(rig,pose,chain,side,'support',orientation,goal,
      {amount,rotations,offset:[0,0,0],pole});
    if(contact)grip.push(contact);
  }
  return {position,rotation,grip};
}
