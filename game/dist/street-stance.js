import { Vector3 } from './vendor/three.module.min.js';
import { qmul, qinv, qrot, qaxis, qslerp } from './body.js';
import { clearStride } from './arm-swing.js';
import { fingerPose } from './hand-poses.js';
import { limbFit } from './limb-fit.js';
import { walkingBody, restingHands } from './personal-gait.js';

const X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
const smooth=t=>t*t*(3-2*t);

// A final step must land on the exact marks the standing pose will use.
export function restingFoot(rig,thigh,foot,sign){
  const {world,gait:g,stride,bind=world}=rig;
  return new Vector3(world[thigh].p[0]+sign*(g?.width??.032)*stride,
    bind[foot].p[1]+(rig.soleHeight||0),world[foot].p[2]+sign*(g?-g.balance*g.stagger:.052)*stride);
}

// A motion-capture ankle and a fitted shoe have different neutral rotations.
// Restore the shoe's own pitch throughout a stride. At rest, also plant both
// feet and let the hips and shoulders move independently over them.
export function streetStance(rig, pose, time, speed, carrying=false, weight=1, clip=null, limp=0) {
  if(weight<=0)return pose;
  const {index,bones,world,bind=world,stride}=rig;
  const idle=weight*(1-smooth(Math.min(1,Math.abs(speed)/.9)));
  const pelvis=index.get('pelvis'), root=world[bones[pelvis].parent];
  const lift=rig.soleHeight||0;
  const shift=qrot(qinv(root.q),[0,lift,0]);
  for(let k=0;k<3;k++)pose.pelvis[k]+=weight*shift[k];
  const g=rig.gait;
  function rotate(name,axis,angle){
    const i=index.get(name),parent=world[bones[i].parent].q;
    const delta=qmul(qmul(qinv(parent),qaxis(axis,angle)),parent);
    pose.q[i]=qmul(delta,pose.q[i]);
  }
  if(g && weight===1 && (clip?.id==='walk'||clip?.id==='jog'||clip?.id==='sprint')){
    return walkingBody(rig,pose,clip,time,carrying,rotate,clip.id==='walk'?limp:0);
  }
  if(idle>0) {
    // One knee is slightly softer. Match the two-and-a-half-second idle
    // clip for the crowd, whose poses wrap at its last frame.
    const phase=time*Math.PI*2/2.5+(g?.phase||0);
    const sway=g?g.balance*g.bias+.013*Math.sin(phase):.018+.011*Math.sin(phase),breath=Math.cos(phase);
    const offset=qrot(qinv(root.q),[sway*stride,lift-((g ? .019 : .013)-.002*breath)*stride,-.014*stride]);
    for(let k=0;k<3;k++)pose.pelvis[k]+=idle*(bones[pelvis].t[k]+offset[k]-pose.pelvis[k]);
    pose.q[pelvis]=qslerp(pose.q[pelvis],bones[pelvis].q,idle*.77);
    const turn=(name,axis,angle)=>rotate(name,axis,angle*idle);
    turn('spine_02',Z,sway*(g ? .58 : .97));
    if(g){
      turn('pelvis',Z,g.balance*.039);
      turn('spine_01',Z,-g.balance*.047);
      turn('spine_02',X,g.lean*.089);
      turn('spine_03',Y,g.tilt*.107);
      turn('neck_01',X,-g.lean*.061+.019*g.tilt);
      turn('Head',Z,g.tilt*.057);
    }
    turn('spine_01',X,-.113);
    turn('spine_03',X,-.068+.012*breath);
    turn('neck_01',X,.114);
    turn('neck_01',Y,(g?g.gaze*.192:-.14)+.04*Math.sin(phase-.3));
    if(!carrying){
      turn('upperarm_l',Z,-.075);
      turn('upperarm_r',Z,.067);
      turn('upperarm_l',X,.055);
      turn('upperarm_r',X,.07);
      if(g)for(const sign of [1,-1]){
        const arm=sign>0?'l':'r';
        turn('upperarm_'+arm,X,.085*g.lean+sign*.111*g.swing);
        turn('upperarm_'+arm,Z,sign*(.076*g.loose-.077));
        turn('lowerarm_'+arm,X,.114-.252*g.elbow);
      }
      for(const side of ['l','r']){
        const wrist=index.get('hand_'+side);
        pose.q[wrist]=qslerp(pose.q[wrist],bones[wrist].q,idle*.66);
        const sway=(side==='l'?1:-1)*breath;
        const relax=idle*(.83+.146*(g?.loose??.5)+.021*sway);
        for(const [i,q] of fingerPose(rig,'relaxed',side)){
          pose.q[i]=qslerp(pose.q[i],q,relax);
        }
      }
    }
  }
  const fit=idle>0 && limbFit(rig,pose);
  if(g && idle===1 && !carrying && clip?.id==='idle'){
    restingHands(rig,pose,fit,Math.cos(time*Math.PI*2/2.5+g.phase));
  }
  for(const [side,sign] of [['l',1],['r',-1]]) {
    const thigh=index.get('thigh_'+side), calf=index.get('calf_'+side), foot=index.get('foot_'+side);
    const aligned=qmul(pose.q[foot],qmul(qinv(world[foot].q),bind[foot].q));
    const ankle=weight<1?qslerp(pose.q[foot],aligned,weight):aligned;
    if(!fit){pose.q[foot]=ankle;continue;}
    const thighQ=pose.q[thigh], calfQ=pose.q[calf];
    const goal=restingFoot(rig,thigh,foot,sign);
    const yaw=g?sign*(g.turnout+.058):0;
    const planted=yaw?qmul(qaxis(Y,yaw),bind[foot].q):bind[foot].q;
    fit.solve(thigh,calf,foot,goal,planted,new Vector3(sign*.12+yaw,0,1));
    if(idle<1) {
      pose.q[thigh]=qslerp(thighQ,pose.q[thigh],idle);
      pose.q[calf]=qslerp(calfQ,pose.q[calf],idle);
      pose.q[foot]=qslerp(ankle,pose.q[foot],idle);
    }
  }
  if(!carrying && (!g || clip?.id==='idle')){
    const chain=fit||limbFit(rig,pose);
    for(const sign of [1,-1]){
      if(g?.rest==='wrist' || (g?.rest==='hip' && g.side===sign))continue;
      clearStride(rig,pose,chain,sign===1?'l':'r',weight);
    }
  }
  return pose;
}
