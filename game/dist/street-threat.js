import {hashOf} from './human-looks.js';
// How somebody on the street takes a gun, a shot or a fight: whether they
// make it out, how long that takes them, what they do about it and which way
// they go. Nothing here moves anybody. crowd.js does that with what these
// return, so the same answers can be asked for a walker, a vendor or a shopper.

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const TAU=Math.PI*2;

/**
 * What each kind of danger is to a passer-by. `sight` is how far off it can be made out (`raised`, for a gun, when
 * it is held up and aimed); `hearing` how far off it is known without being seen; `lasts` the seconds it is still
 * believed in after the last sign of it; `safe` how far people want to be from it, the timid first and the bold
 * second; `level` how frightening it is, 0 to 1.
 */
export const DANGERS={
  // `lowered` is a gun in somebody's hand that is pointed at nothing: it is made out from nearer, it is something
  // to keep an eye on and away from, and nobody runs from it.
  gun:{level:.8,sight:20,raised:36,hearing:0,lasts:1.4,safe:[62,40],lowered:{level:.42,sight:15,safe:[16,7.5]}},
  shot:{level:1,sight:80,hearing:80,lasts:10,safe:[90,60]},
  fight:{level:.3,sight:12,hearing:5,lasts:2.5,safe:[11,6.5]},
  crash:{level:.45,sight:16,hearing:14,lasts:3,safe:[17,10]},
  fire:{level:.6,sight:26,hearing:10,lasts:6,safe:[30,20]},
  // Somebody standing too close, staring or dogging their steps. Nothing anybody else on the street takes fright
  // at: it is between the two of them (crowd.js `pestered`).
  pest:{level:.2,sight:5,hearing:0,lasts:1.5,safe:[7.5,4.5]},
  // Somebody lying hurt. Nothing to run from: something to stop for, go to, or be unable to look at.
  casualty:{level:.25,sight:14,hearing:0,lasts:2,safe:[9,4.5]},
};

/** Whether a danger is a gun held down: out in the open, and not up or aimed. */
export const lowered=danger=>danger.kind==='gun' && !danger.raised;
/** How frightening this danger is as it stands, 0 to 1. */
export const dangerLevel=danger=>lowered(danger)?DANGERS.gun.lowered.level:DANGERS[danger.kind].level;

/** Metres a second somebody covers backing away, at a height of 1.76 m: the two 44 cm steps of the `backAway` movement (body-moves.js). */
export const BACK_PACE=.88;

const kept=new WeakMap();
/** What does not change about a person from one fright to the next: nerve, quickness, wind, curiosity and warmth, each 0 to 1. */
export function temperament(actor){
  let made=kept.get(actor);
  if(!made){
    const look=actor.look||{};
    const id=actor.resident?.id??actor.id??look.voiceKey??actor.voiceKey??[look.height,look.member,look.top,actor.phase].join('/');
    // Mix the hash through: neighbours on a block have consecutive ids, and should not share a temper.
    let bits=hashOf('nerve/'+id);
    bits^=bits>>>16;bits=Math.imul(bits,0x85ebca6b);bits^=bits>>>13;bits=Math.imul(bits,0xc2b2ae35);bits^=bits>>>16;
    const unit=shift=>(bits>>>shift&255)/255;
    // The bold are the ones who stand their ground in a scuffle too. A child is not.
    const small=(look.height||1.72)<1.5;
    made={nerve:clamp(.62*unit(0)+(actor.bold?.3:0)-(small?.25:0),0,1),quick:unit(8),wind:unit(16),curious:unit(24),warm:small?0:unit(4)};
    kept.set(actor,made);
  }
  return made;
}

/** How far this person wants to be from that kind of danger before they slow down: nearer for a gun that is held down. */
export function safeDistance(actor,kind,raised=true){
  const [timid,bold]=(kind==='gun' && !raised ? DANGERS.gun.lowered : DANGERS[kind]).safe, {nerve}=temperament(actor);
  return timid+(bold-timid)*nerve;
}

/**
 * Whether somebody makes out a danger at this glance. `facing` is how squarely it is in front of them (1 ahead,
 * -1 behind) and `chance` a number from 0 to 1 drawn for the glance. Glances come a few times a second, so the
 * further off and the more to one side it is, the longer it takes: nobody reacts on a line drawn round the gun.
 */
export function glimpses(danger,d,facing,{aimed=false,distracted=false,chance=Math.random()}={}){
  const spec=DANGERS[danger.kind], reach=danger.raised?spec.raised??spec.sight:spec.lowered?.sight??spec.sight;
  if(d>reach)return false;
  if(d<=4.5)return true;
  if(facing<-.2)return false;
  const near=1-d/reach;
  let likely=.1+1.15*near*near+.12*Math.max(0,facing);
  if(aimed)likely+=.4;
  if(distracted)likely*=.3;
  return chance<likely;
}

/**
 * Seconds from the sign of danger to the first thing anyone could see (`start`), and to doing something about it
 * (`act`). A shot makes people start before they know what it was. A gun seen across the street takes a moment to
 * believe, and word of one from somebody running past takes longer.
 */
export function reactionTimes(actor,kind,d,{hearsay=false,raised=true,chance=Math.random()}={}){
  const t=temperament(actor), sudden=kind==='shot'||kind==='crash';
  const start=sudden ? .1+.22*t.quick+d/340 : (hearsay?.35:.18)+.55*t.quick+(d>18?.3*chance:0);
  // A gun that is only being carried gets a second look before anybody does anything about it.
  if(kind==='gun' && !raised)return {start,act:start+.45+.9*t.quick};
  // Most people are moving within half a second of that. A few stand rooted to the spot.
  const rooted=t.nerve<.14 && chance<.5 ? 1+1.6*chance : 0;
  return {start,act:start+(sudden?.28:.15)+(sudden?.5:.3)*t.quick+rooted};
}

/**
 * What somebody does about it:
 *   'comply'  hands up and still, with the gun on them at close range;
 *   'kneel'   down on their knees with their hands behind their head, the most frightened;
 *   'freeze'  rooted to the spot with their hands half up, unable to do anything for a moment;
 *   'grab'    go for the gun, from within reach of it and with the nerve to;
 *   'backoff' a few steps backwards with their eyes on it, then they turn;
 *   'bolt'    run;
 *   'duck'    get down where they are, too close to a shot to trust their legs;
 *   'leave'   turn round and hurry away, from further off;
 *   'watch'   stop at a distance and look;
 *   'mind'    carry on, with their eyes on it and no nearer to it than they must be;
 *   'object'  stand where they are and tell whoever is holding it to put it away;
 *   'help'    go to somebody lying hurt and get down beside them.
 * `aimed` is the muzzle on them, or, for a gun that is held down, whoever holds it facing them.
 */
export function choosePlan(actor,kind,d,{aimed=false,raised=false,hearsay=false,chance=Math.random()}={}){
  const {nerve}=temperament(actor);
  if(kind==='gun'){
    if(!raised)return uneasy(actor,d,aimed,chance);
    if(aimed && d<8){
      const t=temperament(actor);
      if(d<2.3 && t.nerve>.86 && t.curious>.4)return 'grab';
      if(chance>=.82-.45*nerve)return 'bolt';
      // Most put their hands up. The most frightened get down on their knees, and the slow to move cannot move at all.
      return nerve<.22?'kneel':t.quick>.8?'freeze':'comply';
    }
    if(d<3.6)return chance<.6?'backoff':'bolt';
    // Pointed their way from further off, some get down where they are before they run.
    if(aimed && d<22 && chance<.1+.2*(1-nerve))return 'duck';
    return d<24||raised?'bolt':'leave';
  }
  if(kind==='shot'){
    if(hearsay)return d<40?'bolt':'leave';
    if(d<10 && chance<.14+.22*(1-nerve))return 'duck';
    return d<58?'bolt':'leave';
  }
  if(kind==='fight')return d<3.4?'backoff':d<9?'leave':'watch';
  if(kind==='casualty'){
    // Nearly walked into them: back a step first. Then the steady and the warm go to them, most people stop and
    // look, and some cannot.
    if(d<2.6)return 'backoff';
    if(nerve<.16)return 'leave';
    return chance<.1+.75*nerve*temperament(actor).warm?'help':'watch';
  }
  if(kind==='fire')return d<16?'bolt':'leave';
  return d<8?'bolt':'leave';
}

/**
 * What somebody does about a gun that is in a hand and pointed at nothing. Nobody runs. Up close they step back.
 * Otherwise most put distance between themselves and it at a walk, the steadiest carry on with their eyes on it,
 * the curious stop to see what it is about once they are far enough off, and now and then somebody says something.
 */
function uneasy(actor,d,facing,chance){
  const t=temperament(actor);
  if(d<3.2)return chance<.65?'backoff':'leave';
  if(t.nerve>.86 && t.curious>.4 && d<9)return 'object';
  if(t.nerve+(d>11?.25:0)-(facing?.15:0)>.68)return 'mind';
  return t.curious>.62 && d>=.75*safeDistance(actor,'gun',false)?'watch':'leave';
}

/**
 * Which way to run from a danger at (fear.x, fear.z): a heading in radians, or null with nowhere to go.
 * `probe(heading, reach)` gives the metres of clear ground that way. `hidden(x, z)`, where given, says a spot is
 * out of the danger's sight, and `onRoad(x, z)` that it is carriageway, which costs a line `roadCost`: little to
 * somebody running for their life, a lot to somebody walking away. People make for open ground that takes them
 * away, bend their line for a corner that would put a wall between them and it, and never turn towards it.
 */
export function flightCourse(person,fear,probe,{hidden=null,onRoad=null,roadCost=.18,steps=12,reach=8}={}){
  const ax=person.x-fear.x, az=person.z-fear.z, d=Math.hypot(ax,az);
  const away=d>.05?Math.atan2(ax,az):person.heading||0;
  const lean=temperament(person).wind*TAU;
  let best=null, top=-Infinity;
  for(let k=0;k<steps;k++){
    // Straight away first, then alternately to either side of it.
    const off=(k%2?1:-1)*Math.ceil(k/2)*TAU/steps, heading=away+off;
    // -1 is straight away from it and 1 straight at it. Only from well off may a line close any of the distance.
    const toward=-Math.cos(off);
    if(toward>(d<45?.02:.4))continue;
    const clear=probe(heading,reach);
    if(clear<1.4)continue;
    let score=-1.15*toward+.95*Math.min(1,clear/reach);
    // Keep to a line once chosen, and prefer the way they were already going.
    if(fear.course!=null)score+=.3*Math.cos(heading-fear.course);
    else if(Number.isFinite(person.heading))score+=.12*Math.cos(heading-person.heading);
    // Not everybody picks the same line.
    score+=.1*Math.sin(k*2.4+lean);
    const x=person.x+Math.sin(heading)*clear, z=person.z+Math.cos(heading)*clear;
    if(onRoad?.(x,z))score-=roadCost;
    if(hidden && off && clear>=3 && score+1>top && hidden(x,z))score+=1;
    if(score>top){top=score;best=heading;}
  }
  return best;
}

/**
 * Whether seeing `other` react is enough to set somebody off who has seen nothing themselves. `d` is the distance
 * between them and `facing` how squarely the other is in front. Fright passes from person to person a few times
 * and weakens as it goes, so a street empties outwards from the gun and not all at once.
 */
export function catchesFright(other,d,facing,chance=Math.random()){
  const fear=other.fear;
  if(!fear || fear.stage!=='act' || fear.gen>=3 || fear.level<.35)return false;
  // Somebody walking away from a gun that is only being carried alarms nobody who has not seen it themselves.
  if(fear.kind==='gun' && fear.level<.5)return false;
  if(other.state!=='flee' && other.state!=='cower')return false;
  // Running feet and a shout carry a little way behind as well.
  if(facing<-.1 && d>6)return false;
  const moving=other.state==='flee' ? .55 : .3;
  return chance<moving*fear.level*(1.15-d/14);
}

/**
 * How many blows somebody who stood their ground will take before they have had enough of it: one for most
 * people, two or three for the hardest. Standing up to a shove is not the same as wanting a beating.
 */
export function resolve(actor){
  const {nerve}=temperament(actor);
  return nerve>.82?3:nerve>.55?2:1;
}
