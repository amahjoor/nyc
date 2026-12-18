import {Vector3,Quaternion,Euler} from './vendor/three.module.min.js';
import {limbFit} from './limb-fit.js';
import {lowerStance,turn} from './standing-reach.js';
import {steeringGrip} from './hand-poses.js';
import {reachHand,wrist} from './hand-contact.js';

const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

// Knees bend over the current stride. Keep the deck still until the
// fingers close, then carry it by the same rail while the gait continues.
export function fitBoardRecovery(rig,pose,p,b,board){
  const {side:s,across,along,t,delay,contact}=b.pickup;
  const side=s>0?'l':'r',chain=limbFit(rig,pose),scale=rig.scale;
  const reach=smooth(t/delay),after=t-delay;
  const lift=smooth(after/.47),bend=reach*(1-lift);
  const stow=smooth((after-.93)/.32);
  const amount=smooth(t/delay*1.13)*(1-smooth((after-1.237)/.173));
  const from=contact||p;
  const grip=new Vector3(across,.002,along);
  const rotation=new Quaternion().setFromEuler(new Euler(b.pitch,b.angle-from.angle,b.roll,'YXZ'));
  const goal=new Vector3(b.x-from.x,b.y-from.y,b.z-from.z)
    .applyAxisAngle(new Vector3(0,1,0),-from.angle).add(grip.clone().applyQuaternion(rotation));
  const h=goal.y/scale,span=goal.x*s/scale;
  const offset=clamp(span-.28,-.211,.35);
  const pitch=clamp(.438+goal.z/scale*.476,.362,.84);
  lowerStance(rig,pose,chain,s*offset*.32*bend,clamp((s<0?.516:.471)-h*.389,.31,.548)*bend,
    clamp(goal.z/scale-.52,-.163,.077)*bend,s*offset*.76*bend,-s*(offset*.41+.053)*bend,null,pitch*bend);
  turn(rig,pose,chain,'spine_01',[1,0,0],.469*bend);
  turn(rig,pose,chain,'spine_03',[1,0,0],.16*bend);
  turn(rig,pose,chain,'spine_01',[0,1,0],s*(offset*.82-.24)*bend);
  turn(rig,pose,chain,'Head',[1,0,0],-.262*bend);
  const free=s>0?'r':'l';
  turn(rig,pose,chain,'upperarm_'+free,[1,0,0],-.65*bend);

  const gait=chain.frame(rig.index.get('hand_'+side)).p;
  goal.lerp(new Vector3(s*(.403-.055*stow),.854+.112*stow,
    .094+clamp(gait.z/scale*.3,-.115,.093)-.493*stow).multiplyScalar(scale),lift);
  goal.x+=s*.105*Math.sin(Math.PI*lift);
  goal.y+=.094*Math.sin(Math.PI*lift);
  const hold=steeringGrip(rig,side);
  const q=wrist([-s,.16,.15*s],[0,-1,.51-.54*lift]);
  const hit=reachHand(rig,pose,chain,side,'wrap',q,goal,{...hold,amount,
    pole:new Vector3(s*.66,.04,-.94),bendLimit:1.15});
  if(!contact)return;
  if(after>=1.237){board.visible=false;return;}
  // Turn the selected edge uppermost with the trucks out. Fit the
  // contact to the actual hand, including on short avatar rigs.
  const rail=Math.sign(across);
  const held=new Quaternion().setFromEuler(new Euler(
    (.091+.825*stow)*s,s===rail?0:Math.PI,rail*1.45,'YXZ'));
  rotation.slerp(held,smooth(after/.506));
  const hand=hit.actual;
  board.position.copy(hand).sub(grip.applyQuaternion(rotation))
    .applyAxisAngle(new Vector3(0,1,0),p.angle).add(p);
  board.quaternion.setFromAxisAngle(new Vector3(0,1,0),p.angle).multiply(rotation);
}
