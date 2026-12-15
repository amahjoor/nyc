import {settlePlayer} from './player-rest.js';
import {createExpressions} from './face-motion.js';
import {makeRoom,shoulderSpace} from './street-balance.js';
import {turn} from './standing-reach.js';
import {limbFit} from './limb-fit.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const limit=(v,m)=>Math.max(-m,Math.min(m,v));
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));

// Hold a glance briefly instead of targeting the nearest face every
// frame. Prefer someone about to cross our path over someone following
// us, and give people walking alongside one another a quiet interval.
function notice(p,nearby,omit){
  const c=Math.cos(p.angle),s=Math.sin(p.angle);
  let chosen=null,score=0;
  for(const o of nearby){
    if(o===omit || o.sitting || o.gone || o.dead || o.reaction?.fall || o.escape)continue;
    const x=o.x-p.x,z=o.z-p.z;
    const ahead=x*s+z*c,d=Math.hypot(x,z);
    if(d<.53 || d>3.43 || ahead<d*.28 || Math.abs(o.y-p.y)>.78)continue;
    const closing=(x*((p.velocityX||0)-(o.gaitX??o.velocityX??0))+z*((p.velocityZ||0)-(o.gaitZ??o.velocityZ??0)))/d;
    const scoreHere=1-d*.267+limit(closing,.94)*.44+(o.spot?.role ? .13:0);
    if(scoreHere>score){chosen=o;score=scoreHere;}
  }
  return chosen;
}

function lookAt(o,p,height){
  const dx=o.x-p.x,dz=o.z-p.z,d=Math.hypot(dx,dz);
  if(!(d>.23) || o.gone || o.dead || Math.abs(o.y-p.y)>1.24)return null;
  const tall=o.look?.height||1.76;
  const eye=(o.y??p.y)+(o.sitting?(o.seat?.seatHeight??.46)+.43*tall:.925*tall);
  return {yaw:angle(Math.atan2(dx,dz)-p.angle),pitch:Math.atan2(p.y+height-.127-eye,d)};
}

// This is pose memory for the local character. In particular, a glance
// never steers a step, changes player.angle, or rotates the chase camera.
export function createPlayerAttention(){
  const expressions=createExpressions();
  let state;
  return function attend(dt,p,rig,pose,nearby,partner,look,carrying,firstPerson=false){
    if(!p){state=null;return null;}
    dt=Math.min(.1,Math.max(0,dt));
    if(!state || state.rig!==rig || Math.hypot(p.x-state.x,p.z-state.z)>2){
      state={rig,t:0,next:.23,x:p.x,z:p.z,eye:0,dip:0,yaw:0,pitch:0,chest:0,pass:null};
    }
    const a=state;
    a.x=p.x;a.z=p.z;a.t+=dt;
    const t=a.t,speed=Math.abs(p.speed);
    a.pass=partner?null:shoulderSpace(p,nearby,dt,a.pass);
    const pass=a.pass?.amount||0;
    const moving=smooth((speed-.15)/1.26);
    const available=1-smooth((speed-1.62)/2.33);
    const glimpse=.5+.5*Math.sin(.95*t-1.421);
    const nod=.5+.5*Math.cos(t*1.827);
    if(!firstPerson && !partner && !a.target && t>=a.next && available>.16){
      a.target=notice(p,nearby,t<a.repeat?a.last:null);
      a.until=t+(1-moving)*.43+.576+.245*nod;
      a.next=t+.18;
    }
    const focus=partner || a.target;
    let point=focus && lookAt(focus,p,rig.height);
    if(!partner && a.target && (!point || Math.abs(point.yaw)>1.65 || t>=a.until || !nearby.includes(a.target))){
      a.last=a.target;a.target=null;a.repeat=t+5.7;a.next=t+1.021+nod;point=null;
    }
    // When the camera orbits behind the player, let the body settle
    // instead of crossing from the left limit to the right at +/- pi.
    const trim=limit(look,.73)*(1-smooth((Math.abs(look)-1.26)/.97));
    const wander=glimpse**3*(.46-.262*moving)*Math.sin(.74*t+.23);
    let yaw=(trim*.841+wander+.019*Math.sin(t*2.89))*available;
    let pitch=(.034*Math.sin(t*1.88)+.133*nod**4)*available;
    const attention=point?(partner?1:.817):pass;
    if(point){
      yaw=limit(point.yaw,partner?1.23:.896)*(partner?1:available);
      pitch=limit(point.pitch,.38);
      if(partner)pitch+=.053*glimpse*Math.sin(6.71*t);
    }else if(pass){
      yaw+=pass*(a.pass.side*.671-yaw);
      pitch+=.021*pass;
    }
    // Changing lenses must not restart a breath, drop a hand from a hip,
    // or straighten an arm during a pass. Leave gaze to the player at
    // eye level and let any previous head turn settle over time.
    if(firstPerson){yaw=0;pitch=0;}
    const chase=(v,to,rate,cap)=>v+limit((to-v)*(1-Math.exp(-dt*rate)),dt*cap);
    // The torso trails the neck. The eyes cover the remaining angle
    // during acquisition and return to centre as the head catches up.
    const follow=partner?.977:.838;
    a.yaw=chase(a.yaw,yaw*follow,point?9.2:6.8,2.83);
    a.pitch=chase(a.pitch,pitch*.84,9,1.57);
    a.chest=chase(a.chest,a.yaw*(.29-.16*moving)*(1-pass),5.21,1.13);
    a.eye=limit(yaw-a.yaw,.364);a.dip=limit(a.pitch-pitch,.283);
    expressions.begin(dt);
    const face=expressions.pose(p,0,{eyeYaw:a.eye,eyePitch:a.dip,attention:attention*.26},
      partner?{target:partner}:null,null,0,false,smooth((speed-1.74)/4.71));

    const chain=limbFit(rig,pose);
    turn(rig,pose,chain,'spine_02',Y,a.chest);
    settlePlayer(a,rig,pose,dt,speed,partner || pass>.073 || carrying);
    if(a.pass)makeRoom(rig,pose,a.pass,carrying);
    turn(rig,pose,chain,'neck_01',Y,(a.yaw-a.chest)*.418);
    turn(rig,pose,chain,'neck_01',X,a.pitch*.37);
    turn(rig,pose,chain,'Head',Y,(a.yaw-a.chest)*.582);
    turn(rig,pose,chain,'Head',X,a.pitch*.63);
    turn(rig,pose,chain,'Head',Z,-a.yaw*.064);
    return {expression:face.code,shelter:a.pass?.side>0?pass:0};
  };
}
