import {Vector3,Quaternion} from './vendor/three.module.min.js';
import {qaxis,qmul,qrot,qinv,qslerp} from './body.js';
import {limbFit} from './limb-fit.js';
import {turn} from './standing-reach.js';
import {reachHand,wrist} from './hand-contact.js';
import {readerScroll} from './handset-scroll.js';
import {typeReply,readReply} from './handset-text.js';
import {sheetSeats} from './seating.js';
import {restOnLap} from './seated-rest.js';
import {fixate} from './eye-contact.js';
import {readingPoint} from './reader-attention.js';
import {phoneHabit,seatedCheck} from './seated-phone.js';
import {tapOnTable} from './table-phone.js';
import {handsetGrip,thumbScroll,fingerPose} from './hand-poses.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const hold=wrist([0,0,-1],[-1,0,0]);
const withdrawing=wrist([.31,.84,-.38],[.658,-.33,.698]);
const point=wrist([-.051,.871,-.42],[.643,.339,.869]);
const flip=qaxis(Y,Math.PI);

// The same walker brings their handset to a halt, checks it and keeps
// it in hand as they step off the kerb. Animation has no effect on the
// traffic light or on which path the simulation chooses for that person.
export function createPhoneChecks(){
  const memory=new WeakMap(),seated=new WeakMap();
  return function phoneCheck(actor,look,clip,time,room,busy){
    // A report takes priority over an incidental glance or a conversation.
    // Show the dialling gesture first, then roll the glass up to the ear.
    const report=actor?.calling ?? actor?.replicaCall;
    if(report?.shop && report.active && !actor.reaction && !actor.escape){
      const t=report.spoken,left=report.talk-t;
      const seed=(look?.member||0)%23/23;
      return {seed,time:t,lift:ease(t/.43)*ease(left/.45),typing:ease((t-.29)/.17)*ease((1.12-t)/.22),
        call:ease((t-.96)/.6)*ease((left-.15)/.4),rose:seed<.16};
    }
    if(actor?.streetRole && !actor.reaction && !actor.trafficDodge)return actor.streetRole.phone;
    const beat=actor?.conversationBeat;
    if(actor?.sitting){
      // Finish pocketing the handset instead of cutting to an empty palm.
      if(beat){
        const last=seated.get(actor);
        if(!last || beat.elapsed>.69 || actor.reaction || actor.escape || actor.carry && !actor.tableGlass || actor.seat?.leaving){
          seated.delete(actor);
          return;
        }
        return {...last,lift:last.lift*(1-ease(beat.elapsed/.49)),
          typing:last.typing*(1-ease(beat.elapsed/.2)),pocket:last.pocket*(1-ease((beat.elapsed-.47)/.22))};
      }
      const check=!busy && sheetSeats[clip]?seatedCheck(actor,look,time):undefined;
      if(check)seated.set(actor,check);else seated.delete(actor);
      return check;
    }
    if(!actor?.run || room>=0 || actor.seat || actor.visit || actor.serviceOwner ||
       actor.player || actor.escape || actor.preparation || actor.suspendCarry || actor.busPassenger ||
       actor.onPhone || actor.contactActor || actor.talkingTo || actor.reaction || busy && !report?.active && !beat ||
       (clip!=='idle' && clip!=='walk') || !(look?.height>1.46))return;
    const state=actor.state;
    // Stopped to look at a fight or at somebody lying hurt: a good many of them have a phone up at it.
    // Reporting what they saw (crowd.js): anybody has a phone for that, and it goes to their ear.
    const calling=Boolean(actor.calling?.active);
    let m=memory.get(actor);
    const talking=calling || m?.call>.02;
    if(beat && !talking && !(m?.lift>0))return;
    const filming=!talking && state==='cower' && actor.fear?.plan==='watch' && actor.fear.stage==='act';
    if(!talking && !filming && state!=='walk' && state!=='wait' && state!=='rest' && state!=='cross')return;
    const hash=Math.imul(Math.round(look.height*1e7)+13133*(look.member||0),0x7feb352d)>>>0;
    const habit=phoneHabit(look);
    if(!talking && (filming?hash%100>=42:hash%100>=habit.chance*.34))return;
    const seed=hash/4294967296;
    if(!m){
      m={last:time,paused:false,start:time,lift:0,using:0,film:0,call:0};
      memory.set(actor,m);
    }
    const dt=Math.max(0,Math.min(.1,time-m.last));
    m.last=time;
    const paused=filming || (state==='rest' || state==='wait') && clip==='idle';
    if(paused && !m.paused){
      m.start=time;
      // Crossing a street doesn't restart the last message at every light.
      // Someone finishing a reply may leave the phone alone at the next stop.
      m.skip=time<(m.nextCheck??-Infinity);
      if(!m.skip)m.nextCheck=time+habit.period*(.6+.3*seed);
    }
    m.paused=paused;
    const elapsed=(time-m.start)%habit.period;
    const walking=(time+47*seed)%habit.period;
    const shooting=filming && time-m.start>.7+1.6*seed;
    m.film+=Math.max(-dt/.4,Math.min(dt/.55,Number(shooting)-m.film));
    m.call=(m.call||0)+Math.max(-dt/.4,Math.min(dt/.6,Number(calling)-(m.call||0)));
    const read=calling || shooting || !filming && !talking && paused && !m.skip && elapsed>.19+.61*seed && elapsed<habit.length+.37;
    const glance=!talking && state==='walk' && walking<1.39+.115*habit.length;
    const wanted=beat && !talking?0:read?1:glance?.82:0;
    const rate=dt/(wanted===0?.48:read?.742:.676);
    m.lift+=Math.max(-rate,Math.min(rate,wanted-m.lift));
    m.using+=Math.max(-dt/.263,Math.min(dt/.328,Number(read && !filming && !talking && !beat && m.lift>.84)-m.using));
    return {seed,time:elapsed,lift:ease(m.lift),typing:ease(m.using),film:ease(m.film),call:ease(m.call),rose:hash%7<2};
  };
}

function swipe(time,seed){
  // A tap, a short upward drag and a pause to read the next few lines.
  const t=(time*(.94+.23*seed)+seed*4.17)%3.8;
  const tap=ease((t-.11)/.107)-ease((t-.312)/.144);
  const stroke=ease((t-.91)/.18)-ease((t-1.729)/.152);
  const drag=ease((t-1.128)/.547);
  const settle=ease((t-1.907)/.583);
  const travel=drag-settle;
  const x=.012*Math.sin(t*Math.PI*2/3.8+.39)-.01+.008*travel;
  const hover=1-ease((t-.516)/.467)+ease((t-3.17)/.582);
  // One screen is 144 mm high. Keep the touched line under the pad
  // throughout the 204-pixel drag, including the short dwell at rest.
  const y=-.03+.144*(204/740)*travel+.052*hover;
  return {x,y,contact:tap+stroke,travel:drag-ease((t-2.866)/.925)};
}

// Height of the glass in the seated reader's frame. Leave drinks at
// the far end of a table alone. The wrist travels below the centre
// of the handset and the other hand may swing in to type.
export function phoneOverDrink(mark,vessel,x,y,z,heading){
  if(!mark || !vessel)return 0;
  const c=Math.cos(heading),s=Math.sin(heading),dx=mark.x-x,dz=mark.z-z;
  const front=dx*s+dz*c,side=dx*c-dz*s;
  if(front<.23 || front>.622 || side<-.253 || side>.315)return 0;
  return mark.y-y+(vessel.straw?.[1]||vessel.height);
}

// The object is a fixed physical size. Solve in one body's coordinates
// and transform its centre back to the pavement exactly once.
export function fitStreetPhone(rig,pose,cue,scale=1,rim=0,table=null){
  const {time,seed,lift,film=0,call=0,seated,pocket=1}=cue;
  const chain=limbFit(rig,pose),frame=name=>chain.frame(rig.index.get(name));
  const action=cue.screenTime??time,glance=cue.glance,up=glance?.head||0;
  const touch=cue.touch??(cue.reread?readReply(cue.thread):cue.mode==='text'?typeReply(action,cue.thread):
    cue.mode==='scroll'?readerScroll(cue):swipe(time,seed));
  const thumb=seated && !table && cue.oneHand && cue.mode==='scroll' && !!rig.thumbPad;
  const active=cue.typing*(1-(touch.withdraw||0));
  const typing=thumb?0:active*(1-(glance?.release||0));
  const keyboard=seated && rig.iris && cue.mode==='text'?typing:0;
  const smile=(touch.smile||0)*lift*(1-up);
  const rhythm=time*2.33+seed*8,breath=Math.sin(rhythm),sway=Math.sin(rhythm*.77);
  // A spoken aside keeps the page steady while the guest moves. Let the
  // free wrist mark a phrase and the chin dip briefly in reply.
  const reply=glance?.answer;
  const talking=reply==null?0:up*glance.ending*ease((reply-.23)/.24);
  const beat=talking?talking*(.64*Math.sin(5.48*reply+seed)+.36*Math.sin(8.12*reply)):0;
  const s=rig.height/1.76;
  turn(rig,pose,chain,'spine_03',X,.084*lift*(1-call));
  turn(rig,pose,chain,'spine_02',Y,-.041*lift*(1-call));
  // Keep the shoulder behind the wrist as the finger reaches to
  // the table. Looking up at a visitor leaves the device in place.
  let q,left,grip,position;
  if(table){
    turn(rig,pose,chain,'spine_01',X,-.057*lift*(1-.71*up));
    turn(rig,pose,chain,'spine_03',Y,.033*lift*(1-up));
    restOnLap(rig,pose,null,pocket,chain);
    q=table.q;
    position=table.position;
  }else{
    const shoulders=frame('upperarm_l').p.lerp(frame('upperarm_r').p,.5);
    const hang=frame('hand_l').p.sub(shoulders);
    const down=seated?qmul(qaxis(Y,-.31),qaxis(X,1.17)):qmul(qaxis(Y,-1.116),qaxis(X,2.64));
    // Held up between the face and what it is pointed at, upright, to film with.
    // `tilt` is how far its top leans away from them: a quarter of the way to flat to read, nearly none to film.
    const tilt=(.441+.157*up+.145*seed+.036*breath+.027*active*touch.contact)*(1-film)+(.14+.04*breath)*film;
    const reading=qmul(qaxis(Y,.087*sway+.09),qmul(qaxis(X,tilt),qaxis(Z,-.056+.043*breath)));
    // At the ear to talk into: along the cheek with its face to the head, the top back by the ear and the bottom
    // forward by the mouth.
    const atEar=qmul(qaxis(X,-.4+.03*breath),qaxis(Y,Math.PI/2));
    q=qslerp(qslerp(down,reading,lift),atEar,call);
    const high=seated?new Vector3(.021+.041*seed,-.045+.038*seed+.008*breath,.306+.017*sway)
      :new Vector3(.042+.029*seed-.02*film,-.137+.05*seed+.011*breath+(.2-.04*seed)*film,.361+.012*sway+.05*film);
    const low=seated?new Vector3(.21+rig.spread,Math.max(-.32,.148-shoulders.y/s),Math.min(.14,.064-shoulders.z/s))
      :new Vector3(.234+rig.spread,-.537+.018*seed,.044+.53*hang.z/s);
    // Shorter guests at the same counter need to hold the handset a
    // little higher to keep the heel of the palm clear of the rim.
    if(seated){
      if(thumb)high.x+=.023+.014*seed;
      const floor=Math.max(.432,rim+.131+.007*breath);
      high.y=Math.max(high.y-.046*up,(floor/scale-shoulders.y)/s);
      high.y+=.024*keyboard*(1-up)+.009*beat;
      // Make room for both cuffs. This clearance is also needed on the
      // pause between keys, when the tapping hand is closest to the coat.
      const bulk=ease(((rig.armSpace?.front||0)/s-.174)/.048);
      high.z+=.058+.027*bulk+.009*up;
    }
    const goal=shoulders.clone().addScaledVector(low.lerp(high,lift),s);
    const arc=Math.sin(Math.PI*lift);
    // Clear the table edge before reaching forward. When seated the
    // phone comes up from the left hip, not from the end of a hanging arm.
    if(seated){
      goal.y+=s*.125*arc;
      goal.z-=s*.068*arc;
    }else goal.z+=s*.087*arc;
    goal.x+=s*.032*arc;
    if(cue.goal)goal.lerp(new Vector3(...cue.goal).multiplyScalar(1/scale),cue.grasp);
    if(call>0){
      const skull=frame('Head').p;
      goal.lerp(new Vector3(skull.x+.088*s,skull.y+.055*s,skull.z+.04*s),call);
    }
    grip=thumb?thumbScroll(rig,scale,touch,active):handsetGrip(rig,scale);
    const pole=seated?new Vector3(1.73,-1,-1.14):new Vector3(.648,-1,-.665);
    left=reachHand(rig,pose,chain,'l','phone',qmul(q,hold),goal,{...grip,amount:pocket,pole});
    if(seated && typing<1)restOnLap(rig,pose,'l',pocket*(1-ease((typing-.41)/.48)),chain);
    if(!left)return null;
    position=left.actual;
  }
  const head=frame('Head'),headBind=rig.bind[rig.index.get('Head')];
  const view=position.clone().sub(head.p);
  const forward=qrot(qmul(head.q,qinv(headBind.q)),Z);
  const facing=Math.atan2(forward[0],forward[2]),dip=Math.asin(-forward[1]);
  const yaw=Math.atan2(view.x,view.z)-facing;
  const pitch=Math.atan2(-view.y,Math.hypot(view.x,view.z))-dip;
  let turnTo=Math.max(-.38,Math.min(.38,yaw)),nod=Math.max(0,Math.min(.765,pitch-.115));
  // Bring the keyboard into view before the first tap. A small
  // person on the same bench sees the bottom row at a steeper angle.
  if(seated && rig.iris)nod+=(table?.195:.117)+keyboard*(.119+.28*Math.max(0,1-scale*s));
  let eyes;
  if(glance){
    let side=glance.yaw-facing,vertical=glance.pitch-dip;
    if(glance.target && rig.iris){
      // Correct the seat estimate from the fitted head. Keep the
      // smoothed turn in charge as somebody crosses behind a stool.
      const [x,y,z]=glance.target;
      const dx=x-head.p.x*scale,dz=z-head.p.z*scale;
      const yaw=Math.atan2(dx,dz),pitch=Math.atan2(head.p.y*scale-y,Math.hypot(dx,dz));
      side+=Math.max(-.2,Math.min(.2,yaw-glance.yaw));
      vertical+=Math.max(-.21,Math.min(.21,pitch-glance.pitch));
    }
    turnTo+=(Math.max(-.859,Math.min(.859,side*.82))-turnTo)*up;
    nod+=(Math.max(-.41,Math.min(.42,vertical*.75))-nod)*up;
    eyes={eyeYaw:side-turnTo,eyePitch:nod-vertical,attention:.21*glance.eyes};
  }
  turn(rig,pose,chain,'neck_01',Y,turnTo*lift*(1-call));
  nod=nod*lift*(1-call)-.136*smile+.051*beat;
  // Nod around the turned face's lateral axis. A world-X tilt would
  // roll the head at a side table and leave the gaze below the visitor.
  const face=(facing+turnTo)*up;
  const across=up?[Math.cos(face),0,-Math.sin(face)]:X;
  turn(rig,pose,chain,'neck_01',across,.39*nod);
  turn(rig,pose,chain,'Head',across,.61*nod);
  if(seated && rig.iris && lift>.61){
    const [x,y]=readingPoint(cue,touch);
    const glass=qrot(q,[(.5-x/352)*.0674,(.5-y/740)*.144,-.00756]);
    // Express the fixation in the actual head frame after the neck
    // and head turns. Use the midpoint of this character's irises.
    const skull=frame('Head');
    const ray=position.clone().sub(skull.p);
    const inverse=qmul(headBind.q,qinv(skull.q));
    const local=qrot(inverse,[ray.x+glass[0]/scale,ray.y+glass[1]/scale,ray.z+glass[2]/scale]);
    const depth=Math.max(.13,local[2]+headBind.p[2]-rig.iris[2]);
    if(glance?.target){
      // The head nods while the guest speaks. Solve the eyes after
      // that nod and in the same reference frame as the screen.
      const [x,y,z]=glance.target;
      const point=qrot(inverse,[x/scale-skull.p.x,y/scale-skull.p.y,z/scale-skull.p.z]);
      fixate(eyes,rig.iris,point[0]+headBind.p[0],point[1]+headBind.p[1],point[2]+headBind.p[2]);
    }
    const watch=ease((lift-.61)/.36);
    eyes??={};
    eyes.readX=watch*Math.max(-.35,Math.min(.35,(local[0]+headBind.p[0])/depth));
    eyes.readY=-.233*(1-watch)+watch*Math.max(-.329,Math.min(.329,(local[1]+headBind.p[1]-rig.iris[1])/depth));
  }
  const contact=active*touch.contact;
  const asleep=Math.max(ease((.84-lift)/.53),ease((call-.48)/.32));
  if(thumb){
    const screen=[.5-grip.x/.0674,.5+grip.y/.144,contact-asleep,touch.panel];
    return {position,rotation:new Quaternion().fromArray(qmul(q,flip)),screen,left,eyes,smile};
  }
  const screen=[.5-touch.x/.0674,.5+touch.y/.144,contact-asleep,touch.panel??touch.travel*typing];
  if(table){
    const right=tapOnTable(rig,pose,chain,table,scale,touch,typing,up,beat);
    return {position,rotation:table.rotation,screen,right,eyes,smile};
  }
  const offset=[touch.x,touch.y,-.057+(seated?.041:.042)*contact];
  const target=position.clone().addScaledVector(new Vector3(...qrot(q,offset)),1/scale);
  // As the pointing hand clears the table lift the elbow out to the
  // side. A folded elbow below the ribs drives the sleeve into the coat.
  const finger=qmul(q,point);
  // Roll along the pointing finger to keep the three bent fingers off
  // the bottom of the display, even when reaching for the far left key.
  let press=seated?qmul(qaxis(X,-.572),qmul(qaxis(Z,.271),qmul(finger,qaxis(Y,-1.15)))):finger;
  let fingerReach=typing;
  if(seated && typing>0 && typing<1){
    // Curl the pointing hand back toward the belt first, then raise it
    // on the near side of the table. Retrace the arc after the last tap.
    const up=ease((typing-.10)/.62),across=ease((typing-.405)/.595);
    const port=new Vector3(-.103/scale,(.138+.248*up)/scale,.202/scale);
    target.lerp(port,1-across);
    press=qslerp(withdrawing,press,ease((typing-.05)/.89));
    fingerReach=ease(typing/.39);
  }
  if(up && typing){
    target.x-=(.068*up+.018*beat)*s;
    target.y-=(.064*up-.025*beat)*s;
    // Draw the pointing finger back from a tall glass as the hand
    // drops on a glance. It can stay closer on a bench or in transit.
    target.z-=(cue.atTable?.054:.012)*up*s;
  }
  const open=seated?ease((typing-.32)/.68):0;
  const right=reachHand(rig,pose,chain,'r','point',press,target,
    {amount:fingerReach,pole:seated?new Vector3(-1-open,-1,-1+2.06*open):new Vector3(-.708,-1,-.575)});
  if(up && typing){
    for(const [id,q] of fingerPose(rig,'running','r')){
      pose.q[id]=qslerp(pose.q[id],q,.79*up*typing);
    }
  }
  return {position,rotation:new Quaternion().fromArray(qmul(q,flip)),screen,right,left,eyes,smile};
}
