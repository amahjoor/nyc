import {seeded,dress} from './crowd.js';
import {payFor} from './money.js';
import {CAR_CENTRES,TRAIN_X} from './subway-seating.js';
import {subwayScore} from './subway-score.js';

// Complex IDs in transit.json. More shifts at transfer hubs, fewer late
// at night. A booking lasts through the entire visit, even when the
// departure clock advances while the player waits for a particular train.
const hubs=new Set(['602','604','607','614','617','623','628','610','616','317','366','501','611','447','625','621']);
const stages=['NIGHT FARE','TWO STOPS','MILE 8','THE TURN','SECOND SET','UPTOWN LOCAL'];
const thanks={
  pan:['Thank you! I’ll put a little sunshine in the next one.','Much love. Next chorus is for you.','Appreciate you. Catch the turnaround here.'],
  pails:['Thanks! First tip on the new buckets.','You’re keeping me in drumsticks. Thank you.','Hey, thanks. This next break’s yours.'],
  juggle:['You caught that last one, right? Thank you.','Hey, thanks. You’re a good crowd.','Much appreciated. Enjoy the ride!'],
  change:['Thank you. Take good care of yourself.','That gets me a little closer. Appreciate it.','Thanks for stopping. Have a good day.']
};
const requests=['Excuse me. Could you spare a dollar for breakfast?','If anybody has a little change for food today, I’d appreciate it.','Pardon me. I’m a dollar short for something to eat.'];

function person(kind,rand,aboard,x,z,heading){
  const style=Math.floor(rand()*12),music=kind==='pan' || kind==='pails';
  const score=music?subwayScore(kind,style):null;
  const look=dress(kind==='juggle'?'athletic':kind==='change'?'casual':'visitor',rand);
  const act={kind,style,score,time:music?rand()*score.duration:0,
    billed:music?stages[style%stages.length]:null,
    thanks:thanks[kind][style%3],tipped:false,ack:0,heard:false};
  return {subway:true,localX:x,localZ:z,localHeading:heading,look,act,aboard,phase:rand()*6,idlePhase:rand()*3};
}

export function platformAct(station,now){
  if(!station || !Number.isFinite(now) || station.transferOnly || station.lines?.includes('PATH'))return null;
  const hour=((now/3600)%24+24)%24;
  const seed=station.index*6581+Math.floor(now/1800)*8137;
  const rand=seeded(seed+149),odds=rand();
  const active=hour>=7 && hour<=21.5;
  const live=hubs.has(station.id)?(active?.79:.09):(active?.087:.012);
  if(odds>=live+(active?.034:.023))return null;
  const kind=odds<live?(rand()<.51?'pan':'pails'):'change';
  // Keep both enamel name boards and the Broadway mosaic tablets readable.
  const mosaic=station.stops?.some(stop=>['R21','R22','R23','R26'].includes(stop));
  return person(kind,rand,false,2.52,!mosaic && rand()<.5?13.12:19.06,-Math.PI/2);
}

export function carAct(service){
  if(!service?.pattern || service.route?.path || service.pattern.route?.startsWith('PATH'))return null;
  const rand=seeded(163883+Math.floor(service.base)*177+service.pattern.direction*47);
  const chance=rand();
  if(chance>.234)return null;
  // The recess at the unused doors leaves the whole through aisle,
  // seat approaches and the opening on the platform side available.
  return person(chance<.128?'juggle':'change',rand,true,TRAIN_X-1.048,CAR_CENTRES[1],Math.PI/2);
}

export function stepAct(actor,j,dt){
  if(!actor)return;
  const a=actor.act;
  a.time+=dt;
  a.ack=Math.max(0,a.ack-dt);
  if(a.kind==='juggle'){
    const run=j.phase==='running' && j.remaining>1.32 && j.duration-j.remaining>.59;
    // Launch from a held set. Finish the cascade before the doors open.
    if(run && !a.performing && !a.juggling){a.start=a.time;a.juggling=0;}
    a.performing=run;
    const target=run?1:0;
    a.juggling=Math.min(1,Math.max(0,(a.juggling||0)+(target?dt:-dt)/.88));
    a.elapsed=a.time-(a.start??a.time);
  }
}

function inReach(actor,j,extra=0){
  if(!actor || actor.act.ready===false || !j.inside || j.onTrack || j.aboard!==actor.aboard || j.impact)return false;
  const dx=j.x-actor.localX,dz=j.z-actor.localZ;
  const r=(actor.act.score?2.58:1.83)+extra;
  return dx*dx+dz*dz<r*r && dx*Math.sin(actor.localHeading)>-.19;
}

export function offer(actor,j,sim,heading){
  if(!inReach(actor,j) || sim.ending || sim.seat || sim.player.move || sim.player.reaction ||
      sim.player.armed || sim.player.carry || !sim.player.grounded || actor.act.tipped)return null;
  const x=actor.localX-j.x,z=actor.localZ-j.z;
  if(x*Math.sin(heading)+z*Math.cos(heading)<.56*Math.hypot(x,z))return null;
  return actor.act.kind==='change'?'Give $1':'Tip $1';
}

export function tip(actor,sim,pay,reply){
  const act=actor.act;
  if(act.tipped)return;
  const label=act.kind==='change'?'Spare change':'Subway tip';
  if(!payFor(sim,1,label,'cash')){
    sim.notice='You need $1 in cash.';sim.noticeTime=2.7;return;
  }
  act.tipped=true;act.ack=3.51;
  pay?.(label);
  reply?.(actor,act.thanks);
  return true;
}

export function nearbyLine(actor,j){
  if(!inReach(actor,j,1.86) || actor.act.heard || actor.act.tipped)return;
  const a=actor.act;
  if(a.kind==='change' && a.time>.6){
    a.heard=true;
    return requests[(a.style+Math.floor(j.now/86400))%3===0 && (j.now/3600)%24<11?0:1+a.style%2];
  }
  if(a.kind==='juggle' && a.performing && a.elapsed<1.52){
    a.heard=true;return a.style%2?'Quick show before the next stop!':'Showtime! Keep an eye on the blue one.';
  }
}
