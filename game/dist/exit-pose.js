import { Vector3 } from './vendor/three.module.min.js';
import { qaxis,qinv,qmul,qrot,qslerp } from './body.js';
import { fitCabinPose } from './cabin-fit.js';
import { limbFit } from './limb-fit.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const mix=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,x)=>{
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
const exits=new WeakMap();
const generic={sx:1,sy:1,sz:1,y:.56,z:-.241,front:1.39,rear:1.33};

function throughDoor(rig,pose,m,cabin){
  const {bones,index,world,scale:s,bind=world}=rig;
  const t=Math.min(1,m.t/m.T),side=m.side;
  const turn=ease(.08,.62,t),clear=ease(.51,1,t),pivot=turn*(1-.85*clear);
  const duck=ease(.06,.51,t)*(1-.67*clear);
  const drop=fitCabinPose(rig,pose,cabin,{passenger:m.passenger,rear:m.seatAlong<0});
  const fit=limbFit(rig,pose),hip=index.get('pelvis'),parent=bones[hip].parent;
  // Save the actual rim grip and footwell before changing the torso.
  const saved=name=>fit.frame(index.get(name));
  const arms=[saved('hand_l'),saved('hand_r')],shoes=[saved('foot_l'),saved('foot_r')];
  const level=cabin.y+drop;
  const y=mix(level,.715*s,clear)-.079*duck;
  const z=mix(cabin.z+m.seatAlong*(cabin.sz-1),-.086,turn);
  const place=new Vector3(0,y,z);
  pose.pelvis=qrot(qinv(fit.frame(parent).q),place.toArray());
  // Lead with the head under the door frame, rotate the hips after the
  // outside knee and start unwinding as the first shoe reaches the road.
  function lean(name,twist,bow,bank){
    const i=index.get(name),parent=fit.frame(bones[i].parent).q;
    const rotation=qmul(qaxis(Y,side*twist),qmul(qaxis(Z,-side*bank),qaxis(X,bow)));
    pose.q[i]=qslerp(pose.q[i],qmul(qinv(parent),qmul(rotation,world[i].q)),turn);
  }
  lean('pelvis',.85*pivot,.27+.12*clear,.17*duck);
  lean('spine_01',.93*pivot,.46+.04*clear,.225*duck);
  lean('spine_02',.90*pivot,.574,.246*duck);
  lean('spine_03',.81*pivot,.654,.254*duck);
  lean('neck_01',1.12*pivot,.518,.152*duck);
  lean('Head',1.23*pivot,.235,.063*duck);
  for(const [i,sign] of [1,-1].entries()){
    const outside=sign===side,tag=sign===1?'_l':'_r';
    const id=name=>index.get(name+tag);
    const swing=ease(outside?.06:.31,outside?.42:.716,t),sweep=ease(outside?.383:.669,1,t);
    const x=side*(outside?.433:-.083);
    const step=new Vector3(mix(x,sign*.168,sweep),mix(outside?.399:.451,outside?.079:.297,sweep),
      mix(.067,outside?.252:-.422,sweep)).multiplyScalar(s);
    const start=shoes[i];
    step.lerp(start.p,1-swing);
    const shoeQ=qmul(qaxis(Y,side*(1.14-.947*sweep)),qmul(qaxis(X,sweep*(outside?-.085:1.04)),bind[id('foot')].q));
    const foot=id('foot'),thigh=id('thigh'),shin=id('calf');
    const pole=fit.frame(shin).p.sub(fit.frame(thigh).p).normalize();
    pole.lerp(new Vector3(side*.89*pivot+.22*sign,.74*(1-sweep),.72+.28*clear),swing);
    fit.solve(thigh,shin,foot,step,qslerp(start.q,shoeQ,swing),pole);

    const release=ease(outside?.012:.194,outside?.25:.587,t);
    const hand=id('hand'),upper=id('upperarm'),elbow=id('lowerarm'),grip=arms[i];
    const target=new Vector3(sign*(outside?.576:.448),outside?.92:1.01,
      outside?.185:.35).multiplyScalar(s);
    target.x+=side*(outside?-.29:-.059)*clear;
    target.y+=s*(outside?-.403*clear:.09*pivot-.183*clear);
    target.z+=s*(outside?.29:.267)*clear;
    target.lerp(grip.p,1-release);
    const direction=fit.frame(elbow).p.sub(fit.frame(upper).p).normalize();
    direction.lerp(new Vector3(sign*.785,-.486,-.725),release);
    const q=qmul(qaxis(Y,side*pivot*.35),qmul(qaxis(X,.72*clear),grip.q));
    fit.solve(upper,elbow,hand,target,q,direction);
    fit.pronate(elbow,hand,.55*release);
  }
}

// Keep a fitted pose across the frame where ownership switches back to
// the stride, stumble or tumble. Never feed these rotations into the rig.
export function fitCarExit(rig,pose,player,cabin,dt){
  const m=player.move;
  if(m?.kind==='bail'){
    throughDoor(rig,pose,m,cabin||generic);
    exits.set(player,{rig,t:0,weight:0,pelvis:pose.pelvis.slice(),q:pose.q.map(turn=>turn.slice())});
    return;
  }
  const last=exits.get(player);
  if(!last)return;
  last.t+=dt;
  const blend=ease(0,player.reaction?.roll ? .16 : .235,last.t);
  if(blend===1 || last.rig!==rig || player.mode!=='walk' || m){
    exits.delete(player);
    return;
  }
  for(let i=0;i<3;i++)pose.pelvis[i]=mix(last.pelvis[i],pose.pelvis[i],blend);
  // Blend from the displayed rotation, including the last few degrees
  // of hand placement. A moving target can turn past 180 degrees from
  // the grip and change the shortest arc part way through the release.
  const step=(blend-last.weight)/(1-last.weight);
  for(let i=0;i<rig.bones.length;i++){
    pose.q[i]=qslerp(last.q[i],pose.q[i],step);
    last.q[i]=pose.q[i].slice();
  }
  last.weight=blend;
}
