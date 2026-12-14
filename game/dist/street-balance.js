// Close encounters on the street. Work in the actor's frame (+X left,
// +Z forward), so the same glancing contact reads correctly on both bodies.
import {Vector3} from './vendor/three.module.min.js';
import {qinv,qmul,qrot,qaxis,qslerp} from './body.js';
import {reachHand,wrist} from './hand-contact.js';
import {limbFit} from './limb-fit.js';
import {streetStance} from './street-stance.js';
import {BRACE_TIME} from './character-physics.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const ease=(a,b,x)=>{
  const t=clamp((x-a)/(b-a),0,1);
  return t*t*(3-2*t);
};
function turn(rig,pose,name,axis,angle){
  const i=rig.index.get(name),q=rig.world[rig.bones[i].parent].q;
  pose.q[i]=qmul(qmul(qinv(q),qaxis(axis,angle)),qmul(q,pose.q[i]));
}

// A quick prediction of shoulder room, independent of the route planner.
// Read accepted velocities so two friends walking abreast can keep talking
// without repeatedly flinching at each other. Positive is the actor's left.
export function passingCue(actor,nearby,dt){
  if(!(dt>0))return;
  if(actor.reaction || actor.sitting || actor.visit || actor.escape ||
      !(actor.state==='walk' || actor.state==='wait' || actor.state==='cross')){
    actor.nearPass=null;
    return;
  }
  actor.nearPass=shoulderSpace(actor,nearby,dt,actor.nearPass);
}

// The player and the pedestrian have different velocity fields. Read
// the same relative motion without modifying either actor's steering.
export function shoulderSpace(actor,nearby,dt,previous){
  if(!(dt>0))return previous;
  const heading=actor.heading??actor.angle;
  const sx=Math.sin(heading),sz=Math.cos(heading);
  let score=0,side=0;
  for(const other of nearby){
    if(other===actor || other.gone || other.sitting || other.reaction?.fall ||
        other.mode && other.mode!=='walk' || Math.abs(actor.y-(other.y??0))>.76)continue;
    const x=other.x-actor.x,z=other.z-actor.z,d2=x*x+z*z;
    if(d2>8 || d2<.015)continue;
    const ahead=x*sx+z*sz;
    if(ahead<-.23)continue;
    const vx=(other.gaitX??other.velocityX??0)-(actor.gaitX??actor.velocityX??0);
    const vz=(other.gaitZ??other.velocityZ??0)-(actor.gaitZ??actor.velocityZ??0);
    const closing=-x*vx-z*vz,v2=vx*vx+vz*vz;
    if(v2<.185 || closing<-.136)continue;
    const t=clamp(closing/v2,0,.365);
    const gap=Math.hypot(x+vx*t,z+vz*t);
    const pressure=ease(1.26,.66,gap)*ease(2.73,1.14,Math.sqrt(d2))*ease(.4,1.45,Math.sqrt(v2));
    if(pressure<=score)continue;
    const across=(x+vx*t)*sz-(z+vz*t)*sx;
    side=Math.abs(across)<.118 ? previous?.side || 1:Math.sign(across);
    score=pressure;
  }
  if(!score && !previous)return null;
  const pass=previous??{amount:0,side};
  // Finish one turn before turning the other way in a tight crowd.
  if(side && pass.side!==side){
    if(pass.amount<.093)pass.side=side;
    else score=0;
  }
  pass.amount+=(score-pass.amount)*(1-Math.exp(-dt*(score>pass.amount?12:6.8)));
  return !score && pass.amount<.018?null:pass;
}

const passingWrist={
  l:wrist([-.76,-.12,-.64],[-.564,-.61,.49]),
  r:wrist([-.76,.12,.64],[.564,-.61,.49]),
};
export function makeRoom(rig,pose,pass,carrying=false){
  const {amount,side}=pass,twist=amount*side,arm=side>0?'_l':'_r';
  turn(rig,pose,'spine_01',Z,.104*twist);
  turn(rig,pose,'spine_02',Y,.354*twist);
  turn(rig,pose,'spine_03',X,.061*amount);
  turn(rig,pose,'neck_01',Y,-.299*twist);
  turn(rig,pose,'neck_01',Z,-.081*twist);
  if(!carrying || side<0){
    turn(rig,pose,'clavicle'+arm,Z,.09*twist);
    // A shoulder turn alone sweeps the wrist outwards on the return
    // stroke. Fold the forearm across the coat with the elbow trailing.
    const fit=limbFit(rig,pose),hand=arm.slice(1);
    const goal=fit.frame(rig.index.get('pelvis')).p;
    const clearance=Math.min(.2,rig.spread||0);
    goal.addScaledVector(new Vector3(side*(.158+.27*clearance),.065,.233+.28*clearance),rig.stride);
    reachHand(rig,pose,fit,hand,'ball',passingWrist[hand],goal,{
      amount,offset:[0,0,0],pole:new Vector3(.393*side,-.71,-1),bendLimit:.61
    });
  }
  return pose;
}

// The player has an individual live pose. Save it once, before fitting
// the reaction into the very same scratch arrays on the next frame.
const arrivals=new WeakMap();
export function beforeBrace(r,pose){
  if(!r?.brace || !pose.q.length || arrivals.has(r))return;
  arrivals.set(r,{pelvis:pose.pelvis.slice(),q:pose.q.map(turn=>turn.slice())});
}

// A short stagger uses the actual motion permitted by the street. The
// near foot takes a step into the push. The other shoe stays behind until
// weight has moved, then catches up. A wall can shorten either step.
export function fitBrace(rig,pose,r,heading,enter=arrivals.get(r)){
  const b=r.brace;
  if(!b)return pose;
  const s=Math.sin(heading),c=Math.cos(heading);
  const side=(b.vx*c-b.vz*s)/(b.speed||1),ahead=(b.vx*s+b.vz*c)/(b.speed||1);
  const lead=Math.abs(side)>.145?Math.sign(side):b.lead ?? (ahead>0?1:-1);
  const t=Math.min(1,r.age/(b.duration??BRACE_TIME)),strength=.18+.82*ease(.32,3.5,b.speed);
  const take=ease(0,.302,t)*(1-ease(.302,.92,t))*strength;
  const catchUp=ease(.277,.57,t)*(1-ease(.57,1,t))*strength;
  const load=ease(.03,.39,t)*(1-ease(.39,1,t))*strength;
  const {index,bones,world,stride:scale}=rig;
  streetStance(rig,pose,r.age,0);
  const fit=limbFit(rig,pose);
  const heels=['l','r'].map(name=>fit.frame(index.get('foot_'+name)));
  const dip=(.073+.042*Math.abs(ahead))*load;
  const trail=.039*take-.012*catchUp;
  const pelvis=index.get('pelvis'),root=world[bones[pelvis].parent];
  const shift=qrot(qinv(root.q),[side*trail*scale,-dip*scale,ahead*trail*scale]);
  for(let i=0;i<3;i++)pose.pelvis[i]+=shift[i];
  const lean=.324*take-.177*catchUp;
  turn(rig,pose,'spine_01',X,ahead*lean+.079*load);
  turn(rig,pose,'spine_01',Z,-side*lean);
  turn(rig,pose,'spine_03',Y,lead*(.21*load-.10*catchUp));
  turn(rig,pose,'neck_01',X,-.71*ahead*lean+.109*catchUp);
  turn(rig,pose,'neck_01',Z,.48*side*lean);
  turn(rig,pose,'neck_01',Y,-.38*side*catchUp);

  // The shoulder and head respond before the heavier hips have moved.
  // The catching leg still follows actual displacement, including a stop
  // against a wall. On a repeat the opposite arm can take the weight.
  const recoil=b.twist?b.twist*ease(0,.154,t)*(1-ease(.154,.72,t)):0;
  const fold=r.clip==='foldBack'||r.clip==='hitChest';
  if(recoil){
    const twist=r.clip==='reelLeft'?1:r.clip==='reelRight'?-1:lead;
    turn(rig,pose,'spine_02',Y,.285*twist*recoil);
    turn(rig,pose,'spine_02',X,(fold?.32:-.093)*recoil);
    turn(rig,pose,'neck_01',Y,twist*(fold?.11:.346)*recoil);
    turn(rig,pose,'neck_01',X,(fold?.14:-.272)*recoil);
    turn(rig,pose,'neck_01',Z,-.15*twist*recoil);
  }

  const dx=clamp(b.dx*c-b.dz*s,-.319,.319),dz=clamp(b.dx*s+b.dz*c,-.4,.4);
  for(let i=0;i<2;i++){
    const sign=i?-1:1,near=sign===lead,suffix=i?'_r':'_l';
    const at=key=>index.get(key+suffix);
    const step=near?ease(.017,.52,t):ease(.332,.96,t);
    const airborne=Math.sin(Math.PI*step);
    const {p:goal,q}=heels[i];
    const reach=near?.051*scale*ease(.04,.45,t)*(1-ease(.58,1,t))*strength:0;
    goal.x+=side*reach-dx*(1-step);
    goal.z+=ahead*reach-dz*(1-step);
    goal.y+=airborne*scale*(.034+.063*strength);
    const pitch=airborne*(1-step*1.42)*.334;
    fit.solve(at('thigh'),at('calf'),at('foot'),goal,qmul(qaxis(X,pitch),q),new Vector3(sign*.214,0,1));
    const open=near?.63*load+.14*take:.29*take+.16*catchUp;
    turn(rig,pose,'upperarm'+suffix,Z,sign*open);
    turn(rig,pose,'upperarm'+suffix,X,-.32*load+.34*ahead*take);
    turn(rig,pose,'lowerarm'+suffix,X,-(near?.634:.96)*load);
    turn(rig,pose,'lowerarm'+suffix,Z,-sign*.14*catchUp);
    if(recoil){
      turn(rig,pose,'upperarm'+suffix,Y,-sign*.36*recoil);
      turn(rig,pose,'lowerarm'+suffix,X,-(near?.44:.72)*recoil);
    }
  }
  if(enter && r.age<.124){
    const mix=1-ease(0,.124,r.age);
    for(let i=0;i<pose.q.length;i++)pose.q[i]=qslerp(pose.q[i],enter.q[i],mix);
    for(let i=0;i<3;i++)pose.pelvis[i]+=(enter.pelvis[i]-pose.pelvis[i])*mix;
  }
  return pose;
}
