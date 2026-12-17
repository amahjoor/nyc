import {Vector3} from './vendor/three.module.min.js';
import {limbFit} from './limb-fit.js';
import {turn} from './standing-reach.js';
import {reachHand,wrist} from './hand-contact.js';
import {hookPocket} from './player-rest.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const habits=['neck','sleeve','pocket','hands','shoulders'];
const mix=k=>{
  k=Math.imul(k^(k>>>16),0x7feb352d);
  k=Math.imul(k^(k>>>15),0x846ca68b);
  return (k^(k>>>16))>>>0;
};

// A preferred motion, a second less common one and quiet intervals. The
// schedule is keyed to this person, never the order the figures are drawn.
export function idleHabit(actor,look,time,distance,seated=false){
  if(distance>=8 || !look || !actor || actor.talkingTo || actor.calling || actor.talking || actor.conversationBeat ||
    actor.player || actor.onlinePeer || actor.haste || actor.backToSeat || actor.serviceOwner ||
    actor.visit || actor.escape || actor.fear || actor.onPhone || actor.carry || actor.treadmill ||
    actor.onTransport && !actor.busTrip || actor.dead || actor.reaction || actor.wound ||
    actor.eyesOn || actor.squared || actor.chore || actor.returning || actor.traffic ||
    actor.spot?.treadmill || actor.dance || actor.dj || actor.florist || actor.keying ||
    actor.machine || actor.pressing || actor.wheel || actor.fitting || actor.preparation ||
    actor.piano || actor.reading || actor.manicure || actor.laptop)return;
  const key=mix(Math.round(look.height*1e7)+(look.member||0)*3571);
  const period=8.8+(key&255)*.044;
  const clock=time/period+key/4294967296;
  const cycle=Math.floor(clock),hash=mix(key+cycle),beat=(clock-cycle)*period;
  if(hash%100<16+((key>>>10)%27))return;
  let style=habits[(hash%3 ? key : hash)%habits.length];
  if(seated && style==='pocket')style='hands';
  const duration=2.25+(hash>>>16&255)*.009;
  const age=beat-(period-duration)*((hash>>>8&255)/255);
  if(age<=0 || age>=duration)return;
  const side=(key>>>12&1?1:-1)*(hash%5===0?-1:1);
  const amount=ease(age/.78)*ease((duration-age)/.73)*ease((8-distance)*.72);
  return {style,side,amount,age,breath:Math.sin(time*1.54+(key&15))};
}

const poses=[-1,1].map(s=>({
  neck:wrist([-1,0,.12*s],[-.52*s,.62,-.71]),
  sleeve:wrist([0,.28*s,-s],[-s,-.44,-.15]),
  hands:wrist([.27,.12,-s],[-.44*s,1,.28])
}));

// Use moving joints for contact. A palm aimed at the other sleeve or the
// nape of the neck should follow the body through its breath and its lean.
export function fitIdleHabit(rig,pose,cue,weight=1){
  if(!cue || !(weight>0))return;
  const {style,side:s,age,breath}=cue,w=cue.amount*weight;
  if(w<.002)return;
  const fit=limbFit(rig,pose),key=s>0?'l':'r',other=s>0?'r':'l';
  const frame=name=>fit.frame(rig.index.get(name)).p;
  const roll=Math.sin(4.26*age),sway=Math.sin(1.74*age);
  const tilt=(amount,axis=Z)=>turn(rig,pose,fit,'neck_01',axis,amount*w);
  const twist=(amount,axis=Y)=>turn(rig,pose,fit,'spine_03',axis,amount*w);
  twist(s*(style==='sleeve'?-.113:style==='neck'?-.105:.052)*(.93+.07*sway));
  if(style==='shoulders'){
    twist(s*(.05+.039*sway),Z);
    tilt(s*(.155+.078*roll));tilt(-.083*sway,X);
    for(const [i,arm] of ['l','r'].entries()){
      const sign=i?-1:1;
      turn(rig,pose,fit,'clavicle_'+arm,Z,sign*w*(.09+.075*Math.sin(4.26*age+sign)));
    }
    return;
  }
  if(style==='pocket'){
    hookPocket(rig,pose,fit,key,w,breath);
    return;
  }
  const rot=poses[s>0?1:0];
  const point=(name,x,y,z)=>frame(name).addScaledVector(new Vector3(x,y,z),rig.stride);
  const brush=Math.sin(age*10)*.008;
  let goal,pole;
  if(style==='neck'){
    tilt(-s*(.094+.037*roll));tilt(.097,X);
    goal=point('neck_01',s*.125,.015+brush,-.102);
    pole=new Vector3(s*.85,-.6,.25);
  }else if(style==='sleeve'){
    tilt(.18,X);tilt(-s*.207,Y);
    turn(rig,pose,fit,'upperarm_'+other,X,-.283*w);
    const shoulder=frame('upperarm_'+other),elbow=frame('lowerarm_'+other);
    goal=shoulder.lerp(elbow,.48+.14*roll).addScaledVector(new Vector3(s*.035,0,.149),rig.stride);
    // On a relaxed stance one shoulder can sit well behind the other.
    // The forearm has to sweep in front of the jacket to reach the sleeve.
    goal.z=Math.max(goal.z,frame('spine_03').z+.139*rig.stride);
    pole=new Vector3(s*.25,-.69,1.35);
  }else{
    tilt(.466+.053*roll,X);tilt(s*.166,Y);
    goal=point('spine_03',s*(.111+.023*sway),.169+.033*roll,.39);
    pole=new Vector3(s*.51,-1,-.35);
  }
  reachHand(rig,pose,fit,key,'support',rot[style],goal,{
    offset:[0,.093*rig.scale,0],pole,amount:w,bendLimit:.87
  });
}
