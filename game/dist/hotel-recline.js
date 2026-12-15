import {qinv,qrot,qslerp} from './body.js';
import {fingerPose} from './hand-poses.js';
import {limbFit} from './limb-fit.js';

const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// Work in the guest's own frame. The seat turns along the mattress while
// the legs lift, so the knees need to clear the duvet before the pivot.
export function fitRecline(motion,rig,pose,seat){
  const {bed,progress:t}=seat,weight=ease((t-.324)/.246);
  if(!weight)return;
  const lean=bed.lean,breath=Math.sin(bed.clock*1.48)*lean;
  const leanAngle=11+72*lean;
  const set=(name,turns,w=weight)=>{
    const i=rig.index.get(name);
    pose.q[i]=qslerp(pose.q[i],motion.turned(name,turns),w);
  };
  const push=Math.sin(lean*Math.PI);
  set('pelvis',['x',-leanAngle]);
  set('spine_01',['x',4*push]);
  set('spine_02',['x',3*push+.69*breath]);
  set('spine_03',['x',2+4*push+.35*breath]);
  set('neck_01',['x',6+7*push]);
  set('Head',['x',8+9*push,'y',-8*lean+.5*breath]);
  for(const sign of [1,-1]){
    const side=sign===1?'_l':'_r';
    const inner=bed.swing*sign>0;
    const lift=ease((t-(inner?.353:.414))/.188);
    const settle=ease((t-(inner?.612:.686))/.278);
    const knee=lift*(1-settle);
    const raised=inner?8:3;
    // Lower the ankles separately, with one knee still a little raised.
    set('thigh'+side,['x',leanAngle-90-38*knee-raised*settle,'z',sign*(6+3*knee)]);
    set('calf'+side,['x',90*(1-lift)+69*knee+(raised*2+8)*settle]);
    set('foot'+side,['x',-29*knee+(15-raised)*settle,'y',sign*11*settle]);
    // Brace at the edge, then let the left hand rest over the abdomen.
    const across=sign===1;
    set('upperarm'+side,['x',across?39*lean:0,'z',-sign*(70+(across?5:9)*lean),'x',17*(1-lean)+(across?4:6)*lean]);
    set('lowerarm'+side,['x',across?-22*lean:0,'y',-sign*(12+(across?71:4)*lean)]);
    set('hand'+side,['x',across?0:6*lean,'z',-sign*(across?37:3)*lean]);
    for(const [i,q] of fingerPose(rig,across?'support':'relaxed',side[1]))pose.q[i]=qslerp(pose.q[i],q,weight);
  }
  // Set the hip above the measured linen, independently of leg length.
  const chain=limbFit(rig,pose),root=chain.frame(rig.bones[motion.pelvis].parent);
  const y=seat.seatHeight+.102*rig.stride+.017*push;
  const goal=qrot(qinv(root.q),[-root.p.x,y-root.p.y,-root.p.z]);
  for(let k=0;k<3;k++)pose.pelvis[k]+=(goal[k]-pose.pelvis[k])*weight;
}
