import {Vector3,Quaternion,Matrix4} from './vendor/three.module.min.js';
import {qaxis,qmul,qinv,qrot,qslerp} from './body.js';
import {wrist,reachHand} from './hand-contact.js';
import {bookGrip} from './hand-poses.js';
import {limbFit} from './limb-fit.js';
import {board} from './book-model.js';
import {counterLean} from './checkout-motion.js';
import {roomLocal,roomPoint} from './room.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],hold=wrist([0,0,-1],[-1,0,0]);

// Measure the front of the actual jacket once, when this character
// first carries a book. The bind-pose measurement moves with the chest.
const rest=new WeakMap();
const tilt=qmul(qaxis(Y,.206),qmul(qaxis(Z,-.122),qaxis(X,-.166)));
function againstChest(rig,positions,scale,cover){
  const previous=rest.get(rig);
  if(previous?.scale===scale && previous.cover===cover && positions===previous.source)return previous;
  const bind=rig.bind||rig.world;
  const shoulder=s=>new Vector3(...bind[rig.index.get('upperarm_'+s)].p);
  const anchor=shoulder('l').lerp(shoulder('r'),.5);
  anchor.x-=.066*rig.scale;anchor.y-=.143*rig.scale;
  const inv=new Quaternion(...tilt).invert();
  const probe=new Vector3();
  let offset=.104*rig.scale;
  // Crowd clothing is packed into a single buffer. The player can wear
  // separate layers, so include the outermost point across every piece.
  function measure(vertices){
    if(!vertices)return;
    for(let i=0;i<vertices.length;i+=3){
      if(Math.abs(vertices[i]-anchor.x)>Math.max(.142,cover.w+.055)/scale||Math.abs(vertices[i+1]-anchor.y)>(cover.h+.052)/scale)continue;
      probe.fromArray(vertices,i).sub(anchor).applyQuaternion(inv);
      if(Math.abs(probe.x)*scale<cover.w+.014 && Math.abs(probe.y)*scale<cover.h+.014)
        offset=Math.max(offset,probe.z);
    }
  }
  if(Array.isArray(positions)&&positions[0]?.geometry){
    for(const mesh of positions)measure(mesh.geometry.attributes?.position?.array);
  }else measure(positions);
  const spine=rig.index.get('spine_03');
  anchor.addScaledVector(new Vector3(...qrot(tilt,Z)),offset+(cover.t+.024)/scale);
  const record={anchor:anchor.sub(new Vector3(...bind[spine].p)),spine,scale,cover,source:positions};
  rest.set(rig,record);
  return record;
}

// The right edge of a flat copy overhangs the counter. Leave space for
// a thumb underneath it and for the clerk's terminal at the back.
export function pickupBook(room,floor,person){
  const desk=room.things.find(t=>t.counter==='books');
  if(!desk)return null;
  const local=roomLocal(room,person.x,person.z),b=desk.b-desk.d/2+.013;
  const right=room.tx*room.nz-room.tz*room.nx>0?1:-1;
  const aim=local.a-(b-local.b)*room.skew-.048*right;
  const span=desk.w/2-board.h-.031;
  const [x,z]=roomPoint(room,Math.max(desk.a-span,Math.min(desk.a+span,aim)),b);
  const reach=Math.hypot(x-person.x,z-person.z);
  if(reach>.676||reach<.344)return null;
  return {x,y:floor+desk.h+board.t+.001,z,heading:Math.atan2(-room.nx,-room.nz)};
}
const flat=qmul(qaxis(X,-Math.PI/2),qaxis(Z,Math.PI/2));
export function counterCopy(props,visit){
  const {x,y,z,heading}=visit.pickup;
  const q=qmul(qaxis(Y,heading),flat);
  props.add(visit.item.sku,new Vector3(x,y,z),heading,new Quaternion(...q));
}

const ease=value=>value<=0?0:value>=1?1:value*value*(3-2*value);

// Carry one book against the moving chest, leaving the right arm free to swing.
export function fitBook(rig,pose,scale=1,positions=null,visit=null,matrix=null,cover=board){
  const chain=limbFit(rig,pose);
  const start=visit?.pickup;
  let lift=1,amount=1,at,orientation;
  if(start && visit.wait>.121 && matrix){
    const inverse=matrix.clone().invert();
    at=new Vector3(start.x,start.y,start.z).applyMatrix4(inverse);
    const basis=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(inverse));
    orientation=qmul(qmul(basis.toArray(),qaxis(Y,start.heading)),flat);
    lift=ease((1.247-visit.wait)/1.126);
    amount=ease((2.232-visit.wait)/.793);
    const look=ease((2.524-visit.wait)/.614)*(1-lift);
    // In a shallow shop the last path node can be a little farther
    // from the edge. Shift the hips before extending the forearm.
    const target=at.clone();
    target.z+=.624*Math.max(0,at.z-.516/scale);
    counterLean(rig,pose,chain,target,1,amount*(1-lift),look);
    if(!amount)return {position:at,rotation:new Quaternion(...orientation),goal:at};
  }
  const {spine,anchor}=againstChest(rig,positions,scale,cover);
  const chest=chain.frame(spine),turn=qmul(chest.q,qinv((rig.bind||rig.world)[spine].q));
  let q=qmul(turn,tilt);
  const goal=chest.p.add(new Vector3(...qrot(turn,anchor.toArray())));
  if(lift<1){
    q=qslerp(orientation,q,lift);
    goal.lerp(at,1-lift);
    goal.y+=Math.sin(Math.PI*lift)**.712*.066/scale;
  }
  const {offset,rotations}=bookGrip(rig,scale,cover.w,cover.t);
  const grip=reachHand(rig,pose,chain,'l','support',qmul(q,hold),goal,
    {offset,rotations,amount,pole:new Vector3(.57-.14*(1-lift),-1,.398-1.04*(1-lift)+.41*lift*(1-lift))});
  if(lift===0)return {position:goal,rotation:new Quaternion(...q),goal,grip};
  return {position:grip.actual,rotation:new Quaternion(...q),goal,grip};
}
