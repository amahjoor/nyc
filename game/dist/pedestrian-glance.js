// Small breaks in the direction of a walk or a held pose. No simulation,
// camera or steering input is modified. All timers here use game seconds.
import { DataUtils } from './vendor/three.module.min.js';
import { FURNITURE_CLIPS, seatHeight } from './seating.js';

const casual=new Set(['idle','walk','talk','sit','sitTalk',...FURNITURE_CLIPS]);
const clamp=(x,limit)=>Math.max(-limit,Math.min(limit,x));
const {sin,cos}=Math;

export function createGlances() {
  const memory=new WeakMap();
  let time=0,dt=0,listener=null,listenerRoom=-1;

  function begin(step,player,room) {
    dt=Math.min(step,.12);
    time+=dt;
    listener=player;
    listenerRoom=room;
  }

  function pose(actor,member,clip,x,y,z,heading,height,room,social,rest) {
    if(!casual.has(clip) || actor.escape || actor.reaction || actor.suspendCarry || actor.preparation)return null;
    let state=memory.get(actor);
    if(!state){
      if(!(dt>0))return null;
      const phase=(actor.phase || 0)+member*2.4;
      state={yaw:0,pitch:0,next:time,since:-2,until:-2,phase:phase%6.283185,
        choice:.5+.5*sin(phase*1.513+x*.47-z*.33)};
      memory.set(actor,state);
    }
    if(!dt)return state;
    const {phase,choice}=state;
    const walking=clip==='walk',staff=actor.spot && !actor.sitting;
    const target=actor.talkingTo || social?.target || (room===listenerRoom?listener:null);
    // Glance briefly down the block and back. Keep most of a walk facing
    // forward. Different people seldom look at a passer-by together.
    const t=time*(.73+.13*choice)+phase;
    const wander=Math.pow(.5+.5*sin(t*1.48),5);
    let yaw=(walking?.16:.32)*wander*sin(t*.67)+.021*sin(1.67*t);
    let pitch=.029*sin(t*2.07)+.024*wander;
    let attention=0,eyeYaw=null,eyePitch=null;
    if(rest){
      const {amount,lookUp}=rest;
      yaw+=(rest.yaw-yaw*lookUp)*amount;
      pitch+=(rest.pitch-pitch*lookUp)*amount;
    }
    // Something they are keeping an eye on (crowd.js): a gun in somebody's hand. It holds their look from any
    // distance. Behind them it gets a glance over the shoulder now and then: nobody walks away backwards.
    const mark=actor.eyesOn;
    let watching=false;
    if(mark){
      const dx=mark.x-x,dz=mark.z-z,dist=Math.hypot(dx,dz);
      const ahead=dx*sin(heading)+dz*cos(heading),side=dx*cos(heading)-dz*sin(heading);
      const angle=Math.atan2(side,ahead);
      if(dist>.4 && (Math.abs(angle)<1.75 || (time*(.3+.08*choice)+phase)%1<.32)){
        eyeYaw=clamp(angle,1.3);
        eyePitch=Math.atan2(y+height*.928-((mark.y??y)+1.3),dist);
        yaw=clamp(eyeYaw*.9,.95);
        pitch=clamp(eyePitch*.66,.29);
        attention=.4;
        watching=true;
      }
    }
    if(target && !watching){
      const dx=target.x-x,dz=target.z-z,dist=Math.hypot(dx,dz);
      const ahead=dx*sin(heading)+dz*cos(heading),side=dx*cos(heading)-dz*sin(heading);
      const talking=!!(actor.talkingTo || social?.target);
      const visible=dist>.27 && dist<(staff||talking?4.8:3.16) &&
        ahead>(social?.walking?-.63:-.04)*dist && Math.abs((target.y??y)-y)<1.24;
      if(visible && time>=state.next && (staff || choice>.24)){
        state.since=time+.09+.19*choice;
        state.until=state.since+(staff?1.9:.47)+.48*choice;
        state.next=state.until+(staff?1.65:4.65)+2.24*choice;
      }
      if(visible && (talking || (time>state.since && time<state.until))){
        const here=y+height*(actor.sitting?.49:.928);
        const tall=target.look?.height||target.height||1.735;
        // Our drawing origin already includes the seat lift. The other
        // actor's world position is still at floor level.
        const seat=target.seat||target.spot;
        const cushion=seat?seatHeight(seat):.45;
        const there=(target.y??y)+(target.sitting?cushion+tall*.49:tall*.928);
        eyeYaw=Math.atan2(side,ahead);
        eyePitch=Math.atan2(here-there,dist);
        yaw=clamp(eyeYaw*.86,.74)+.024*sin(t*1.34);
        pitch=clamp(eyePitch*.66,.29)+.024*sin(t*2.1);
        if(talking){
          pitch+=.047*sin(t*7.25)*wander;
          if(social){
            yaw+=social.shake||0;
            pitch+=.121*social.nod+.027*social.talk*social.beat-.073*(social.recoil||0);
          }
        }
        const greeting=staff && !talking?Math.max(0,time-state.since):0;
        const nod=greeting<.72?sin(2*Math.PI*greeting/.72)*sin(Math.PI*greeting/.72):0;
        pitch+=.099*nod;
        attention=talking?.27:staff?.46:.132;
        if(social?.walking){
          const look=social.look;
          yaw*=look;pitch*=look;
          eyeYaw*=Math.min(1,look*1.8);eyePitch*=look;
          attention*=look;
        }
      }
    }
    if(actor.nearPass && !actor.talkingTo){
      const {side,amount}=actor.nearPass;
      yaw+=(side*.41-yaw)*amount;
      pitch+=.036*amount;
    }
    // A bounded speed stops a very close crossing from snapping the head.
    const response=1-Math.exp(-dt*9.4);
    state.attention=(state.attention||0)+(attention-(state.attention||0))*(1-Math.exp(-dt*(attention?5.1:2.6)));
    state.yaw+=clamp((yaw-state.yaw)*response,dt*2.9);
    state.pitch+=clamp((pitch-state.pitch)*response,dt*1.72);
    // Keep the visual axis on the other face as the slower head motion
    // arrives. A positive pitch rotates the head toward the ground.
    state.eyeYaw=clamp((eyeYaw??yaw)-state.yaw,.38);
    state.eyePitch=clamp(state.pitch-(eyePitch??pitch),.33);
    return state;
  }
  return {begin,pose};
}

// Each skin row maps a rest point into the sampled pose. Multiply by
// a turn around the local joint in the rest frame, so the authored
// movement carries the head and the neck stays attached to the torso.
function pivot(data,start,centre,yaw,pitch) {
  const read=DataUtils.fromHalfFloat,write=DataUtils.toHalfFloat;
  const sy=sin(yaw),cy=cos(yaw),sp=sin(pitch),cp=cos(pitch);
  for(let i=start;i<start+12;i+=4) {
    const x=read(data[i]),y=read(data[i+1]),z=read(data[i+2]);
    const a=x*cy-z*sy,c=x*sy+z*cy;
    const b=y*cp+c*sp,d=c*cp-y*sp;
    const t=read(data[i+3])+(x-a)*centre[0]+(y-b)*centre[1]+(z-d)*centre[2];
    data[i]=write(a); data[i+1]=write(b); data[i+2]=write(d); data[i+3]=write(t);
  }
}

export function turnHead(data,offset,rig,compact,pose) {
  const head=rig.index.get('Head'),neck=rig.index.get('neck_01');
  if(head==null || neck==null)return;
  const {yaw,pitch}=pose;
  const root=rig.bind[neck].p;
  const x=offset+compact[neck]*12,y=offset+compact[head]*12;
  pivot(data,x,root,yaw*.34,pitch*.24);
  pivot(data,y,root,yaw*.34,pitch*.24);
  pivot(data,y,rig.bind[head].p,yaw*.66,pitch*.76);
}
