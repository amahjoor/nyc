import { Vector3 } from './vendor/three.module.min.js';
import { fitBallGrip } from './soccer-pose.js';
import { hoopActions } from './basketball.js';

const stance={pelvis:[0,-.105,.015],hips:['x',9],thigh_l:['x',-23,'z',7],thigh_r:['x',-27,'z',-8],
  calf_l:['x',42],calf_r:['x',47],foot_l:['x',-19],foot_r:['x',-20]};
const pocket={...stance,upperarm_r:['z',70,'y',32],lowerarm_r:['x',-70],upperarm_l:['z',-64,'y',-38],lowerarm_l:['x',-78]};
const pocketHigh={...pocket,upperarm_r:['z',27,'y',68],upperarm_l:['z',-36,'y',-65],lowerarm_r:['x',-89]};
const follow={upperarm_r:['z',-72,'y',33],lowerarm_r:['x',-12],hand_r:['x',48],
  upperarm_l:['z',30,'y',-49],lowerarm_l:['x',-34],thigh_l:['x',-8],thigh_r:['x',-15],calf_r:['x',21]};
const extended={...follow,upperarm_r:['z',-78,'y',29],upperarm_l:['z',54,'y',-33],
  lowerarm_l:['x',-12],hand_l:['x',16],hand_r:['x',14]};
const wide={...stance,pelvis:[0,-.16,.01],hips:['x',13],thigh_l:['x',-30,'z',16],thigh_r:['x',-31,'z',-15],
  calf_l:['x',49],calf_r:['x',52],upperarm_l:['z',-24,'y',-26],upperarm_r:['z',26,'y',32],
  lowerarm_l:['x',-32],lowerarm_r:['x',-36]};
const lowDribble={...stance,hips:['x',16,'z',-5],upperarm_l:['z',-48,'y',-38],lowerarm_l:['x',-66],
  upperarm_r:['z',70,'y',32],lowerarm_r:['x',-30]};
const actionClips={release:'pickupShot',pass:'pickupPass',lob:'basketballLob',jump:'basketballJump',
  catch:'basketballCatch',rebound:'basketballRebound',steal:'basketballSteal'};
const paired=['Dribble','Crossover','Layup','Shuffle'];
export const basketballClips=['basketballCelebrate','pickupSet','basketballGuard','basketballShotLeft',...Object.values(actionClips),
  ...paired.flatMap(move=>['Right','Left'].map(side=>'basketball'+move+side))];

export function writeBasketballMoves(motion,mirror){
  const define=(name,seconds,keys,loop=false)=>motion.define(name,{seconds,keys,loop});
  const up={upperarm_r:['z',-57,'y',19],lowerarm_r:['x',-28],hand_r:['z',18],
    upperarm_l:['z',32,'y',-23],lowerarm_l:['x',-56],'+spine_02':['z',5]};
  const pump={...up,upperarm_r:['z',-16,'y',27],lowerarm_r:['x',-77],'+spine_02':['z',-2,'x',6]};
  define('basketballCelebrate',1.28,[[0,{}],[.22,up],[.48,pump],[.72,up],[1.28,{}]]);
  define('pickupSet',1,[[0,pocket],[.23,{...pocket,pelvis:[0,-.15,.03]}],[.60,pocketHigh],[1,pocketHigh]]);
  const jumper=[[0,pocketHigh],[.13,follow],[.28,follow],
    [.44,{...pocket,pelvis:[0,-.15,0],upperarm_r:follow.upperarm_r,hand_r:follow.hand_r}],[.59,{}]];
  define('pickupShot',hoopActions.release.duration,jumper);
  define('basketballShotLeft',hoopActions.release.duration,jumper.map(([t,p])=>[t,mirror(p)]));
  const push={upperarm_l:['z',-12,'y',-82],upperarm_r:['z',12,'y',82],lowerarm_l:['x',-10],
    lowerarm_r:['x',-10],hand_l:['y',-18],hand_r:['y',18],'+spine_02':['x',10]};
  define('pickupPass',hoopActions.pass.duration,[[0,pocket],[.12,push],[.20,push],[.36,{}]]);
  define('basketballLob',hoopActions.lob.duration,[[0,pocket],[.12,extended],[.19,{...push,upperarm_l:['z',31,'y',-67],upperarm_r:['z',-31,'y',67]}],[.45,{}]]);
  define('basketballGuard',.8,[[0,wide],[.4,{...wide,pelvis:[.025,-.17,.02]}]],true);
  define('basketballJump',hoopActions.jump.duration,[[0,wide],[.14,extended],[.30,extended],[.46,pocketHigh],[.57,wide]]);
  define('basketballCatch',hoopActions.catch.duration,[[0,push],[.14,pocket],[.24,lowDribble]]);
  define('basketballRebound',hoopActions.rebound.duration,[[0,extended],[.12,pocketHigh],[.25,pocket],[.36,lowDribble]]);
  define('basketballSteal',hoopActions.steal.duration,[[0,wide],[.12,{...wide,hips:['x',24,'y',22],
    upperarm_r:['z',38,'y',77],lowerarm_r:['x',-8]}],[.36,wide]]);
  const layup={...follow,hips:['x',-3,'y',9],thigh_r:['x',-73],calf_r:['x',95],
    thigh_l:['x',12],calf_l:['x',23],upperarm_l:['z',-48,'y',-30]};
  const shuffle={...wide,pelvis:[-.065,-.13,.01],thigh_r:['x',-27,'z',-29],calf_r:['x',41],foot_r:['x',-16],
    thigh_l:['x',-34,'z',2],calf_l:['x',57]};
  for(const [side,pose] of [['Right',p=>p],['Left',mirror]]){
    const write=(move,seconds,keys,loop)=>define('basketball'+move+side,seconds,keys.map(([t,p])=>[t,pose(p)]),loop);
    write('Dribble',1,[[0,{...lowDribble,lowerarm_r:['x',-73]}],[.26,lowDribble],
      [.51,{...lowDribble,pelvis:[-.035,-.14,.04],'+spine_02':['z',-6]}],[.83,lowDribble]],true);
    write('Crossover',1,[[0,mirror(lowDribble)],[.23,{...wide,pelvis:[.07,-.18,.04],hips:['x',18,'z',-9,'y',-12]}],
      [.51,{...wide,pelvis:[0,-.21,.065],hips:['x',21],thigh_r:['x',-34,'z',-21],calf_r:['x',61]}],
      [.77,{...lowDribble,pelvis:[-.065,-.145,.03],hips:['x',14,'z',8,'y',13]}],[1,lowDribble]]);
    write('Layup',hoopActions.layup.duration,[[0,pocket],[.11,{...pocketHigh,thigh_r:['x',-48],calf_r:['x',77]}],
      [.19,layup],[.31,layup],[.49,{...stance,upperarm_r:['z',-26,'y',38]}],[.62,{}]]);
    write('Shuffle',.56,[[0,wide],[.16,shuffle],[.32,{...wide,pelvis:[.045,-.16,0]}],[.46,wide]],true);
  }
}
export function basketballPose(p,owns,speed,gait){
  const suffix=p.dribbleHand<0?'Left':'Right';
  if(p.actionTime>0 && !p.gather){
    const clip=p.action==='layup'?'basketballLayup'+suffix:p.action==='release' && p.dribbleHand<0?'basketballShotLeft':actionClips[p.action];
    if(clip)return {clip,time:hoopActions[p.action].duration-p.actionTime};
  }
  if(owns){
    if(p.gather)return {clip:'pickupSet',time:p.charge,weight:speed>1?.54:1};
    if(p.dribbleFrom!==p.dribbleHand)return {clip:'basketballCrossover'+suffix,time:p.dribblePhase,weight:speed>.5?.42:1};
    return {clip:'basketballDribble'+suffix,time:p.dribblePhase,weight:speed>.5?.23:1};
  }
  if(p.jockey){
    const lateral=p.dv*p.aimU-p.du*p.aimV;
    if(Math.abs(lateral)>.65)return {clip:'basketballShuffle'+(lateral>0?'Right':'Left'),time:gait};
    return {clip:'basketballGuard',time:gait,weight:speed>.5?.38:1};
  }
  return null;
}

export function fitBasketballHands(rig,pose,contact,scale=1){
  const center=new Vector3(contact.x,contact.y,contact.z).divideScalar(scale);
  fitBallGrip(rig,pose,center,.12/scale,1,contact.dribbleHand,contact.releaseHand);
}
