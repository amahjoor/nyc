import {Vector3,Quaternion} from './vendor/three.module.min.js';
import {qaxis,qmul,qinv,qrot} from './body.js';
import {wrist,reachHand} from './hand-contact.js';
import {bookGrip} from './hand-poses.js';
import {limbFit} from './limb-fit.js';
import {board} from './book-model.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],hold=wrist([0,0,-1],[-1,0,0]);

// Measure the front of the actual jacket once, when this character
// first carries a book. The bind-pose measurement moves with the chest.
const rest=new WeakMap();
const tilt=qmul(qaxis(Y,.206),qmul(qaxis(Z,-.122),qaxis(X,-.166)));
function againstChest(rig,positions,scale){
  const previous=rest.get(rig);
  if(previous?.scale===scale && positions===previous.source)return previous;
  const bind=rig.bind||rig.world;
  const shoulder=s=>new Vector3(...bind[rig.index.get('upperarm_'+s)].p);
  const anchor=shoulder('l').lerp(shoulder('r'),.5);
  anchor.x-=.066*rig.scale;anchor.y-=.143*rig.scale;
  const inv=new Quaternion(...tilt).invert();
  const probe=new Vector3();
  let offset=.104*rig.scale;
  if(positions)for(let i=0;i<positions.length;i+=3){
    if(Math.abs(positions[i]-anchor.x)>.142/scale||Math.abs(positions[i+1]-anchor.y)>.18/scale)continue;
    probe.fromArray(positions,i).sub(anchor).applyQuaternion(inv);
    if(Math.abs(probe.x)*scale<board.w+.014 && Math.abs(probe.y)*scale<board.h+.014)
      offset=Math.max(offset,probe.z);
  }
  const spine=rig.index.get('spine_03');
  anchor.addScaledVector(new Vector3(...qrot(tilt,Z)),offset+(board.t+.024)/scale);
  const record={anchor:anchor.sub(new Vector3(...bind[spine].p)),spine,scale,source:positions};
  rest.set(rig,record);
  return record;
}

// Carry one book against the moving chest, leaving the right arm free to swing.
export function fitBook(rig,pose,scale=1,positions=null){
  const chain=limbFit(rig,pose);
  const {spine,anchor}=againstChest(rig,positions,scale);
  const chest=chain.frame(spine),turn=qmul(chest.q,qinv((rig.bind||rig.world)[spine].q));
  const q=qmul(turn,tilt);
  const goal=chest.p.add(new Vector3(...qrot(turn,anchor.toArray())));
  const {offset,rotations}=bookGrip(rig,scale,board.w,board.t);
  const grip=reachHand(rig,pose,chain,'l','support',qmul(q,hold),goal,
    {offset,rotations,pole:new Vector3(.57,-1,.398)});
  return {position:grip.actual,rotation:new Quaternion(...q),goal};
}
