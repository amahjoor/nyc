import {Vector3,Matrix4} from './vendor/three.module.min.js';
import {qaxis,qinv,qmul,qrot,qslerp} from './body.js';
import {fingerPose} from './hand-poses.js';
import {limbFit} from './limb-fit.js';
import {note,TRAVEL} from './piano-keys.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
// Height from each distal joint to the pad in the playing pose.
const height={index:.0249,middle:.0223,ring:.0242};
const mul=(...parts)=>parts.reduce(qmul);

// Follow the keyboard in world space. The hand position is solved from
// the playing finger on this body, with the other fingers curled clear.
export function fitPianist(rig,pose,work,matrix){
  const chain=limbFit(rig,pose),inverse=new Matrix4().copy(matrix).invert();
  const t=work.playhead.time,beat=t*Math.PI/.615;
  const sway=Math.sin(beat*.5),nod=Math.sin(beat*2);
  function pitch(bone,axis,radians){
    const i=rig.index.get(bone),p=chain.frame(rig.bones[i].parent).q;
    pose.q[i]=mul(qinv(p),qaxis(axis,radians),p,pose.q[i]);
  }
  pitch('spine_01',X,.086+.024*sway);
  pitch('spine_03',X,.068+.033*Math.sin(beat-.44));
  pitch('spine_03',Z,.047*sway);
  pitch('Head',X,.333+.04*nod);
  pitch('Head',Y,-.09+.118*Math.sin(beat*.25));
  const size=rig.stride*new Vector3().setFromMatrixScale(matrix).y;
  for(const side of ['l','r']){
    const left=side==='l',sign=left?1:-1;
    const {x,down,lift,motion,finger,next}=note(t,left);
    const index=rig.index.get('hand_'+side),forearm=rig.index.get('lowerarm_'+side);
    const rotation=mul(qaxis(Y,x*.481),qaxis(X,.293+.642*lift),qaxis(Y,-sign*Math.PI/2),rig.world[index].q);
    const start=fingerPose(rig,'piano_'+finger,side),finish=fingerPose(rig,'piano_'+next,side);
    for(let k=0;k<start.length;k++){
      const [i,q]=start[k];
      pose.q[i]=motion?qslerp(q,finish[k][1],motion):q.slice();
    }
    const wrist=chain.frame(index),pad=digit=>chain.frame(rig.index.get(digit+'_03_'+side)).p;
    const aim=pad(finger);
    if(motion)aim.lerp(pad(next),motion);
    const tip=qrot(qinv(wrist.q),aim.sub(wrist.p).toArray());
    const h=height[finger]+(height[next]-height[finger])*motion;
    const goal=new Vector3(work.x+x*work.dx,work.y+h*size+lift-TRAVEL*down,work.z+x*work.dz);
    const target=goal.applyMatrix4(inverse).sub(new Vector3(...qrot(rotation,tip)));
    chain.solve(rig.index.get('upperarm_'+side),forearm,index,target,rotation,new Vector3(sign*1.08,-.34,-.235));
    chain.pronate(forearm,index,.786);
    pitch('thumb_01_'+side,X,-.51);
  }
}
