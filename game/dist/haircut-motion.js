import { Matrix4, Quaternion, Vector3 } from './vendor/three.module.min.js';
import { qaxis, qinv, qmul, qrot, qslerp } from './body.js';
import { fingerPose, pinchOffset } from './hand-poses.js';
import { limbFit } from './limb-fit.js';

const smooth=value=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
const progress=service=>Math.max(0,Math.min(1,1-service.task.time/service.duration));
const up=new Vector3(0,1,0);

function turnJoint(rig,pose,chain,name,axis,angle){
  const i=rig.index.get(name),parent=chain.frame(rig.bones[i].parent).q;
  pose.q[i]=qmul(qmul(qmul(qinv(parent),qaxis(axis,angle)),parent),pose.q[i]);
}

// The grip is measured in wrist coordinates. Keep it on the work even when
// a shorter arm reaches its limit, so an implement always stays in the hand.
function reach(rig,pose,chain,side,goal,orientation,offset,weight=1){
  const ids=['upperarm','lowerarm','hand'].map(name=>rig.index.get(name+'_'+side));
  const rest=ids.map(i=>pose.q[i]);
  const wrist=goal.clone().sub(new Vector3(...qrot(orientation,offset)));
  chain.solve(...ids,wrist,orientation,new Vector3(side==='l'?1:-1,side==='l'?-1.2:-.71,-.56));
  chain.pronate(ids[1],ids[2]);
  if(weight<1)ids.forEach((i,k)=>{pose.q[i]=qslerp(rest[k],pose.q[i],weight);});
  const placed=chain.frame(ids[2]);
  return placed.p.add(new Vector3(...qrot(placed.q,offset)));
}

function pinch(rig,pose,chain,side,goal,direction,weight){
  const hand=rig.index.get('hand_'+side),bind=rig.world[hand].q;
  const fingers=new Vector3(...qrot(bind,rig.bones[rig.index.get('middle_01_'+side)].t)).normalize();
  const wrist=qmul(new Quaternion().setFromUnitVectors(fingers,direction.normalize()).toArray(),bind);
  for(const [i,q] of fingerPose(rig,'pinch',side))pose.q[i]=qslerp(pose.q[i],q,weight);
  return reach(rig,pose,chain,side,goal,wrist,pinchOffset(rig,side),weight);
}

// The crown landmark follows the posed head. The barber and the hat both use
// this point, including the recline and different cushion and body heights.
export function fitHaircutCustomer(rig,pose,service,bindCrown,hasHat,matrix){
  const chain=limbFit(rig,pose),head=rig.index.get('Head'),p=progress(service);
  const cutting=service.stage==='cutting hair',combing=service.stage==='combing sections';
  const nod=combing?smooth(p):cutting?1-smooth(p):0;
  turnJoint(rig,pose,chain,'neck_01',[1,0,0],.12*nod);
  turnJoint(rig,pose,chain,'Head',[0,1,0],cutting?.13*Math.sin(p*Math.PI*2):0);
  const frame=chain.frame(head),bind=rig.bind[head];
  const delta=new Vector3(...bindCrown).sub(new Vector3(...bind.p));
  const crown=frame.p.clone().add(new Vector3(...qrot(qmul(frame.q,qinv(bind.q)),delta.toArray())));
  (service.crown??=new Vector3()).copy(crown).applyMatrix4(matrix);
  service.headScale=Math.max(.7,Math.min(1.18,delta.length()*new Vector3().setFromMatrixScale(matrix).x/.142));
  if(!hasHat)return null;

  const removing=service.stage==='settling into the chair',returning=service.stage==='checking the mirror';
  const gesture=removing?p:returning?1-p:1;
  const off=smooth((gesture-.30)/.70),scale=rig.scale;
  const lap=chain.frame(rig.index.get('pelvis')).p.add(new Vector3(0,.12*scale,.27*scale));
  const hat=crown.clone().lerp(lap,smooth((off-.22)/.78));
  // Clear the crown and brim, then bring the hat around the face to the lap.
  hat.y+=.19*scale*Math.sin(Math.PI*smooth(off/.55));
  hat.z+=.23*scale*Math.sin(Math.PI*off);
  const brim=hat.clone().add(new Vector3(-.079*scale,-.057*scale,.063*scale));
  pinch(rig,pose,chain,'r',brim,new Vector3(.5,.25-off*.65,.58),smooth(gesture/.30));
  return hat.sub(crown);
}

function toolRotation(forward){
  const z=forward.clone().normalize(),x=up.clone().cross(z).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,z.clone().cross(x),z));
}

// The thumb and ring finger sit inside the two bows. Their separation controls
// the opening, and the index finger establishes the direction of the blades.
export function shearGrip(wrist,ring,thumb,index,scale=1){
  const across=thumb.clone().sub(ring);
  const spread=Math.max(0,Math.asin(Math.min(.91,across.length()*scale/(2*Math.hypot(.056,.006))))-Math.atan2(.006,.056));
  across.normalize();
  const normal=index.clone().sub(wrist).cross(across).normalize(),forward=across.clone().cross(normal);
  const rotation=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(across,normal,forward));
  const hinge=ring.clone().lerp(thumb,.5).addScaledVector(forward,(.056*Math.cos(spread)-.006*Math.sin(spread))/scale);
  return {rotation,hinge,spread};
}

export function fitBarberHands(rig,pose,service,matrix){
  const chain=limbFit(rig,pose),inverse=matrix.clone().invert(),crown=new Vector3().copy(service.crown).applyMatrix4(inverse);
  const scale=new Vector3().setFromMatrixScale(matrix).x, yaw=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(matrix));
  // There is one continuous arc, including the two handovers. The thumb
  // closes on the lifted section. Approach from outside the head so that
  // a cut on the far side does not turn the palm back towards the elbow.
  const p=progress(service),cut=service.stage==='cutting hair',finish=service.stage==='styling hair';
  const weight=cut?1:finish?smooth((1-p)/.17):smooth(p/.18);
  const work=cut?1:finish?1-smooth(p/.21):smooth((p-.77)/.23);
  const sweep=cut?p:finish?1:0;
  const beat=p*(cut?6:2);
  const stroke=(1-Math.cos(beat*Math.PI*2))*.5;
  const bearing=cut?-.79*Math.cos(p*Math.PI*2):-.79+1.12*stroke;
  const trim=.379+.75*sweep+.195*stroke;
  const brush=finish?1.129-1.2*stroke:.379-.47*Math.sin(p*4*Math.PI);
  const elevation=trim*work+brush*(1-work);
  const radius=service.headScale??1;
  const surface=new Vector3(.094*Math.sin(bearing)*Math.cos(elevation),
    -.122+.137*Math.sin(elevation),.019-.119*Math.cos(bearing)*Math.cos(elevation)).multiplyScalar(radius/scale).add(crown);
  const tangent=new Vector3(.94,.24,.39+.254*Math.sin(bearing)).normalize();
  const lean=weight*Math.max(-.073,Math.min(.222,(crown.z-.54)*1.06));
  turnJoint(rig,pose,chain,'spine_01',[1,0,0],lean);
  turnJoint(rig,pose,chain,'spine_02',[0,1,0],weight*.11*Math.sin(bearing));
  turnJoint(rig,pose,chain,'Head',[1,0,0],weight*Math.max(.09,Math.min(.49,(rig.world[rig.index.get('Head')].p[1]-surface.y)*1.61)));
  const combTurn=toolRotation(tangent),combGoal=surface.clone().addScaledVector(tangent,-.089/scale);
  combGoal.y+=(.023-.016*work)/scale;
  const comb=pinch(rig,pose,chain,'r',combGoal,new Vector3(.46,.25,.81),weight);
  const parts=[{tool:'barberComb',point:comb.applyMatrix4(matrix),rotation:yaw.clone().multiply(combTurn)}];

  for(const [i,q] of fingerPose(rig,'shears','l'))pose.q[i]=q.slice();
  const joint=name=>chain.frame(rig.index.get(name+'_l'));
  const thumb=['thumb_01_l','thumb_02_l','thumb_03_l'].map(name=>rig.index.get(name));
  const [base,knuckle,tip]=thumb.map(i=>chain.frame(i)),ring=joint('ring_03').p;
  const open=cut?(1-Math.cos(beat*Math.PI*4))*.5:0;
  const bow=ring.clone().addScaledVector(tip.p.clone().sub(ring).normalize(),(.013+.041*open)/scale);
  chain.solve(...thumb,bow,tip.q,knuckle.p.sub(base.p));
  const hand=joint('hand'),grip=shearGrip(hand.p,ring,joint('thumb_03').p,joint('index_03').p,scale);
  const offset=qrot(qinv(hand.q),grip.hinge.clone().sub(hand.p).toArray());
  const direction=new Vector3(-.84,.22-.61*(1-work),.36-.24*Math.sin(bearing)).normalize();
  const hinge=surface.clone().addScaledVector(direction,-.073/scale);
  hinge.y+=.021/scale;
  hinge.z-=.009/scale;
  const stay=chain.frame(rig.index.get('upperarm_l')).p.add(new Vector3(.057,-.225,.34));
  hinge.lerp(stay,1-work);
  // Roll the grip along the tool axis to bring the thumb over the
  // client. The turn is shared between the forearm and wrist.
  const natural=new Quaternion(0,Math.SQRT1_2,Math.SQRT1_2,0);
  const local=new Quaternion(...hand.q).invert().multiply(grip.rotation);
  const axis=new Vector3(0,0,1).applyQuaternion(local).applyQuaternion(natural);
  const wrist=new Quaternion().setFromUnitVectors(axis,direction).multiply(natural).premultiply(new Quaternion().setFromAxisAngle(direction,1.95)).toArray();
  const actual=reach(rig,pose,chain,'l',hinge,wrist,offset,weight).applyMatrix4(matrix);
  const turned=yaw.multiply(new Quaternion(...chain.frame(rig.index.get('hand_l')).q))
    .multiply(new Quaternion(...hand.q).invert()).multiply(grip.rotation);
  for(const [tool,angle] of [['shearA',-grip.spread],['shearB',grip.spread]]){
    parts.push({tool,point:actual,rotation:turned.clone().multiply(new Quaternion().setFromAxisAngle(up,angle))});
  }
  return parts;
}
