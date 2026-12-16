// A demo is tied to its visit task. Its time is shared by the hands,
// the object and the customer's gaze even if the crowd skips a frame.
import {Vector3,Quaternion,Matrix4} from './vendor/three.module.min.js';
import {qaxis,qmul,qrot,qslerp} from './body.js';
import {wrist,reachHand} from './hand-contact.js';
import {gripOffsetFor} from './body-motion.js';
import {carryBox} from './box-motion.js';
import {handsetGrip} from './hand-poses.js';
import {limbFit} from './limb-fit.js';
import {turn} from './standing-reach.js';
import {streetStance} from './street-stance.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],mul=(...q)=>q.reduce(qmul);
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
// One exchange frame in city coordinates. Each participant solves their
// own scaled rig against it. Deriving it from the same two feet (rather
// than two shoulder heights) prevents a jump at a change of ownership.
function exchange(task,actor,matrix){
  const {offer,partner,model,seconds,returning}=task.demo;
  const clerk=offer?task.actor:partner,guest=offer?partner:task.actor;
  const time=seconds-task.time;
  const box=model==='shoebox';
  const gap=offer?(returning?time:task.time):box?time:Math.min(time,task.time);
  const watching=actor!==task.actor,staff=actor===clerk;
  const weight=watching?1:1-ease((gap-.096)/1.045);
  const engage=watching?1-ease((gap-.087)/.627):1;
  const angle=Math.atan2(guest.x-clerk.x,guest.z-clerk.z);
  const guitar=model==='guitar';
  const low=Math.min(clerk.look?.height||1.76,guest.look?.height||1.76);
  const high=Math.max(clerk.look?.height||1.76,guest.look?.height||1.76);
  const raise=(clerk.look?.height||1.76)-low;
  const y=(clerk.y+guest.y)*.5+(box?.335*(low+high):.54*low+.173*high+(guitar?0:.064+.179*raise));
  // The clerk keeps the phone by its lower edge. Bias the exchange
  // toward that arm so its wrist can pass behind the lit face.
  const reach=guitar||box?.5:.396;
  const centre=new Vector3(clerk.x+(guest.x-clerk.x)*reach,y,clerk.z+(guest.z-clerk.z)*reach);
  const axis=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(matrix)).invert();
  const common=qmul(axis.toArray(),qaxis(Y,angle+(guitar||box?1:-1)*Math.PI/2));
  centre.applyMatrix4(matrix.clone().invert());
  return {staff,watching,weight,engage,centre,common};
}

// The carrier turns a carton lengthwise and offers the near end. The
// two palms support opposite corners so fingers never share one grip.
function passBox(rig,pose,scale,link,actor){
  const {weight,engage,centre,common,staff}=link;
  streetStance(rig,pose,actor.time||0,0,!link.watching);
  const chain=limbFit(rig,pose),give=engage*weight;
  turn(rig,pose,chain,'spine_03',X,.147*give);
  turn(rig,pose,chain,'neck_01',X,.103*give);
  turn(rig,pose,chain,'Head',X,.244*give);
  const offset=gripOffsetFor(rig,'tray'),palm=chain.frame(rig.index.get('hand_l'));
  const position=palm.p.add(new Vector3(...qrot(palm.q,offset))).lerp(centre,weight);
  position.y+=.032*Math.sin(weight*Math.PI)/scale;
  const rotation=new Quaternion().slerp(new Quaternion().fromArray(common),weight);
  const goal=new Vector3(staff?.068:-.068,0,staff?.068:-.068)
    .applyQuaternion(rotation).multiplyScalar(weight/scale).add(position);
  const amount=link.watching?engage:ease(weight/.36);
  const contact=reachHand(rig,pose,chain,'l','platter',[.5,.5,.5,.5],goal,
    {offset,amount,pole:new Vector3(.64,-.9,-.43)});
  if(!link.watching && amount<1){
    const hand=chain.frame(rig.index.get('hand_l'));
    position.add(hand.p.add(new Vector3(...qrot(hand.q,offset))).sub(goal));
  }
  if(!link.watching && weight<.64){
    return carryBox(rig,pose,scale,{position,rotation},ease(weight/.64));
  }
  return {position,rotation,grip:contact?[contact]:[]};
}

export function fitTrial(rig,pose,task,scale=1,actor=task.actor,matrix=null){
  const {model,offer,seconds}=task.demo;
  const time=seconds-task.time,size=rig.scale;
  const link=task.demo.partner && matrix?exchange(task,actor,matrix):null;
  if(link && model==='shoebox')return passBox(rig,pose,scale,link,actor);
  const weight=link?.weight||0,watching=link?.watching;
  const into=ease(time/.545),out=ease(task.time/.48),active=into*out*(1-weight);
  const breath=Math.sin(time*3.01),sway=Math.cos(time*1.952);
  streetStance(rig,pose,time,0,!watching);
  const chain=limbFit(rig,pose),guitar=model==='guitar',lp=model==='album';
  const yaw=guitar?.15:lp?.069*Math.cos(3.3*time):.075;
  const give=weight*(link?.engage??0);
  turn(rig,pose,chain,'spine_03',X,.058*active+.138*give);
  turn(rig,pose,chain,'neck_01',X,(offer?.058:.156)*active+.074*give);
  turn(rig,pose,chain,'Head',X,(offer?.158:guitar?.426:.291)*active+.023*breath+
    give*.226+(watching?(1-give)*(.197+.076*Math.sin(time*2.85)):0));
  turn(rig,pose,chain,'Head',Y,(yaw+.031*sway)*active);
  if(guitar){
    turn(rig,pose,chain,'spine_01',Y,.135*(1-weight));
    turn(rig,pose,chain,'spine_03',Y,.406*(1-weight));
    turn(rig,pose,chain,'Head',Y,-.394*(1-weight));
  }
  if(watching && link.engage===0)return {grip:[]};
  const shoulder=s=>chain.frame(rig.index.get('upperarm_'+s)).p;
  const origin=shoulder('l').lerp(shoulder('r'),.5);
  const grip=[],frame={};
  function item(centre,rotation){
    frame.position=origin.clone().addScaledVector(new Vector3(...centre),size);
    if(!weight){frame.rotation=rotation;return rotation;}
    // Straighten the long neck before turning it through the space
    // between the two players. Orbit about the grip, not the far end.
    const pivot=[0,guitar?.664:.028,0];
    const at=frame.position.addScaledVector(new Vector3(...qrot(rotation,pivot)),1/scale);
    if(guitar){
      const upright=qslerp(rotation,[0,0,0,1],ease(weight/.692));
      frame.rotation=qslerp(upright,link.common,ease((weight-.326)/.674));
    }else frame.rotation=qslerp(rotation,link.common,weight);
    at.lerp(link.centre,weight);
    at.z+=Math.sin(Math.PI*weight)*(guitar?.033:.014)/scale;
    at.y+=Math.sin(Math.PI*weight)*.046/scale;
    frame.position=at.addScaledVector(new Vector3(...qrot(frame.rotation,pivot)),-1/scale);
    return frame.rotation;
  }
  const target=xyz=>frame.position.clone().addScaledVector(new Vector3(...qrot(frame.rotation,xyz)),1/scale);
  // Place a measured point on a posed hand, not the wrist joint itself.
  function arm(side,style,q,point,offset,spread=.74,rotations){
    const left=side==='l',sign=left?1:-1;
    const amount=left?(link?.engage??1):1-ease(weight/.799);
    const pole=guitar&&!left?new Vector3(-1.069,.684,.69):new Vector3(sign*spread,-.989,-.466);
    const placed=reachHand(rig,pose,chain,side,style,q,target(point),{offset,pole,amount,rotations});
    if(placed)grip.push(placed);
  }
  if(guitar){
    const song=time*(offer?1.33:1.79)*Math.PI*2,beat=Math.sin(song)*active;
    const chord=ease((time-.897)/.342)-ease((time-2.419)/.299);
    const tilt=-1.254+.031*breath+.052*chord;
    const angle=mul(qaxis(Y,-.035-.073*active),qaxis(Z,tilt),qaxis(X,-.067));
    const q=item([-.365,-.343+.018*active+.011*breath,.212+.005*(1-active)],angle);
    const play=(.673+.061*chord)*(1-weight)+(link?.staff?.589:.729)*weight;
    const finger=rig.bones[rig.index.get('middle_01_l')].t[1];
    const frets=mul(angle,wrist([-.923,-.207,.261],[.219,.014,.917]));
    const handle=qslerp(frets,wrist([-.938,0,-.326],[-.404,.023,.991]),weight);
    arm('l','wrap',handle,[0,play,.018*(1-weight)],[.034*size,.76*finger,0],.582);
    const sweep=-.051*beat,pluck=.003+.014*Math.cos(song);
    arm('r','pinch',mul(q,wrist([.051,.477,.869],[.996,-.012,.019])),
      [sweep,.273+.016*Math.sin(song-.5),.081+pluck],null,1.106);
  }else if(lp){
    const tilt=.49+.264*active+.049*sway;
    const q=mul(qaxis(Y,.244*Math.sin(time*2.15)),qaxis(X,tilt),qaxis(Z,.071*breath));
    item([.009,-.183+.144*active+.012*breath,.306+.026*active],q);
    for(const s of [-1,1]){
      const hold=wrist([-.68,.14,-s],[-s,.81,.922]);
      arm(s>0?'l':'r','pinch',mul(q,hold),[s*.152,-.061-.032*s*active,0]);
    }
  }else{
    const swipe=(time/.883)%1,travel=ease((swipe-.23)/.418)-ease((swipe-.66)/.303);
    const touching=(ease((swipe-.089)/.135)-ease((swipe-.65)/.165))*active;
    const angle=mul(qaxis(Y,.097*sway),qaxis(X,.292+.204*active+.036*breath),qaxis(Z,-.077));
    const q=item([.043,-.242+.143*active+.008*breath,.344+.024*(1-active)],angle);
    const grip=handsetGrip(rig,scale,ease(weight/.79));
    arm('l','phone',mul(q,wrist([0,0,-1],[-1,0,0])),[0,.028+(link?.staff?-.043:.051)*weight,0],grip.offset,.74,grip.rotations);
    const p=[-.007+.014*travel,.007+travel*.063,-.062+.047*touching];
    const tap=wrist([-.051,.871,-.42],[.643,.339,.869]);
    arm('r','point',mul(q,tap),p,null,.63);
    frame.touch=[.5-p[0]/.0674,.5+(p[1]-.028)/.144,touching,travel*active];
    frame.position=target([0,.028,0]);
    frame.rotation=mul(q,qaxis(Y,Math.PI));
  }
  return {position:frame.position,rotation:new Quaternion().fromArray(frame.rotation),grip,touch:frame.touch};
}
