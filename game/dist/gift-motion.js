import {fitStreetPhone} from './street-phone.js';
import {Vector3,Quaternion} from './vendor/three.module.min.js';
import {qaxis,qmul,qrot,qslerp} from './body.js';
import {fitBook} from './book-motion.js';
import {board} from './book-model.js';
import {fitGift} from './keepsake-models.js';
import {keptEdition} from './city-gifts.js';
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
  return holdExhibit(rig,pose,chain,scale,mount,goal,q,reach,phase(.225,.357,p));
}

function holdExhibit(rig,pose,chain,scale,mount,goal,q,reach,support){
  const {fit:{w,h,d},item,flat}=mount;
  const size=rig.scale,paper=flat||item.form==='pencils',long=!paper && w>.151;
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
  const amount=other?support:0;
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
function walkingGrip(rig,chain,sign=1){
  const size=rig.scale;
  const hand=chain.frame(rig.index.get(sign>0?'hand_l':'hand_r')).p;
  const run=Math.min(.319,Math.max(-.192,hand.z/size));
  const grip=new Vector3(sign*(.323+.026*run),.825+.358*run*run,.032+run*.668).multiplyScalar(size);
  return {grip,rotation:new Quaternion(...mul(qaxis(Z,sign*.049),qaxis(X,run*.673)))};
}

const overhand=wrist([0,-1,0],[0,0,1]);
const rightHold=wrist([1,0,0],[0,-1,0]),rightOver=wrist([0,1,0],[0,0,1]);
function bagHand(rig,pose,chain,grip,amount,sign,lower){
  const side=sign>0?'l':'r';
  const q=qslerp(sign>0?overhand:rightOver,sign>0?parcelHold:rightHold,lower);
  return reachHand(rig,pose,chain,side,'wrap',q,grip,
    {...cupGrip(rig,.012,side),amount,pole:new Vector3(sign,-.47,-.62)});
}

export function fitParcel(rig,pose,side=1){
  const chain=limbFit(rig,pose),{grip,rotation}=walkingGrip(rig,chain,side);
  const {actual}=bagHand(rig,pose,chain,grip,1,side,1);
  return {position:actual,rotation};
}

const sleeve={w:.157,h:.157,t:.0045};
const china={...coffeeVessel('mug'),height:.099,grip:.535};

// Stock uses the same geometry as the shelf. A sleeve is over 30 cm
// across and only 9 mm thick, so the thumb has to close right down.
export function fitPurchase(rig,pose,key,time,seated=false,positions=null,inspection=null,bagSide=1){
  if(key.startsWith('sample-core-') || key.startsWith('sample-phone-'))
    return fitStreetPhone(rig,pose,{time,seed:.42,lift:1,typing:0,seated});
  if(key.startsWith('sample-ring-')){
    const chain=limbFit(rig,pose);
    const grip=new Vector3(.168,seated?.921:1.30,.37).multiplyScalar(rig.scale);
    const q=mul(qaxis(Y,.13*Math.sin(time*1.85)),qaxis(X,.21));
    const fingers=reachHand(rig,pose,chain,'l','pinch',qmul(q,printWrist),grip);
    return {position:fingers.actual,rotation:new Quaternion(...q)};
  }
  const album=key.startsWith('lp-'),book=key.startsWith('folio-');
  if(!inspection && (album||book))
    return fitBook(rig,pose,1,positions,null,null,key.startsWith('lp-')?sleeve:undefined);
  if(key.startsWith('nyc-mug-'))return fitDrink(rig,pose,china,{time,seated});
  const item=keptEdition(key);
  if(!item && !album && !book)return fitParcel(rig,pose,bagSide);
  const volume=album?sleeve:board;
  const fit=item?fitGift(item):{w:2*volume.w,h:2*volume.h,d:2*volume.t};
  const flat=!item||['card','journal','folio','frame'].includes(item.form);
  const chain=limbFit(rig,pose);
  const look=inspection?(inspection.weight??smooth((time-inspection.start)/.42)):0;
  const support=fit.w>.151||item?.form==='stoop';
  // A tall frame needs to come closer than a postcard, especially
  // when its far edge swings away as the customer turns it.
  const large=Math.min(1,fit.w/.446);
  const yaw=inspection?.yaw||0;
  const depth=flat?.48+.04*large-large*Math.max(-.286*yaw,.21*yaw):.401;
  const sway=Math.sin(time*1.68),rise=seated?-.287:0;
  // Step back from the facing with the weight on the rear foot. Keep
  // both the top edge and the viewer's eyes on this side of the shelf.
  const top=flat?fit.h*.312+fit.w*Math.abs(Math.sin(yaw))*.5:fit.d*.54;
  const gap=inspection?.clearance??1,reach=rig.scale*depth;
  const back=seated?0:Math.min(.218,Math.max(0,reach+top+.05-gap))*look;
  if(back>0){
    lowerStance(rig,pose,chain,0,.033*look,-back/rig.scale,-.027*look,0,
      sign=>({lift:sign===1?Math.sin(Math.PI*look)*.036:0,stride:-back*(sign===1?1.336:.315),pivot:0}));
  }
  const z=Math.max(.158,Math.min(reach-back,gap-top-.022));
  const grip=new Vector3((support?.015:.159)*(1-look*.61),1.052+rise+look*.197+.006*sway,
    .295+look*(z/rig.scale-.295)+fit.d*.103).multiplyScalar(rig.scale);
  const q=mul(qaxis(Y,.093*sway+look*yaw),qaxis(X,flat?.097+look*.552:.042+look*.074),
    qaxis(Z,.035*sway));
  if(look)turn(rig,pose,chain,'Head',X,.296*look);
  const held=holdExhibit(rig,pose,chain,1,{item:item||{},fit,flat},grip,q,1,1);
  // Prints and miniatures use the bottom of the stand as their origin.
  // The closed jacket and record sleeve use their geometric centres.
  if(!item)held.position.copy(grip);
  held.focus=grip;
  return held;
}

// Both sides of the sale sample one world-space path. Raise the package
// above the wood before moving it towards the customer. Rest the base
// on the counter as control passes from one hand to the other.
export function parcelPath(station,t){
  const {x,z,nx,nz,top,height=.365}=station;
  const set=phase(.284,.48,t),take=phase(.699,.893,t);
  // For player sales, slide the handles across the counter during
  // the brief pause between grips, closer to the customer's shoulder.
  const slide=station.height ? .263*phase(.494,.656,t):0;
  const along=-.46+.455*set+.552*take+slide*(1-take);
  const reach=phase(.131,.296,t);
  const rise=-.431*(1-reach)+.078*reach*(1-phase(.398,.502,t))+.085*phase(.669,.749,t);
  return new Vector3(x+nx*along,top+height+rise,z+nz*along);
}

export function fitExchange(rig,pose,task,matrix,heading,worker){
  const station=task.parcel,t=1-Math.max(0,task.time)/station.duration;
  const chain=limbFit(rig,pose),inverse=matrix.clone().invert();
  const sign=(worker?station.workerSide:station.side)??1;
  const home=worker?null:walkingGrip(rig,chain,sign);
  const start=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),station.angle+Math.PI/2-heading);
  const place=parcelPath(station,t).applyMatrix4(inverse);
  const grip=worker?phase(.001,.136,t)*(1-phase(.504,.659,t)):phase(.458,.657,t);
  const lower=worker?0:phase(.812,1,t);
  const weight=grip*(1-lower);
  const anchor=worker?Math.min(t,.502):Math.max(.576,t);
  const aim=parcelPath(station,anchor).applyMatrix4(inverse);
  const look=worker?phase(0,.12,t)*(1-phase(.524,.782,t)):phase(.267,.491,t)*(1-phase(.761,.953,t));
  counterLean(rig,pose,chain,aim,sign,weight,look);
  if(lower){
    place.lerp(home.grip,lower);
    start.slerp(home.rotation,lower);
  }
  // Taller paper bags have long cord loops. The person can catch the
  // near cord part way down without reaching over the top of the bag.
  // Slide back up to the handle as the bag drops to walking height.
  const cord=new Vector3();
  if(station.height && lower<1){
    const edge=station.height>.52?1.881:station.height>.4?1.291:1;
    const drop=Math.min(.139,Math.max(.018,station.height-.413),station.height*.247);
    const u=drop/(station.height*.35);
    const width=(.036+.03*u)*edge;
    const tangent=new Vector3(0,0,1).applyQuaternion(start);
    const dir=tangent.x*sign>0?-1:1;
    cord.set((tangent.x>0?1:-1)*(.008+u*.04),-drop,dir*width)
      .applyQuaternion(start).multiplyScalar(1-phase(0,.61,lower));
  }
  const fingers=bagHand(rig,pose,chain,place.clone().add(cord),grip,sign,lower);
  // Exactly one actor submits this instance. Hand off ownership while
  // the base is resting flat and both actors agree on its transform.
  const visible=worker?t<.564:t>=.564;
  const position=lower && fingers?.actual?fingers.actual.clone().sub(cord):place;
  return {position,rotation:start,visible,fingers};
}
