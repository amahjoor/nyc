import {Vector3} from './vendor/three.module.min.js';
import {malletAt} from './subway-score.js';
import {limbFit} from './limb-fit.js';
import {streetStance} from './street-stance.js';
import {lowerStance,turn} from './standing-reach.js';
import {cupGrip} from './hand-poses.js';
import {reachHand,wrist} from './hand-contact.js';

const X=[1,0,0],Y=[0,1,0];
const tau=Math.PI*2;
const smooth=t=>t<0?0:t>1?1:t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;
const period=.312,hold=.179,flight=3*period-hold;
const inside=.139,outside=.284,y=1.155,z=.347;

// A three-ball cascade. After each throw a hand has two beats to open
// out, catch the next ball and scoop it back towards the centre.
function handAt(act,sign){
  const t=((act.elapsed||0)+(sign<0?period:0))%(2*period);
  const into=t-(2*period-hold);
  const u=into<0?smooth(t/(2*period-hold)):1-smooth(into/hold);
  const drop=into<0?.079*Math.sin(t*Math.PI/(2*period-hold)):.109*Math.sin(Math.PI*into/hold);
  const amount=act.juggling||0;
  return [sign*lerp(.204,lerp(inside,outside,u),amount),y-drop*amount,z];
}

export function cascade(act){
  const hands=[handAt(act,1),handAt(act,-1)],balls=[];
  const t=act.elapsed||0,amount=act.juggling||0;
  for(let i=0;i<3;i++){
    const event=i+3*Math.floor((t/period-i)/3);
    const age=t-event*period,sign=event%2===0?1:-1;
    const u=Math.min(1,age/flight);
    const hand=hands[sign===1?1:0];
    const rest=i<2?hands[i]:[hands[0][0]-.071,hands[0][1]+.019,z+.015];
    const p=age<flight?[sign*lerp(inside,-outside,u),y+4.905*age*(flight-age),z]:hand;
    balls.push(p.map((a,k)=>lerp(rest[k],a,amount)));
  }
  return {hands,balls};
}

export function cupAt(a){
  const reach=(1+Math.sin(a.time*1.83))*.5;
  const thanks=smooth(a.ack/.58)*smooth((3.51-a.ack)/.4);
  return [.23-.038*reach,1.082+.032*reach+.104*thanks,.364+.076*reach-.136*thanks];
}

export function fitSubwayAct(rig,pose,a,matrix){
  streetStance(rig,pose,a.time,0,true);
  const chain=limbFit(rig,pose),scale=1/matrix.getMaxScaleOnAxis();
  const t=a.time,beat=t*(a.score?.bpm??80)*tau/60,tip=a.ack>0?smooth(a.ack/.7)*smooth((3.51-a.ack)/.42):0;
  const juggling=a.kind==='juggle',music=!!a.score;
  const bob=.5-.5*Math.cos(beat),drift=.029*Math.sin(beat*.5);
  const reach=music?Math.max(0,1.228-1.09*scale/rig.scale):0;
  lowerStance(rig,pose,chain,drift,music?.035+.023*bob+reach*.45:.018,
    music?.049:.014,.052*Math.sin(.5*beat),drift*.54);
  turn(rig,pose,chain,'spine_01',X,music?.143+.041*bob:.057);
  turn(rig,pose,chain,'spine_03',X,music?.146+.04*bob:.036);
  turn(rig,pose,chain,'Head',X,(music?.217:juggling?-.21*(a.juggling||0):-.067)-tip*.36+.031*Math.sin(beat));
  turn(rig,pose,chain,'Head',Y,.18*Math.sin(t*(juggling?5:1.24)));
  const contacts=[];
  const hands=juggling?cascade(a).hands:null;
  for(const side of ['l','r']){
    const sign=side==='l'?1:-1;
    const pole=new Vector3(sign*.684,-1,-.693);
    let goal,q,grip;
    if(music){
      const mallet=malletAt(a.score,t,sign);
      const dir=new Vector3(...mallet.tip).sub(new Vector3(...mallet.grip)).normalize();
      const forward=new Vector3(-sign*.56,-.69,.17);
      const normal=new Vector3().crossVectors(forward,dir).normalize().multiplyScalar(sign);
      q=wrist(normal.toArray(),forward.toArray());
      goal=new Vector3(...mallet.grip).multiplyScalar(scale);
      grip=cupGrip(rig,.013*scale,side);
    }else if(juggling){
      q=wrist([0,sign,0],[.15*sign,0,1]);
      goal=new Vector3(...hands[sign===1?0:1]).multiplyScalar(scale);
      grip=cupGrip(rig,.036*scale,side);
    }else if(sign===1){
      q=wrist([-1,0,.19],[.12,0,1]);
      goal=new Vector3(...cupAt(a)).multiplyScalar(scale);
      grip=cupGrip(rig,.039*scale,side);
    }else continue;
    contacts.push(reachHand(rig,pose,chain,side,'wrap',q,goal,{pole,...grip}));
  }
  return contacts;
}
