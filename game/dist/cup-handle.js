import {Vector3} from './vendor/three.module.min.js';
import {qaxis,qmul,qinv,qrot} from './body.js';
import {bendFinger,fingerLinks} from './finger-ik.js';

// Relative to the outside of a porcelain handle, in millimetres. The
// index hooks inside, thumb above it. Keep the last two fingers outside
// the loop so the heel of the hand clears a low saucer.
const pads=[
  [3,9,-10,-.2,.9,-.56],
  [-8,1,-2,-.21,0,1],
  [8,-6,-3,-.143,.01,1],
  [24,-6,-8,.2,.06,1],
  [34,-7,-18,.49,.13,.86]
];
const grips=new WeakMap();

export function handleGrip(rig,side,scale=1){
  const sign=side==='l'?1:-1;
  if(!grips.has(rig))grips.set(rig,{});
  const cache=grips.get(rig);
  if(cache[side]?.scale===scale)return cache[side];
  const yaw=qaxis([0,1,0],-sign*.61);
  const pitch=qaxis([1,0,0],.6),roll=qaxis([0,0,1],sign*.85);
  const palm=[0,Math.SQRT1_2,Math.SQRT1_2,0];
  const q=qmul(yaw,qmul(pitch,qmul(roll,palm)));
  const size=rig.bones[rig.index.get('middle_01_'+side)].t[1]*scale/.104;
  const wrist=new Vector3(sign*.083,.09,-.066).multiplyScalar(size);
  const rotations=[];
  for(const [i,[x,y,z,dx,dy,dz]] of pads.entries()){
    const finger=fingerLinks(rig,side,i+1,scale,q);
    const target=new Vector3(sign*x,y,z).multiplyScalar(.001).sub(wrist).sub(finger.root);
    const curve=bendFinger(rig,finger,q,target,new Vector3(sign*dx,dy,dz));
    for(let k=0;k<3;k++)rotations.push([finger.joints[k],curve[k]]);
  }
  const offset=qrot(qinv(q),wrist.multiplyScalar(-1/scale).toArray());
  return cache[side]={q,offset,rotations,scale};
}
