import { Vector3 } from './vendor/three.module.min.js';
import { limbFit } from './limb-fit.js';
import { qrot,qmul,qinv,qaxis,qslerp } from './body.js';
import { GRAVITY } from './character-physics.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>clamp(t)**2*(3-2*clamp(t));
const mix=(x,y,t)=>x+(y-x)*t;
const entries=new WeakMap();

function copy(pose){
  return {pelvis:pose.pelvis.slice(),q:pose.q.map(turn=>turn.slice())};
}
export function beforeDrop(r,pose){
  if(r?.drop && !entries.has(r) && pose.q.length)entries.set(r,copy(pose));
}

function blend(pose,from,w){
  if(!from || from.q.length!==pose.q.length || w>=1)return;
  for(let k=0;k<3;k++)pose.pelvis[k]=mix(from.pelvis[k],pose.pelvis[k],w);
  for(let i=0;i<pose.q.length;i++)pose.q[i]=qslerp(from.q[i],pose.q[i],w);
}

// Predict time to contact, so a high fall has time to windmill and a
// short one goes straight to reaching down with a leading shoe.
export function fitDrop(rig,pose,r,state){
  const {lead,elapsed:t}=r.drop,{scale:s,index,bones,world,bind=world}=rig;
  const remaining=(r.vy+Math.sqrt(r.vy*r.vy+2*GRAVITY*r.clearance))/GRAVITY;
  const brace=1-ease((remaining-.022)/.352);
  const travel=Math.hypot(r.vx,r.vz),drive=ease((travel-.41)/5);
  const wind=(1-brace)*ease(t/.186);
  const sway=Math.sin(7.66*t+lead*.7),glance=lead*(.113+.233*wind*sway);
  const fit=limbFit(rig,pose),hip=index.get('pelvis'),root=bones[hip].parent;
  const set=(name,delta)=>{
    const i=index.get(name),parent=fit.frame(bones[i].parent).q;
    pose.q[i]=qmul(qinv(parent),qmul(delta,world[i].q));
  };
  const turn=(yaw,pitch,roll)=>qmul(qaxis(Y,yaw),qmul(qaxis(X,pitch),qaxis(Z,roll)));
  const chest=.132+.23*wind+.178*brace+.127*drive;
  const bank=-r.side*.31+lead*.223*wind*sway;
  pose.pelvis=qrot(qinv(fit.frame(root).q),[.047*bank*s,(.864-.096*brace)*s,-.037*s]);
  set('pelvis',turn(-glance*.63,.09+.11*drive,bank*.37));
  for(const [name,f] of [['spine_01',.27],['spine_02',.61],['spine_03',1]]){
    set(name,turn(glance*f,mix(.14,chest,f),bank*f));
  }
  set('neck_01',turn(glance*.52,chest*.92+.21,bank*.7));
  set('Head',turn(glance*.28,.455+.23*wind,bank*.46));
  for(const sign of [1,-1]){
    const id=stem=>index.get(stem+(sign>0?'_l':'_r'));
    const first=sign===lead,swing=Math.sin(9.21*t+sign*1.57),fall=(1-brace);
    const foot=id('foot'),toe=(first?.26:.64)*fall+.238*wind*swing+(first?.015:.233)*brace;
    const up=(first?.285:.181)+.118*wind*swing;
    const shoe=new Vector3(sign*(.138+.066*fall),mix(up,first?.012:.053,brace),
      (first?.29:-.238)+wind*swing*.155-.089*drive).multiplyScalar(s);
    shoe.y+=bind[foot].p[1]+(rig.soleHeight||0)+Math.max(0,.146*s*Math.sin(toe));
    fit.solve(id('thigh'),id('calf'),foot,shoe,qmul(qaxis(X,toe),bind[foot].q),new Vector3(sign*.24,.18,1));
    // Let one forearm trail the other and fold the elbows as the palms
    // come forward. The arm chain keeps its measured lengths.
    const hand=id('hand'),wrist=new Vector3(sign*mix(.664,.393,brace),
      mix(1.39+.398*swing,.61+(first?0:.16),brace),mix(.263+.296*sway*sign,.631,brace)).multiplyScalar(s);
    const elbow=id('lowerarm'),palm=qmul(turn(-sign*1.27,1.42*brace,sign*.44*swing*wind),bind[hand].q);
    fit.solve(id('upperarm'),elbow,hand,wrist,palm,new Vector3(sign*.85,-.47,-.39));
    fit.pronate(elbow,hand,.48);
  }
  blend(pose,entries.get(r),ease(t/.189));
  state.dropping=copy(pose);
}

export function catchDrop(pose,r,state){
  if(!state.dropping)return;
  const elapsed=r.age-r.drop.impact;
  blend(pose,state.dropping,ease(elapsed/(r.roll ? .121 : .152)));
  if(elapsed>.155)state.dropping=null;
}
