import {Vector3} from './vendor/three.module.min.js';
import {qaxis,qmul,qslerp} from './body.js';
import {bendFinger,fingerLinks} from './finger-ik.js';
import {limbFit} from './limb-fit.js';
import {reachHand} from './hand-contact.js';
import {turn} from './standing-reach.js';
import {KEY_SURFACE,TRAVEL,keyPressure} from './cafe-draft.js';

const X=[1,0,0],Y=[0,1,0];
const home=[0,.027,.029,.053,.075,.097];
const away=[0,-.016,.04,.047,.044,.034];
const cache=new WeakMap();
const padA={finger:2,x:-.033,z:-.079,pad:true};
const padB={finger:2,x:-.019,z:-.038,pad:true};
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

function fitKeys(rig,side,key,scale){
  const sign=side==='l'?1:-1;
  const index=rig.index.get('hand_'+side);
  const q=qmul(qaxis(X,.239),qmul(qaxis(Y,-sign*Math.PI/2),rig.world[index].q));
  const size=rig.bones[rig.index.get('middle_01_'+side)].t[1]*scale/.104;
  const wrist=new Vector3(sign*.061*size,KEY_SURFACE+.08*size,.043-.139*size);
  const pad=key?.pad;
  if(pad){
    wrist.z+=key.z-.04;
    wrist.x-=.012;
  }
  const digits=[];
  for(let i=1;i<=5;i++){
    const finger=fingerLinks(rig,side,i,scale,q);
    const play=i===key?.finger;
    const x=play?(i===1?-.022:key.x):sign*home[i]*size;
    const z=play?key.z:away[i]+(pad?key.z-.04:0);
    // Contact is on the pad, short of the fingertip. Reaching the
    // number side of the keyboard straightens the outer two joints.
    const row=(z-.04)/.019;
    const padInset=i===2?.00115:i===3?.00172+.00069*row:i===4?.00072+.00071*row:i===5?.0003:0;
    const y=(pad?.0126:KEY_SURFACE)+finger.radius-padInset*size;
    const here=new Vector3(x,y,z);
    digits.push({finger,play,here,thumb:i===1});
    if(play){
      const v=here.clone().sub(wrist).sub(finger.root);
      const length=v.length(),extra=length-finger.reach*.928;
      if(extra>0)wrist.addScaledVector(v,extra/length);
    }
  }
  const up=[],down=[];
  for(const {finger,play,here,thumb} of digits){
    const offset=here.clone().sub(wrist).sub(finger.root);
    // Oppose the thumb across the palm, clear of the index knuckle.
    const bend=height=>bendFinger(rig,finger,q,offset.clone().add(new Vector3(0,height,0)),
      thumb?new Vector3(-sign,.078,-.1):undefined);
    const high=bend(play && pad?0:play?.009:.014);
    const low=play && !pad?bend(-TRAVEL):high;
    for(let j=0;j<3;j++){
      up.push([finger.joints[j],high[j]]);
      down.push([finger.joints[j],low[j]]);
    }
  }
  return {up,down,wrist,q};
}

// Store the recent hand shapes, not a pose for every frame or every
// letter of a draft. Touching different keys still moves the wrist.
function shape(rig,side,key,scale){
  if(!cache.has(rig))cache.set(rig,new Map());
  const entries=cache.get(rig),id=key||side;
  let hand=entries.get(id);
  if(!hand || hand.scale!==scale){
    hand=fitKeys(rig,side,key,scale);
    hand.scale=scale;
    if(entries.size>=40)entries.delete(entries.keys().next().value);
    entries.set(id,hand);
  }
  return hand;
}

function poseAt(rig,side,stroke,scale,time){
  const {up,down,wrist,q}=shape(rig,side,stroke?.key,scale);
  const pressure=stroke?keyPressure(stroke,time):0;
  const digits=pressure===0?up:pressure===1?down:
    up.map(([j,u],i)=>[j,qslerp(u,down[i][1],pressure)]);
  return {wrist,q,digits};
}

function mix(a,b,factor){
  if(factor<=0)return a;
  if(factor>=1)return b;
  const wrist=a.wrist.clone().lerp(b.wrist,factor);
  const digits=a.digits.map(([j,q],i)=>[j,qslerp(q,b.digits[i][1],factor)]);
  return {wrist,q:a.q,digits};
}

function type(rig,side,scale,frame){
  const {time,touch,drag,draft}=frame,part=draft[side];
  let next=0;
  while(next<part.length && part[next].at<=time)next++;
  const a=part[next-1],b=part[next];
  const early=time-(a?.at??-10),late=(b?.at??Infinity)-time;
  const approach=Math.min(.297,(early+late-.073)*.5);
  const from=early<.037+approach?a:null,to=late<approach+.036?b:null;
  let pose;
  if(from || to){
    const stroke=from||to;
    const move=from?ease((early-.037)/approach):ease((late-.036)/approach);
    pose=mix(poseAt(rig,side,stroke,scale,time),poseAt(rig,side,null,scale,time),move);
  }else pose=poseAt(rig,side,null,scale,time);
  if(side==='r' && touch){
    const dragPose=key=>poseAt(rig,side,{key,at:-10},scale,time);
    pose=mix(pose,mix(dragPose(padA),dragPose(padB),drag),touch);
  }
  return pose;
}

export function fitTyping(rig,pose,desk,matrix,frame,drink){
  const {amount,age,touch,review}=frame;
  const origin=new Vector3(desk.x,desk.y,desk.z).applyMatrix4(matrix.clone().invert());
  const scale=new Vector3().setFromMatrixScale(matrix).x;
  const chain=limbFit(rig,pose);
  const breath=Math.sin(age*1.966);
  const gaze=Math.sin(age*1.414+desk.index);
  const lean=.22+.016*breath+.084*touch-.086*review;
  turn(rig,pose,chain,'spine_01',X,amount*lean*.6);
  turn(rig,pose,chain,'spine_03',X,amount*lean*.4);
  turn(rig,pose,chain,'Head',X,amount*(.314+.1*touch+.04*gaze-.011*breath));
  turn(rig,pose,chain,'Head',Y,amount*(.071*gaze+.026*breath));
  const hand=side=>{
    const {wrist,q,digits}=type(rig,side,scale,frame);
    const target=wrist.clone().divideScalar(scale).add(origin);
    reachHand(rig,pose,chain,side,'piano_ready',q,target,{
      offset:[0,0,0],rotations:digits,amount:1-(frame.listening||0),pole:new Vector3(side==='l'?.924:-.924,-.657,-.279)
    });
  };
  if(!drink){hand('l');hand('r');return;}
  // Begin the reach at the keys. The sip changes the torso angle, so
  // solve the opposite hand after it to keep it on the keyboard.
  const {mark}=drink,dx=mark.x-desk.x,dz=mark.z-desk.z;
  const left=dx*Math.cos(desk.heading)-dz*Math.sin(desk.heading)>0;
  hand(left?'l':'r');
  const cup=drink.sip();
  hand(left?'r':'l');
  return cup;
}
