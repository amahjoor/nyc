import {Vector3} from './vendor/three.module.min.js';
import {qaxis,qmul,qrot,qslerp,qinv} from './body.js';
import {limbFit} from './limb-fit.js';
import {steeringGrip} from './hand-poses.js';
import {cleaningStroke,smooth} from './spill-motion.js';

function tilt(rig,pose,chain,name,angle,axis=[1,0,0]){
  const i=rig.index.get(name),parent=chain.frame(rig.bones[i].parent);
  const bend=qmul(qinv(parent.q),qmul(qaxis(axis,angle),parent.q));
  pose.q[i]=qmul(bend,pose.q[i]);
}

function foldLeg(rig,chain,side,amount){
  const [hip,knee,ankle,toe]=['thigh','calf','foot','ball'].map(n=>rig.index.get(n+'_'+side));
  const foot=chain.frame(ankle),low=chain.frame(toe).p.y;
  if(low>=-.012)return;
  // When bending the knees the instep crosses the floor long before
  // the kneecap lands. Keep each forefoot above the floor throughout.
  const p=foot.p.clone();
  p.y-=low+.01;
  const s=side==='l'?1:-1;
  chain.solve(hip,knee,ankle,p,foot.q,new Vector3(s*.24,amount,1));
}

export function fitCleanup(rig,pose,spill,matrix,props){
  const scale=new Vector3().setFromMatrixScale(matrix).x;
  const {blend,heading,wiping,pan,brush}=cleaningStroke(spill);
  const chain=limbFit(rig,pose);
  for(const side of ['l','r'])foldLeg(rig,chain,side,blend);
  tilt(rig,pose,chain,'spine_01',blend*(1.324+Math.abs(brush.z-.46)*1.18));
  tilt(rig,pose,chain,'spine_02',blend*(.22-.14*brush.h));
  tilt(rig,pose,chain,'spine_01',blend*(.218+.92*brush.x),[0,1,0]);
  tilt(rig,pose,chain,'Head',blend*-.32);
  const extend=smooth((blend-.13)/.87);
  for(const side of ['l','r']){
    const left=side==='l',s=left?1:-1;
    const tool=left?(wiping?null:'prepDustpan'):(wiping?'prepWiper':'prepBrush');
    const mark=left?pan:brush;
    const ids=['upperarm','lowerarm','hand'].map(n=>rig.index.get(n+'_'+side));
    const before=ids.map(i=>pose.q[i]);
    const q=qmul(qaxis([0,1,0],left?0:.62+brush.x),qaxis([1,0,0],Math.PI/2)),hold=steeringGrip(rig,side);
    const along=new Vector3(...qrot(q,hold.offset));
    const y=left?.174:wiping?.20:.188+brush.h;
    const point=tool?new Vector3(mark.x,y,mark.z):new Vector3(.165,.185,.195);
    const goal=point.clone().divideScalar(scale).sub(along);
    chain.solve(...ids,goal,q,new Vector3(.83*s,-.3,-.62));
    chain.pronate(ids[1],ids[2]);
    if(extend<1)ids.forEach((joint,i)=>pose.q[joint]=qslerp(before[i],pose.q[joint],extend));
    for(const [i,rotation] of hold.rotations)pose.q[i]=qslerp(pose.q[i],rotation,extend);
    if(!tool || blend<.18)continue;
    const hand=chain.frame(ids[2]);
    const grip=hand.p.clone().add(new Vector3(...qrot(hand.q,hold.offset))).applyMatrix4(matrix);
    const size=smooth((blend-.18)/.26);
    props.add(tool,grip,heading,null,null,size<1?new Vector3(size,size,size):null);
  }
}
