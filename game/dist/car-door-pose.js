import {Vector3,Quaternion} from './vendor/three.module.min.js';
import {qrot,qaxis,qinv,qmul,qslerp} from './body.js';
import {limbFit} from './limb-fit.js';
import {fitPose} from './body-motion.js';
import {fitCabinPose} from './cabin-fit.js';
import {steeringGrip} from './hand-poses.js';
import {DOOR_SWING,doorGrip} from './door-hardware.js';
import {doorMotion,phase} from './car-door.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],up=new Vector3(0,1,0);
const mix=(a,b,u)=>a+(b-a)*u;
const sample={q:[],pelvis:[0,0,0]};
const seatRotation=new Quaternion(),seatRoot=new Vector3();

// The final few centimetres include the parked car's suspension and
// terrain slope. Start and finish in exactly the same frame as seatPlayer.
export function doorwayRoot(mesh,move,detail){
  const m=move.access.motion;
  if(!m || !m.slide || !detail)return;
  detail.chassis.localToWorld(seatRoot.set(m.x,0,m.z));
  mesh.position.lerp(seatRoot,m.slide);
  detail.chassis.getWorldQuaternion(seatRotation);
  seatRotation.multiply(new Quaternion().setFromAxisAngle(up,m.yaw));
  mesh.quaternion.slerp(seatRotation,m.slide);
}

// One supported step through the sill. The inside foot goes in first,
// followed by the hips and then the shoe planted on the street. Reverse
// the step to get out, turning the shoulders towards the open street.
export function fitDoorPose(motion,rig,pose,move,time,turn=0,stepHeight=0){
  const f=move.access,m=f.motion||doorMotion(move);
  const {side,exit,cabin}=f;
  const {u,x,z,yaw,turn:pivot,slide,swap}=m;
  const at=phase(.03,.195,u);
  if(!at)return;
  const {index,bones,bind=rig.world}=rig;
  const size=rig.height/1.76;
  const seated=fitPose(motion,rig,motion.sample(f.passenger?'sit':'drive',time),sample);
  const drop=fitCabinPose(rig,seated,cabin,{turn,passenger:f.passenger,rear:f.seatAlong<0});
  // Stay on the curb until the planted shoe leaves it, while the
  // hands and the inside foot follow the lower cabin across the step.
  const floor=stepHeight*(1-slide);
  const cushion=cabin.y+drop+floor;
  const cross=Math.sin(swap*Math.PI);
  const frames=limbFit(rig,seated),hip=index.get('pelvis');
  const origin=frames.frame(hip).p;
  const position=(a,b,c)=>new Vector3(a-x,b,c-z).applyAxisAngle(up,-yaw);
  const look=qaxis(Y,-yaw);
  const anchor=(name)=>{
    const {p,q}=frames.frame(index.get(name));
    p.sub(origin);
    return {p:position(mix(side*Math.abs(f.seatX),f.seatX,swap)+p.x,cushion+p.y,f.seatZ+p.z),q:qmul(look,q)};
  };
  const blend=phase(.32,.79,u);
  for(let i=0;i<bones.length;i++)pose.q[i]=qslerp(pose.q[i],seated.q[i],blend);
  const fit=limbFit(rig,pose);
  const lean=phase(.253,.521,u)*(1-phase(.63,.89,u));
  const door=at*(1-phase(.265,.477,u));
  const tuck=Math.min(1,lean+cross*.42);
  const shortRoof=Math.min(1,Math.max(0,(rig.height-cabin.front-.12)*2.26));
  const hipLevel=mix(fit.frame(hip).p.y,cushion,phase(.255,.639,u));
  const pelvis=fit.frame(hip).p;
  const reachDown=Math.max(0,.738*rig.height-f.pull.y-.417);
  pelvis.y=hipLevel-(.053+.65*reachDown+Math.max(0,.786-f.pull.y)*.43)*door-.047*lean+.042*cross;
  pelvis.x*=1-at;pelvis.z*=1-at;
  pose.pelvis=qrot(qinv(fit.frame(bones[hip].parent).q),pelvis.toArray());
  // Place the shoulder under the front corner of the roof. Keeping the
  // chest ahead of the hips gives the trailing knee a path into the well.
  const hinge=at*(1-phase(.636,.927,u))+cross*.72;
  const bow=(.374+.524*shortRoof+.135*(f.squeeze||0))*tuck;
  const reach=exit?.13:.423;
  const bank=side*(.36*tuck+(exit?.166:-.025)*door);
  function lead(name,yaw,bend,tilt){
    const i=index.get(name),parent=fit.frame(bones[i].parent);
    const spin=qmul(qaxis(Y,yaw),qmul(qaxis(Z,tilt),qaxis(X,bend)));
    const q=qmul(qinv(parent.q),qmul(spin,bind[i].q));
    pose.q[i]=qslerp(pose.q[i],q,hinge);
  }
  lead('pelvis',0,.075*door+.166*tuck,bank*.28);
  lead('spine_01',side*.058*door,.175*door+.43*bow,bank*.48);
  lead('spine_02',side*.111*door,reach*.75*door+.73*bow,bank*.74);
  lead('spine_03',side*.13*door,reach*door+bow,bank);
  lead('neck_01',side*.148*door,.327*door+.79*bow,bank);
  lead('Head',side*(.19*door+(exit?.36:-.22)*lean),.39*door+.482*bow,bank*.56);

  for(const suffix of ['l','r']){
    const sign=suffix==='l'?1:-1,outer=sign===side;
    const id=name=>index.get(name+'_'+suffix);
    const step=outer?phase(.607,.934,u):phase(.347,.679,u);
    const rise=Math.sin(Math.PI*step);
    const plantedX=f.w+(outer?.435:.298);
    const foot=id('foot'),thigh=id('thigh'),shin=id('calf');
    const forward=outer?-.274:mix(exit?-.101:-.478,.072,phase(.269,.442,u));
    const street=position(side*plantedX,.074*size-stepHeight*slide,f.latch+forward);
    const support=anchor('foot_'+suffix);
    // Lift over the rocker before drawing the ankle back down below the dash.
    const boot=street.lerp(support.p,step);
    const lift=outer?phase(.62,.746,u)*(1-phase(.812,.921,u)):phase(.31,.437,u)*(1-phase(.539,.67,u));
    boot.y=mix(boot.y,Math.max(boot.y+.034,floor+.19*f.h+.165*size),lift);
    boot.z+=rise*(outer?.179:.09);
    const toeAngle=(exit?1.21:-.4)*side*(1-pivot);
    const shoe=qmul(qaxis(Y,toeAngle-yaw),qmul(qaxis(X,.254*rise),bind[foot].q));
    const start=fit.frame(foot);
    const poleBack=(exit?(outer?-.1:-.58):(outer?.57:.24))*(1-phase(.282,.432,u));
    const knee=new Vector3(.245*sign+(.33*rise-poleBack)*side,step,.92-.63*step);
    const bend=fit.frame(shin).p.sub(fit.frame(thigh).p).normalize().lerp(knee,at);
    fit.solve(thigh,shin,foot,start.p.lerp(boot,at),qslerp(start.q,qslerp(shoe,support.q,step),at),bend);

    // The hand nearest the hinge pulls the grip. The other hand
    // catches the rim while the outside leg still bears weight.
    const hand=id('hand'),upper=id('upperarm'),elbow=id('lowerarm');
    const from=fit.frame(hand),rim=anchor('hand_'+suffix);
    const wheel=outer?phase(.681,.998,u):phase(.468,.817,u);
    let target=rim.p,q=rim.q,weight=wheel;
    let pulling=0;
    if((u<.45 && exit?!outer:outer) && !f.missing && !move.assisted){
      const out=move.kind==='carjack'?0:phase(.012,exit?.204:.189,u)*(1-phase(exit?.263:.226,.38,u));
      const inner=phase(.438,.552,u)*(1-phase(.655,.772,u));
      pulling=Math.max(out,inner);
      if(pulling){
        const grip=doorGrip(f,m.open,inner>0);
        const reach=inner>0?-DOOR_SWING*m.open:exit?.31:-.51*m.open;
        const wrist=qmul(look,qmul(qaxis(Y,side*reach),qaxis(Z,side*(inner>0?-2.046:exit?2.21:Math.PI-.636))));
        const {offset,rotations}=steeringGrip(rig,suffix);
        const point=position(grip.x,grip.y+floor,grip.z)
          .sub(new Vector3(...qrot(wrist,offset)));
        target=from.p.clone().lerp(target,wheel).lerp(point,pulling);
        q=qslerp(qslerp(from.q,q,wheel),wrist,pulling);
        weight=1;
        for(const [j,r] of rotations)pose.q[j]=qslerp(pose.q[j],r,pulling);
      }
    }
    if(!weight)continue;
    const pole=fit.frame(elbow).p.sub(fit.frame(upper).p).normalize();
    pole.lerp(new Vector3(.19*sign,-.95,-.94),wheel);
    pole.lerp(new Vector3(.83*sign,-.473,-.553),pulling);
    fit.solve(upper,elbow,hand,from.p.lerp(target,weight),qslerp(from.q,q,weight),pole);
    fit.pronate(elbow,hand,Math.max(pulling,wheel)*.54);
  }
  const match=phase(.93,1,u)*swap;
  if(match)for(let i=0;i<bones.length;i++)pose.q[i]=qslerp(pose.q[i],seated.q[i],match);
}
