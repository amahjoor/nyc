import {Vector3} from './vendor/three.module.min.js';
import {qaxis,qinv,qmul,qrot,qslerp} from './body.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const mul=(...args)=>args.reduce(qmul);

export function turn(rig,pose,chain,name,axis,angle){
  const i=rig.index.get(name),q=chain.frame(rig.bones[i].parent).q;
  pose.q[i]=mul(qinv(q),qaxis(axis,angle),q,pose.q[i]);
}

export function bodyReach(rig,pose,chain,to,amount){
  if(amount<=0)return;
  const size=rig.scale;
  const lower=Math.max(0,1.235-to.y/size),high=smooth((to.y/size-1.295)/.47);
  const duck=Math.min(.603,lower*.574);
  const bend=Math.min(.934,.249+lower*.651-high*.134);
  const pelvis=rig.index.get('pelvis'),root=rig.world[rig.bones[pelvis].parent];
  // Keep the forehead clear of a nearby fixture even for the tallest
  // walkers. The wrist can extend while the knees stay over the instep.
  const forward=Math.min(.062+.104*high-.136*lower,to.z/size-.445-lower*.122);
  const shift=qrot(qinv(root.q),[-.06*size,-duck*size,forward*size]);
  const blend=smooth(amount/.41),restore=blend<1?pose.q.slice():null;
  const feet=['l','r'].map(side=>chain.frame(rig.index.get('foot_'+side)));
  for(let j=0;j<3;j++)pose.pelvis[j]+=amount*shift[j];
  turn(rig,pose,chain,'pelvis',X,bend*.47*amount);
  turn(rig,pose,chain,'spine_01',X,bend*.34*amount);
  turn(rig,pose,chain,'spine_03',X,bend*.19*amount);
  turn(rig,pose,chain,'spine_03',Y,-.414*amount);
  turn(rig,pose,chain,'clavicle_l',Z,(.48*high-.109*lower)*amount);
  for(const [i,side] of ['l','r'].entries()){
    const goal=feet[i].p;
    goal.y+=.047*high*amount;
    const q=mul(qaxis(X,.214*high*amount),feet[i].q);
    chain.solve(rig.index.get('thigh_'+side),rig.index.get('calf_'+side),rig.index.get('foot_'+side),
      goal,q,new Vector3(i===1?-.482:.521,0,1));
  }
  // Reach for balance with the free arm when the knees flex.
  const other=rig.index.get('hand_r'),base=chain.frame(other);
  const rest=chain.frame(rig.index.get('calf_r')).p.add(new Vector3(-.104,.052,.074).multiplyScalar(size));
  chain.solve(rig.index.get('upperarm_r'),rig.index.get('lowerarm_r'),other,
    base.p.lerp(rest,smooth(lower/.745)*amount),base.q,new Vector3(-1,-.32,-.46));
  if(restore)for(const name of ['upperarm_r','lowerarm_r','hand_r','thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r']){
    const i=rig.index.get(name);
    pose.q[i]=qslerp(restore[i],pose.q[i],blend);
  }
}

// Work in the body's upright axes, then put each planted ankle back on
// the floor. A lifted foot only travels across the floor on its off beat.
export function lowerStance(rig,pose,chain,bias,drop,reach,twist,roll,step,pitch=0){
  const {index,bones,world,scale}=rig;
  const root=world[bones[index.get('pelvis')].parent];
  const feet=['l','r'].map(side=>chain.frame(index.get('foot_'+side)));
  const shift=qrot(qinv(root.q),[bias*scale,-drop*scale,reach*scale]);
  for(let i=0;i<3;i++)pose.pelvis[i]+=shift[i];
  if(pitch)turn(rig,pose,chain,'pelvis',X,pitch);
  turn(rig,pose,chain,'pelvis',Y,twist);
  turn(rig,pose,chain,'pelvis',Z,roll);
  for(const [i,side] of ['l','r'].entries()){
    const s=i?-1:1,f=feet[i];
    let yaw=0;
    if(step){
      const {lift,stride,pivot}=step(s);
      f.p.x+=s*scale*.052;
      f.p.y+=scale*lift;
      f.p.z+=scale*stride;
      yaw=pivot;
    }
    chain.solve(index.get('thigh_'+side),index.get('calf_'+side),index.get('foot_'+side),
      f.p,qmul(qaxis(Y,yaw),f.q),new Vector3(s*.26+twist,0,1));
  }
}
