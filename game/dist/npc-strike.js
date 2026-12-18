import {meleeMoves,strikeSample,strikeContact} from './melee-moves.js';

// A quick straight needs a readable wind-up. Stretch the loading part
// only. Both the damage test and the posed fist use this same clock.
export function windUp(clip){
  const move=meleeMoves[clip];
  const load=Math.max(.225,move.contact);
  return {clip,time:0,load,end:move.seconds+load-move.contact};
}

export function advanceSwing(swing,actor,player,dt,clear){
  const {clip,load}=swing,move=meleeMoves[clip];
  const before=swing.time;
  swing.time+=dt;
  const check=before<load && swing.time>=load;
  const age=check?move.contact:swing.time<load?move.contact*swing.time/load:
    move.contact+swing.time-load;
  actor.time=strikeSample(clip,age);
  actor.fade=Math.max(0,1-swing.time/.094);
  if(!check || !clear || player.mode!=='walk' || player.cuffed || player.reaction ||
      Math.abs((player.y??0)-(actor.y??0))>.52)return;
  const dx=player.x-actor.x,dz=player.z-actor.z;
  const gap=Math.hypot(dx,dz);
  if(gap<.01 || dx*Math.sin(actor.heading)+dz*Math.cos(actor.heading)<gap*.73)return;
  if(player.move?.kind==='dodge' && player.move.t>=.035 && player.move.t<=.31)return;
  if(player.meleeBlock && dx*Math.sin(player.angle)+dz*Math.cos(player.angle)<-.35*gap)return;
  const profile=strikeContact(clip);
  const reach=profile.limb==='elbow'?.88:profile.limb==='foot'?1.29:profile.straight?1.2:1.07;
  if(gap>reach)return;
  const heavy=move.contact>=.2,force=(heavy?3.4:2.54)/gap;
  const sweep=move.sweep||0,forward=Math.sqrt(1-sweep*sweep);
  return {vx:(dx*forward+dz*sweep)*force,vz:(dz*forward-dx*sweep)*force,
    clip:move.reaction||'hitHead',heavy};
}
