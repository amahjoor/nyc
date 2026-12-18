import {fitStreetPhone} from './street-phone.js';
import {Vector3,Quaternion} from './vendor/three.module.min.js';
import {qaxis,qmul,qrot,qslerp} from './body.js';
import {fitBook} from './book-motion.js';
import {coffeeVessel,fitDrink} from './drink-motion.js';
import {bookGrip,cupGrip} from './hand-poses.js';
import {wrist,reachHand} from './hand-contact.js';
import {limbFit} from './limb-fit.js';
import {counterLean} from './checkout-motion.js';
import {lowerStance,turn} from './standing-reach.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const phase=(a,b,t)=>smooth((t-a)/(b-a));
const mul=(...q)=>q.reduce(qmul);
const printWrist=wrist([0,0,-1],[-1,0,0]);
const cylinderWrist=wrist([-1,0,0],[0,0,1]);
const under=wrist([0,1,0],[-1,0,.1]);

// Keep one centre, with the hands solved on opposite edges of the same
// object. The outer palm cups a model, but a sheet is pinched against
// the first joints. Never ask the arms to follow the swinging camera.
export function fitInspection(rig,pose,work,matrix,heading){
  const {mount,variation,floor,progress:t}=work;
  const {fit,item,angle,flat}=mount;
  const {w,h,d}=fit;
  const paper=flat||item.form==='pencils';
  const long=!paper && w>.151;
  const scale=new Vector3().setFromMatrixScale(matrix).x;
  const size=rig.scale;
  const chain=limbFit(rig,pose);
  const p=Math.min(t,1-t);
  const look=phase(.006,.147,p),reach=phase(.013,.198,p);
  const extract=phase(.21,.327,p),read=phase(.278,.422,p);
  const bend=reach*(1-read);
  // Step out with the right foot first. Pull the left heel back as the
  // weight transfers, reversing both steps to put the item back.
  const rightStep=phase(.213,.335,p),leftStep=phase(.325,.424,p);
  const back=.119*rightStep+.062*leftStep;
  const sway=Math.sin(2*Math.PI*((t-.395)*2.26+variation*.218));
  const face=mul(qaxis(Y,angle-heading+Math.PI),qaxis(X,mount.options.lean));
  const base=new Vector3(mount.x,mount.y+floor,mount.z).applyMatrix4(matrix.clone().invert());
  const centre=new Vector3(0,h*.5/scale,0).applyQuaternion(new Quaternion(...face));
  const goal=base.clone().add(centre);
  const lower=Math.max(0,1.249-goal.y/size);
  const knee=Math.min(.145,.278*lower+.014);
  const lowBench=mount.y<.91;
  const lean=lowBench?.104:0;
  // First draw the article horizontally past the shelf above it. The
  // elbow folds and the legs extend before the shopper looks it over.
  goal.z-=extract*Math.min(.228/scale,Math.max(0,goal.z-.304*size));
  goal.y+=.024*phase(.203,.238,p)/scale;
  const pitch=paper?.417+.062*variation:long?-.151:.147;
  const yaw=paper?.166:long?.466:.546;
  const turnOver=mul(qaxis(Y,sway*yaw),qaxis(X,pitch+.091*Math.cos(t*17.1+variation)),qaxis(Z,.085*sway));
  const q=qslerp(face,turnOver,read);
  const inspect=new Vector3((w>.194?.011:.087)+.031*sway,1.247+.029*variation+.026*sway,.346+.022*Math.cos(t*21.7));
  goal.lerp(inspect.multiplyScalar(size),read);
  goal.z-=back*size*read;
  if(reach>0){
    const step=sign=>{
      const amount=sign===1?leftStep:rightStep;
      return {lift:.038*Math.sin(amount*Math.PI),stride:(sign===1?-.112:-.214)*amount,
        pivot:.081*sign*amount};
    };
    lowerStance(rig,pose,chain,.015*read-.013*bend+.032*(rightStep-leftStep),
      knee*bend+.012*read,(.029-lean*.31)*bend-back,-.092*bend,.021*read*sway,step,(.063+.174*lower)*bend);
    turn(rig,pose,chain,'spine_01',X,(.062+lean*.6)*bend+.027*read);
    turn(rig,pose,chain,'spine_03',X,(.103+lean*.4)*bend+.041*read);
    turn(rig,pose,chain,'spine_03',Y,-.136*bend+.076*read*sway);
  }
  const head=chain.frame(rig.index.get('Head')).p;
  const sight=Math.atan2(head.y-goal.y,Math.max(.099,goal.z-head.z));
  turn(rig,pose,chain,'Head',X,look*Math.min(.542,sight*.672-.192*bend));
  turn(rig,pose,chain,'Head',Y,look*(.16*bend+.125*read*(1+sway)));
  const radius=Math.max(.026,Math.min(.046,Math.min(w,d)*.43));
  const grip=paper?bookGrip(rig,scale,w*.5,d*.5):long?{
    offset:[.013*size,.091*size+w*.312/scale,0],
  }:cupGrip(rig,radius/scale);
  const orientation=paper?printWrist:long?under:cylinderWrist;
  const first=goal.clone();
  if(long)first.y-=h*.44/scale;
  const left=reachHand(rig,pose,chain,'l',long?'support':'wrap',qmul(q,orientation),first,
    {...grip,amount:reach});
  const other=long||w>.18||item.form==='stoop'||item.form==='mug';
  let right;
  const amount=other?phase(.225,.357,p):0;
  if(amount){
    const touch=[-Math.min(w*.309,w*.5-.013),-h*.498,-d*.047];
    const to=goal.clone().add(new Vector3(...qrot(q,touch)).multiplyScalar(1/scale));
    const hand=wrist([0,-1,0],[.718,.188,.552]);
    right=reachHand(rig,pose,chain,'r','support',qmul(q,hand),to,
      {amount,offset:[-.013*size,.117*size,.008*size]});
  }
  const rotation=new Quaternion(...qmul(q,qaxis(Y,Math.PI)));
  const position=goal.clone().sub(new Vector3(0,h*.5/scale,0).applyQuaternion(rotation));
  return {position,rotation,left,right};
}

// Use the walking arm as the source of swing and lag the bag slightly
// behind the wrist. Keep the load outside the thigh throughout the step.
const parcelHold=wrist([-1,0,0],[0,-1,0]);
function walkingGrip(rig,chain){
  const size=rig.scale;
  const hand=chain.frame(rig.index.get('hand_l')).p;
  const run=Math.min(.319,Math.max(-.192,hand.z/size));
  const grip=new Vector3(.323+.026*run,.825+.358*run*run,.032+run*.668).multiplyScalar(size);
  return {grip,rotation:new Quaternion(...mul(qaxis(Z,.049),qaxis(X,run*.673)))};
}

const overhand=wrist([0,-1,0],[0,0,1]);
function bagHand(rig,pose,chain,grip,amount=1,orientation=parcelHold){
  return reachHand(rig,pose,chain,'l','wrap',orientation,grip,
    {...cupGrip(rig,.012),amount,pole:new Vector3(1,-.47,-.62)});
}

export function fitParcel(rig,pose){
  const chain=limbFit(rig,pose),{grip,rotation}=walkingGrip(rig,chain);
  const {actual}=bagHand(rig,pose,chain,grip);
  return {position:actual,rotation};
}

const sleeve={w:.157,h:.157,t:.0045};
const china={...coffeeVessel('mug'),height:.099,grip:.535};

// Stock uses the same geometry as the shelf. A sleeve is over 30 cm
// across and only 9 mm thick, so the thumb has to close right down.
export function fitPurchase(rig,pose,key,time,seated=false,positions=null){
  if(key.startsWith('sample-core-'))
    return fitStreetPhone(rig,pose,{time,seed:.42,lift:1,typing:0,seated});
  if(key.startsWith('lp-') || key.startsWith('folio-'))
    return fitBook(rig,pose,1,positions,null,null,key.startsWith('lp-')?sleeve:undefined);
  if(key.startsWith('nyc-mug-'))return fitDrink(rig,pose,china,{time,seated});
  return fitParcel(rig,pose);
}

// Both sides of the sale sample one world-space path. Raise the package
// above the wood before moving it towards the customer. Leave it still
// on the desk between grips, without changing scale or switching cameras.
export function parcelPath(station,t){
  const {x,z,nx,nz,top}=station;
  const set=phase(.284,.48,t),take=phase(.699,.893,t);
  const along=-.46+.455*set+.552*take;
  const reach=phase(.131,.296,t);
  const rise=-.431*(1-reach)+.078*reach*(1-phase(.398,.502,t))+.085*phase(.669,.749,t);
  return new Vector3(x+nx*along,top+.365+rise,z+nz*along);
}

export function fitExchange(rig,pose,task,matrix,heading,worker){
  const station=task.parcel,t=1-Math.max(0,task.time)/station.duration;
  const chain=limbFit(rig,pose),inverse=matrix.clone().invert();
  const home=worker?null:walkingGrip(rig,chain);
  const start=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),station.angle+Math.PI/2-heading);
  const place=parcelPath(station,t).applyMatrix4(inverse);
  const grip=worker?phase(.001,.136,t)*(1-phase(.504,.659,t)):phase(.458,.657,t);
  const lower=worker?0:phase(.812,1,t);
  const weight=grip*(1-lower);
  const anchor=worker?Math.min(t,.502):Math.max(.576,t);
  const aim=parcelPath(station,anchor).applyMatrix4(inverse);
  const look=worker?phase(0,.12,t)*(1-phase(.524,.782,t)):phase(.267,.491,t)*(1-phase(.761,.953,t));
  counterLean(rig,pose,chain,aim,1,weight,look);
  if(lower){
    place.lerp(home.grip,lower);
    start.slerp(home.rotation,lower);
  }
  const fingers=bagHand(rig,pose,chain,place,grip,qslerp(overhand,parcelHold,lower));
  // Exactly one actor submits this instance. Hand off ownership while
  // the base is resting flat and both actors agree on its transform.
  const visible=worker?t<.564:t>=.564;
  const position=lower && fingers?.actual?fingers.actual:place;
  return {position,rotation:start,visible,fingers};
}
