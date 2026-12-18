import {Vector3,Quaternion} from './vendor/three.module.min.js';
import {qaxis,qmul,qrot,qslerp} from './body.js';
import {indexContact} from './hand-poses.js';
import {reachHand,wrist} from './hand-contact.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const palm=wrist(Y,Z),flip=qaxis(Y,Math.PI);
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// Support points of the baked street handset, measured in metres along
// the case and behind the screen. The curved lens stands proud of its rim.
const heel={y:-.0745,depth:.0013},lens={y:.041706,depth:.007159};
const slope=Math.atan2(lens.depth-heel.depth,lens.y-heel.y);
const flat=qaxis(X,Math.PI*.5-slope);
const clearance=heel.depth*Math.cos(slope)-heel.y*Math.sin(slope)+.00001;

export function phoneOnTable(spot,x,y,z,heading,scale){
  const s=Math.sin(heading),c=Math.cos(heading),dx=spot.x-x,dz=spot.z-z;
  const position=new Vector3(dx*c-dz*s,spot.y+clearance-y,dx*s+dz*c).multiplyScalar(1/scale);
  const q=qmul(qaxis(Y,spot.heading-heading),flat);
  return {position,q,rotation:new Quaternion().fromArray(qmul(q,flip))};
}

// Target the pad of the index, with the other fingers curled over
// the table. Clear the edge before moving the wrist over the glass.
export function tapOnTable(rig,pose,chain,phone,scale,touch,typing,glance,beat){
  if(!(typing>0))return;
  const contact=typing*touch.contact;
  const high=.00768+.026*(1-contact)+.021*glance+.007*beat;
  const target=phone.position.clone().addScaledVector(
    new Vector3(...qrot(phone.q,[touch.x,touch.y-.018*glance,-high])),1/scale);
  const lift=ease((typing-.08)/.59),forward=ease((typing-.44)/.56);
  const port=new Vector3(-.011,.146,.226).multiplyScalar(1/scale);
  port.y+=(phone.position.y+.052/scale-port.y)*lift;
  target.lerp(port,1-forward);
  const aim=qmul(qaxis(Y,.58+touch.x),qmul(qaxis(X,.713+.08*glance),palm));
  const across=qmul(qaxis(Y,1.12),qmul(qaxis(X,.31),palm));
  const q=qslerp(across,aim,ease((typing-.43)/.57));
  return reachHand(rig,pose,chain,'r','point',q,target,{
    offset:indexContact(rig),amount:ease(typing/.4),
    // Draw back the elbow until the sleeve is above the table apron.
    pole:new Vector3(-1,-.225,-.69-.465*(1-forward)),
  });
}
