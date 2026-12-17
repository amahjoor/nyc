import {Vector3} from './vendor/three.module.min.js';
import {Parts} from './transport-models.js';
import {qaxis,qmul,qrot,qinv} from './body.js';
import {limbFit} from './limb-fit.js';
import {reachHand,wrist} from './hand-contact.js';
import {fingerPose,shapeDigit} from './hand-poses.js';
import {turn} from './standing-reach.js';

const X=[1,0,0],Y=[0,1,0];
const smooth=t=>t<0?0:t>1?1:t*t*(3-2*t);

// A door animation blends the root quaternion with the chassis. Reset
// every axis on foot, including the half-turn aliases of a reverse yaw.
export function placePatrol(mesh,officer){
  mesh.position.set(officer.x,officer.y||0,officer.z);
  mesh.rotation.set(0,officer.angle,0,'YXZ');
}

// A single draw for the stock, receiver, optic and ribbed fore-end.
// It shares the avatar's frame so the shoulder and both grips can
// drive one rigid prop independently of a particular animation clip.
export function patrolCarbine(body){
  const parts=new Parts(),graphite=0x2b3138,steel=0x484f54,matte=0x1d2026;
  parts.box([0,0,.036],[.055,.087,.211],graphite);
  parts.box([0,-.084,.009],[.033,.108,.041],matte,[.25,0,0]);
  parts.box([0,-.086,.107],[.04,.156,.069],graphite,[-.16,0,0]);
  parts.box([0,-.149,.122],[.043,.018,.074],steel,[-.16,0,0]);
  parts.box([0,-.066,.057],[.022,.01,.062],graphite);
  parts.rod([0,0,-.234],[0,0,-.064],.023,steel);
  parts.box([0,-.021,-.213],[.046,.074,.104],graphite);
  parts.box([0,-.034,-.265],[.053,.121,.024],matte);
  parts.box([0,.043,.053],[.026,.012,.205],steel);
  parts.box([0,.066,.019],[.047,.042,.062],matte);
  parts.rod([0,.079,-.031],[0,.079,.066],.026,graphite);
  parts.rod([0,.079,.065],[0,.079,.067],.019,0x426172);
  parts.box([0,0,.247],[.051,.059,.223],matte);
  for(let i=0;i<11;i++)parts.box([0,0,.153+i*.019],[.056,.064,.009],graphite);
  parts.rod([0,0,.35],[0,0,.521],.013,steel);
  parts.rod([0,0,.475],[0,0,.53],.018,matte);
  parts.box([0,.036,.349],[.012,.073,.017],steel);
  const gun=parts.finish();
  gun.name='ESU carbine';
  gun.traverse(part=>{
    part.layers.mask=body.mesh.layers.mask;
    if(part.material)part.material=part.material.clone();
  });
  body.mesh.add(gun);
  return gun;
}

// Step back on the right toe as the knee drops. Keep the lead sole
// planted and turn the trailing ankle up so the boot clears the street.
function kneel(rig,pose,chain,k){
  const frame=name=>chain.frame(rig.index.get(name));
  const left=frame('foot_l'),right=frame('foot_r'),toe=frame('ball_r');
  const root=chain.frame(rig.bones[rig.index.get('pelvis')].parent);
  const s=rig.scale,delta=qrot(qinv(root.q),[.031*s*k,-.424*s*k,-.117*s*k]);
  for(let i=0;i<3;i++)pose.pelvis[i]+=delta[i];
  turn(rig,pose,chain,'spine_01',X,.098*k);
  const solve=(side,f,q,bend)=>chain.solve(rig.index.get('thigh_'+side),rig.index.get('calf_'+side),
    rig.index.get('foot_'+side),f,q,bend);
  solve('l',left.p,left.q,new Vector3(.27,0,1));
  const step=smooth(k*1.56),up=Math.sin(Math.PI*step);
  const toeUp=qaxis(X,k*1.11);
  right.p.lerp(new Vector3(-.174*s,(.142+.07*up)*s,-.653*s),step);
  const ankle=qmul(toeUp,right.q);
  solve('r',right.p,ankle,new Vector3(-.026,0,1));
  pose.q[rig.index.get('ball_r')]=qmul(qinv(ankle),toe.q);
}

const trigger=wrist([-1,0,0],[0,.18,.984]),support=wrist([-.45,.91,-.18],[-.84,-.32,.43]);
const grips=new WeakMap();
function brace(rig,side,grip,style,orientation){
  if(!grips.has(rig))grips.set(rig,{});
  const poses=grips.get(rig);
  if(poses[side])return poses[side];
  const q=fingerPose(rig,style,side).map(([i,r])=>[i,r.slice()]);
  // Other clips use the generic wrap too. Shape a separate thumb
  // over the rail, opposed to the fingertips on its far side.
  function set(digit,points){
    const local=points.map(p=>{
      const v=qrot(qinv(orientation),p.map((x,i)=>x-grip[i]));
      v[1]+=.075*rig.scale;
      return v;
    });
    shapeDigit(rig,q,side,digit,local);
  }
  if(side==='l')set('thumb',[[.044,.006,.239],[.039,.032,.249],[.026,.042,.265]]);
  else{
    set('thumb',[[.009,-.058,-.036],[.028,-.064,-.026],[.026,-.079,.006]]);
    set('pinky',[[-.01,-.11,.03],[.012,-.118,.023],[.023,-.119,.001]]);
  }
  poses[side]=q;return q;
}
export function fitPatrol(rig,pose,gun,officer,target,now){
  const chain=limbFit(rig,pose);
  if(officer.kneel)kneel(rig,pose,chain,officer.kneel);
  const shoulder=chain.frame(rig.index.get('upperarm_r')).p;
  const lift=smooth(officer.ready??0),kick=officer.firedAt==null?0:Math.exp(-17*Math.max(0,now-officer.firedAt));
  // Aim from the planted stock in the pose's local frame. Its offset
  // from the root changes as the torso lowers or leans into the shot.
  gun.position.copy(shoulder).add(new Vector3(.072,.041-.077*(1-lift),.025));
  const wx=target.x-officer.x,wz=target.z-officer.z;
  const c=Math.cos(officer.angle),s=Math.sin(officer.angle);
  const dx=wx*c-wz*s-gun.position.x,dz=wx*s+wz*c-gun.position.z;
  const across=Math.max(-.62,Math.min(.62,Math.atan2(dx,dz)));
  const pitch=Math.atan2(gun.position.y+(officer.y||0)-target.y,Math.max(.1,Math.hypot(dx,dz)));
  const q=qmul(qaxis(Y,across*lift+.51*(1-lift)),qaxis(X,.54*(1-lift)+pitch*lift-kick*.036));
  gun.quaternion.fromArray(q);
  gun.position.add(new Vector3(...qrot(q,[0,0,.265-kick*.026])));
  const hold=(side,offset,style,orientation)=>{
    const goal=new Vector3(...offset).applyQuaternion(gun.quaternion).add(gun.position);
    return reachHand(rig,pose,chain,side,style,qmul(q,orientation),goal,{
      rotations:brace(rig,side,offset,style,orientation),offset:[0,.075*rig.scale,0],pole:new Vector3(side==='l'?.43:-.61,-1,-.45)
    });
  };
  const right=hold('r',[-.026,-.081,-.002],'point',trigger);
  const left=hold('l',[.008,-.047,.223],'wrap',support);
  return {left,right};
}
