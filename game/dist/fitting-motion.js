import {carryBox} from './box-motion.js';
import {Quaternion,Vector3} from './vendor/three.module.min.js';
import {qrot,qslerp} from './body.js';
import {gripOffsetFor} from './body-motion.js';
import {limbFit} from './limb-fit.js';
import {reachHand,wrist} from './hand-contact.js';
import {turn,lowerStance} from './standing-reach.js';
import {streetStance} from './street-stance.js';

const X=[1,0,0],Y=[0,1,0];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// Shared marks at the bench, independent of draw order. Work in the
// seated customer's frame even when the storefront walls are skewed.
export function checkFit(rig,pose,task,actor,matrix){
  const {person,seconds,side}=task.fitting;
  const t=seconds-task.time;
  const hold=(begin,duration,end,release)=>ease((t-begin)/duration)*ease((end-t)/release);
  const lift=hold(.315,.684,seconds-.383,.607);
  const bend=hold(.113,.847,seconds-.067,.869);
  const check=hold(1.032,.461,seconds-1.043,.436);
  const inverse=matrix.clone().invert();
  const local=({x,y,z},lift=0)=>new Vector3(x,y+lift,z).applyMatrix4(inverse);
  const ankle=local(task.fitting.ankle);
  const toe=local(task.fitting.toe,.024*Math.cos(12.34*t));
  const chain=limbFit(rig,pose);
  if(actor===person){
    const suffix=side>0?'l':'r',joint=b=>rig.index.get(b+'_'+suffix);
    const foot=chain.frame(joint('foot'));
    const target=foot.p.lerp(ankle,lift);
    const q=qslerp(foot.q,(rig.bind||rig.world)[joint('foot')].q,lift);
    if(lift>0)chain.solve(joint('thigh'),joint('calf'),joint('foot'),target,q,new Vector3(side*.214,1,0));
    const lean=hold(.572,.832,seconds-.16,.992);
    turn(rig,pose,chain,'spine_01',X,.131*lean);
    turn(rig,pose,chain,'spine_03',X,.075*lean);
    turn(rig,pose,chain,'neck_01',X,.177*bend);
    turn(rig,pose,chain,'Head',X,.229*lean+.084*check);
    turn(rig,pose,chain,'Head',Y,.171*side*bend);
    return {ankle,foot:chain.frame(joint('foot')).p};
  }

  streetStance(rig,pose,actor.time||0,0,true);
  const pad=gripOffsetFor(rig,'tray'),palm=()=>chain.frame(rig.index.get('hand_l'));
  const support=()=>{const hand=palm();return hand.p.add(new Vector3(...qrot(hand.q,pad)));};
  const from=support();
  const scale=new Vector3().setFromMatrixScale(matrix).x;
  // Shift the carton onto the left palm just before bending both
  // knees. Separate the easing curves to avoid a lurch mid-crouch.
  const transfer=hold(.025,.783,seconds-.014,.798);
  if(bend===0)return carryBox(rig,pose,scale,{position:from,rotation:new Quaternion()},transfer);
  // Keep the carton level off the left knee while the free hand checks
  // the toe. Put the weight back over both heels before standing up.
  const drop=.49+.04*check+.031*ease((toe.z/rig.scale-.455)/.156);
  lowerStance(rig,pose,chain,-.044*bend,drop*bend,-.132*bend,.08*bend,.029*bend,null,.333*bend);
  turn(rig,pose,chain,'spine_01',X,.331*bend);
  turn(rig,pose,chain,'spine_03',X,.18*bend+.109*check);
  turn(rig,pose,chain,'spine_03',Y,.169*bend);
  turn(rig,pose,chain,'neck_01',X,.182*bend);
  turn(rig,pose,chain,'Head',X,.123*bend+.068*check);
  const box=from.lerp(new Vector3(.37,.654,.257).multiplyScalar(rig.scale),bend);
  reachHand(rig,pose,chain,'l','platter',[.5,.5,.5,.5],box,
    {offset:pad,pole:new Vector3(.834,-.983,-.864),amount:ease(bend/.33)});
  const goal=toe.clone();
  goal.y+=.167*(1-check)*rig.scale;
  const q=wrist([-.70,.70,.295],[.234,-.81,.627]);
  const touch=reachHand(rig,pose,chain,'r','point',q,goal,
    {pole:new Vector3(-.924,-.676,-.809),amount:ease(bend/.997),bendLimit:1.002});
  const carton={position:support(),rotation:new Quaternion()};
  const held=transfer<1?carryBox(rig,pose,scale,carton,transfer):carton;
  return {...held,touch,toe};
}
