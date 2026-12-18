import { BUS_HALF_WIDTH, BUS_HALF_LENGTH } from './passenger-bus.js';
import { clamp,localPoint,worldPoint } from './subway-space.js';
import { GRAVITY } from './character-physics.js';

// Roof sheet and the raised enclosure on the local bus, in model space.
// The standing surface includes the narrow ribs across the enclosure.
export const ROOF_Y=2.93, AC_Y=3.163;
export function busTop(bus,x,z,margin=0){
  const p=localPoint(bus,{x,z});
  if(Math.abs(p.x)>BUS_HALF_WIDTH+margin || Math.abs(p.z)>BUS_HALF_LENGTH+margin)return null;
  const raised=Math.abs(p.x)<.885 && Math.abs(p.z+1.2)<2.625;
  return bus.y+(raised?AC_Y:ROOF_Y);
}

export function busUnder(sim,x,z,y){
  for(const bus of sim._roadBuses||[]){
    if(!bus.bus || Math.abs(x-bus.x)>7 || Math.abs(z-bus.z)>7 || y<bus.y+ROOF_Y-.35)continue;
    const top=busTop(bus,x,z,.045);
    if(top!==null && (y>=top-.105 || sim.player.standing?.id===bus.id))return {car:bus,top};
  }
  return null;
}

export function busStance(frame){
  const {x,y,z,angle,speed=0,id}=frame;
  return {id,bus:true,x,y,z,angle,speed};
}

export function sameBus(sim,anchor){
  const frame=sim._roadBuses?.find(b=>b.id===anchor.id);
  // A rescheduled or streamed-out service cannot carry a character
  // across the city, even if the replacement uses the same trip ID.
  return frame && Math.hypot(frame.x-anchor.x,frame.z-anchor.z)<5 &&
    Math.abs(anchor.y-frame.y)<1.4 ? frame:null;
}

export function tryBusClimb(sim){
  const p=sim.player;
  if(p.standing?.bus || sim.busPassenger || !sim._roadBuses?.length)return false;
  let nearest=null;
  for(const frame of sim._roadBuses){
    if(!frame.bus || Math.abs(frame.speed||0)>2.55 || Math.abs(frame.y-p.y)>.86 ||
        Math.hypot(p.x-frame.x,p.z-frame.z)>7.36)continue;
    const at=localPoint(frame,p),face=p.angle-frame.angle;
    for(const side of [true,false]){
      const sign=Math.sign(side?at.x:at.z);
      const width=side?BUS_HALF_WIDTH:BUS_HALF_LENGTH;
      const extent=side?BUS_HALF_LENGTH:BUS_HALF_WIDTH;
      const gap=sign*(side?at.x:at.z)-width;
      const facing=-sign*(side?Math.sin(face):Math.cos(face));
      if(gap<-.06 || gap>1.18 || facing<.59)continue;
      const along=(side?at.z:at.x)+gap*(side?Math.cos(face):Math.sin(face))/facing;
      if(Math.abs(along)>extent+.05)continue;
      const offset=clamp(along,.37-extent,extent-.37);
      const point=depth=>side?worldPoint(frame,sign*(width-depth),ROOF_Y,offset):
        worldPoint(frame,offset,ROOF_Y,sign*(width-depth));
      const grip=point(.028),to=point(.716);
      to.y=busTop(frame,to.x,to.z);
      const cost=Math.hypot(grip.x-p.x,grip.z-p.z);
      if(cost>1.32 || cost>=(nearest?.cost??Infinity))continue;
      if(sim.isBlocked(to.x,to.z,.36,{baseHeight:to.y,height:p.height||1.76}) ||
         sim.isBlocked(grip.x,grip.z,.24,{baseHeight:grip.y,height:1.24}))continue;
      const angle=frame.angle+(side?-sign*Math.PI*.5:sign>0?Math.PI:0);
      nearest={to,grip,frame,angle,cost};
    }
  }
  if(!nearest)return false;
  return beginHighClimb(p,nearest,busStance(nearest.frame));
}

export function beginHighClimb(p,{to,grip,angle,cost,steps=0,lastRung=steps,ground},support=null){
  const from=ground||{x:p.x,y:p.y,z:p.z};
  const reach=(p.height||1.76)*(steps?1.015:1.097);
  const rise=Math.max(.19,grip.y-from.y-reach-steps*.285);
  const leap=Math.sqrt(2*rise/GRAVITY);
  const align=Math.atan2(Math.sin(angle-p.angle),Math.cos(angle-p.angle));
  const T=.14+leap+steps*.245+1.39+Math.max(0,cost-.47)*.22;
  p.move={kind:'climb',bus:!!support?.bus,high:true,descending:!!ground,t:0,T,from,to,grip,phase:0,support,
    leap,rise,align,steps,lastRung,turned:0,transportId:support?p.transportId:null};
  if(!support){p.standing=null;p.airCarry=null;}
  p.velocityX=p.velocityZ=p.vy=p.speed=0;
  p.grounded=false;
  return true;
}

const ease=n=>{const x=clamp(n,0,1);return x*x*(3-2*x);};
// Compress, leap to the edge, take weight on both hands, get one knee up
// and then bring the trailing foot onto the roof. The normalised phase
// also drives the palm and foot targets and the authored climb pose.
export function stepHighClimb(player,move){
  const {T,from,to,grip,leap,rise}=move;
  const t=move.descending?Math.max(0,T-move.t):move.t;
  const catchAt=.14+leap,topAt=catchAt+move.steps*.245,overAt=topAt+.109;
  let lift=0;
  if(move.steps){
    const step=clamp((t-catchAt)/.245,0,move.steps);
    move.ladderTime=step*.245;
    // One hand keeps its grip while the other reaches past it. Pause
    // at each real rung, and bring both hands together at the lip.
    const target=side=>{
      const start=2*Math.floor((step-side)/2)+side;
      const first=clamp(start-1,0,move.steps),last=clamp(start+1,0,move.steps);
      const release=ease((step-start-.09)/.82);
      const at=first+(last-first)*release;
      return move.steps-at-(move.steps-at)*ease((step-move.steps+.23)/.23);
    };
    move.leftRung=target(0);move.rightRung=target(1);
    lift=.285*(step-.064*Math.sin(step*2*Math.PI));
    move.ladderWeight=ease((t-catchAt+.09)/.23)*ease((topAt-t+.14)/.28);
  }
  const airborne=clamp((t-.14)/leap,0,1);
  const pull=clamp((t-overAt)/(T-overAt),0,1);
  move.phase=t<=topAt ? .191*clamp(t/catchAt,0,1):.191+.809*clamp((t-topAt)/(T-topAt),0,1);
  const approach=ease(t/catchAt),over=ease((pull-.331)/.584);
  const turn=move.align*ease(move.t/.264);
  player.angle+=turn-move.turned;move.turned=turn;
  const bx=grip.x-.34*Math.sin(player.angle),bz=grip.z-.34*Math.cos(player.angle);
  player.x=from.x+(bx-from.x)*approach+(to.x-bx)*over;
  player.z=from.z+(bz-from.z)*approach+(to.z-bz)*over;
  const load=.084*ease((t-catchAt)/.109);
  const atEdge=from.y+rise*airborne*(2-airborne)-load+lift;
  // A parapet stands above the platform. Clear it with the trailing
  // foot before dropping to the planks on the inside.
  const overRim=to.y<grip.y-.05;
  player.y=atEdge+(grip.y-atEdge)*ease(pull/.606)+(to.y-grip.y)*ease(overRim?(pull-.742)/.249:(pull-.523)/.278);
  player.speed=0;
}

export function leaveBus(player,stance){
  const speed=stance.speed||0;
  const x=Math.sin(stance.angle)*speed,z=Math.cos(stance.angle)*speed;
  player.velocityX+=x;player.velocityZ+=z;
  player.airCarry={id:stance.id,x,z};
  player.standing=null;
}
