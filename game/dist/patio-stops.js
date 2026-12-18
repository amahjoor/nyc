// Short visits to an otherwise empty sidewalk table. The guest stays in
// the walking crowd, so there is a single body and one path back out.
import {clearTravel,hasStandingRoom,pedestrianRadius} from './pedestrian-motion.js';
import {seatApproach,reserveSeatEntry,stepSeating} from './seating.js';
import {walkingCompany} from './walking-pairs.js';
import {sidewalkCoffee} from './drink-motion.js';
import {portionBase,portionLevel,portionKey,takeawayDrink} from './food-catalog.js';
import {patioCup} from './cafe-furniture.js';
import {walkingPace} from './body-motion.js';
import {castGait} from './human-cast.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const arc=a=>Math.atan2(Math.sin(a),Math.cos(a));
const stable=prop=>prop && !prop.tipped && !prop.moving &&
  Math.hypot(prop.x-prop.baseX,prop.z-prop.baseZ)<.08;

function available(p){
  if(p.state!=='walk' || p.streetRole || !p.run || p.age<1 || p.nextPatio>p.age || p.gone ||
     p.driverCar || p.busWait || p.sitting || p.visit || (p.carry && !takeawayDrink(p.carry)) || p.onPhone ||
     p.talkingTo || p.socialContact || p.resident || p.reaction || p.grappled ||
     p.trafficDodge || p.airborne || p.roadDetour || p.walkRecovery || p.pass ||
     p.avoid || p.limp || p.scare>0 || p.bumped>0 || p.fear || p.escape ||
     p.look?.pace>1.95 || !(p.look?.height>1.46) || p.walkSpeed<.45 ||
     walkingCompany(p))return false;
  return true;
}

function beside(p,chair){
  const dx=p.x-chair.x,dz=p.z-chair.z;
  const side=dx*chair.nx+dz*chair.nz;
  // A short side step off the existing walking line. No crossing a
  // table or cutting through the back of a chair to reach its seat.
  return Math.abs(p.y-chair.y)<.28 && side>.61 && side<2.12 &&
    Math.abs(dx*chair.nz-dz*chair.nx)<.34;
}

function sit(p,chair,neighbours,street,seed){
  const others=neighbours.filter(a=>a!==p),r=pedestrianRadius(p);
  const seat={x:chair.x,y:chair.y,z:chair.z,propId:chair.propId,
    seatKind:chair.seatKind,seatHeight:chair.seatHeight,heading:chair.heading,
    fromX:p.x,fromY:p.y,fromZ:p.z,fromAngle:p.heading,turn:arc(chair.heading-p.heading),
    stepTime:p.time||0,idleTime:p.from==='idle'?p.fromTime||0:0,progress:0,weight:0};
  seat.path=seatApproach(p,seat,(a,b)=>{
    const d=distance(a,b),dx=b.x-a.x,dz=b.z-a.z;
    if(d && clearTravel(p,dx/d,dz/d,d,others,a.x,a.z)<d)return false;
    for(let n=Math.ceil(d/.14),i=1;i<=n;i++){
      const hit=street.contact(a.x+dx*i/n,a.z+dz*i/n,r,seat.y,null);
      if(hit && hit.body.id!==seat.propId && hit.body.id!==chair.table.propId)return false;
    }
    return true;
  });
  if(!seat.path || !hasStandingRoom({...seat,look:p.look},others))return false;
  reserveSeatEntry(seat,p.look.pace);
  // Leave time to pivot even when taking the nearest chair.
  const turn=seat.entry.turn*seat.duration;
  if(turn<.77){
    seat.duration+=.77-turn;
    seat.entry.turn=.77/seat.duration;
  }
  p.patioStop={chair,age:0,duration:13.5+seed*10,blocked:0};
  p.state='rest';p.seat=seat;p.sitting=true;
  p.walkCheck=p.detour=p.nearPass=null;
  p.steerX=p.steerZ=p.forwardPace=0;
  return true;
}

// The cup is already in the left hand. Let a sip carry it
// between that hand and a spot on the left half of the marble.
function bringCup(p,chair,seed){
  const stop=p.patioStop;
  stop.sip=3.25+seed*.61;
  stop.duration+=2*stop.sip;
  stop.cup={...patioCup(chair,true),takeaway:true,timed:true};
  // An ambient walker only has a rendered prop. A paying customer
  // already carries a specific drink and keeps it through the stop.
  if(!p.carry){p.carry='cup';return;}
  const base=portionBase(p.carry),level=portionLevel(p.carry);
  // The second lift is also the walk away. Keep at least the last sip
  // until then, even when the first taste is from a nearly empty cup.
  const middle=level>.5?portionKey(base,level-.5):p.carry;
  stop.sips=[
    {at:stop.sip*.53,before:p.carry,after:middle},
    {at:stop.duration-stop.sip*.47,before:middle,after:portionKey(base,Math.max(0,level-1))}
  ];
  stop.cup.upcoming=middle;
}

function clearTableCup(p){
  const {cup,chair}=p.patioStop;
  if(!cup)return;
  if(p.tableGlass===cup)p.tableGlass=null;
  if(chair?.cup===cup)chair.cup=null;
  cup.contact=0;
}

function coffeeAtTable(p){
  const {age,duration,sip,chair,cup}=p.patioStop;
  if(!cup)return;
  // Follow tableSip's swallow. This clock also stops for conversation.
  const {sips}=p.patioStop;
  while(sips?.length && age>=sips[0].at){
    const {before,after}=sips.shift();
    if(p.carry===before)p.carry=after;
    cup.upcoming=sips[0]?.after;
  }
  if(!chair || p.seat.leaving || age>=duration){clearTableCup(p);return;}
  p.tableGlass=chair.cup=cup;
  cup.fromHand=age<sip;
  cup.toHand=duration-age<sip;
  cup.sip=cup.fromHand||cup.toHand?sip:0;
  cup.time=cup.fromHand?sip-age:duration-age;
}

export function releasePatio(p){
  if(p.patioStop?.cup){
    clearTableCup(p);
    if(p.carry==='cup')p.carry=null;
    p.lastPatioSip=p.age;
  }
  p.patioStop=null;p.sitting=false;p.seat=null;
  p.nextPatio=p.age+180;
  if(p.state==='rest')p.state='walk';
}

// Face the direction of travel on the step beside the chair. On the
// return trip the pivot goes via the open sidewalk, not the table.
function chairTurn(seat){
  const t=Math.min(1,seat.progress/seat.entry.turn);
  if(t===1)return seat.heading;
  const toward=Math.atan2(seat.x-seat.fromX,seat.z-seat.fromZ)+(seat.outward?Math.PI:0);
  const first=arc(toward-seat.fromAngle),second=arc(seat.heading-toward);
  const smooth=t=>t*t*(3-2*t);
  return seat.fromAngle+first*smooth(Math.min(1,t*2))+second*smooth(Math.max(0,t*2-1));
}

export function stepPatio(p,dt,others){
  if(!dt)return;
  const stop=p.patioStop,seat=p.seat;
  p.age+=dt;
  seat.idleTime+=dt;
  if(!stable(stop.chair) || !stable(stop.chair.table))stop.closed=true;
  if(seat.progress===1 && !seat.leaving){
    // Let a finger finish the active stroke before freezing the screen.
    // Keep the time for speech separate from the guest's own break.
    if(!stop.closed && (stop.heldAt!=null || p.talkingTo && !p.cafeQuestion?.patio))return;
    stop.age+=dt;
    if(stop.closed)clearTableCup(p);
    else coffeeAtTable(p);
    if(!stop.closed && stop.age<stop.duration)return;
    // Wait until the exit is clear rather than standing into a passerby.
    const dx=seat.fromX-p.x,dz=seat.fromZ-p.z,d=Math.hypot(dx,dz);
    if(clearTravel(p,dx/d,dz/d,d,others)<d)return;
    seat.leaving=true;
  }
  if(stop.closed)seat.leaving=true;
  if(seat.leaving && stop.cup)clearTableCup(p);
  // An interrupted approach retraces its initial steps, with no sudden
  // about-face while a shoulder is passing through the exit.
  if(seat.leaving && seat.progress>=seat.entry.turn)seat.outward=true;
  const {progress,weight}=seat;
  const next={x:p.x,z:p.z};
  stepSeating(next,seat,dt);
  const dx=next.x-p.x,dz=next.z-p.z,d=Math.hypot(dx,dz);
  if(d && clearTravel(p,dx/d,dz/d,d,others)<d){
    seat.progress=progress;seat.weight=weight;seat.stepSpeed=0;
    stop.blocked+=dt;
    if(stop.blocked>1.2)seat.leaving=true;
    return;
  }
  stop.blocked=0;
  p.x=next.x;p.y=next.y;p.z=next.z;p.heading=chairTurn(seat);
  seat.stepTime+=seat.stepSpeed*dt/(walkingPace(castGait(p.look.member))*p.look.height/1.76);
  if(!seat.leaving && seat.progress===1)coffeeAtTable(p);
  if(seat.leaving && !seat.progress){
    // The last step ends in a pivot. Resume from that pose even when
    // the crowd's filtered walking speed is still above a standstill.
    // animate() advances this clock for the release frame.
    p.clip='idle';p.time=seat.idleTime-dt;p.from=null;p.fade=0;
    releasePatio(p);
  }
}

export function createPatioStops(isOpen,carryingCoffee=()=>false){
  const tables=new Map(),claims=new Map(),nextUse=new Map();
  let remaining=0;
  function refresh(seats,regulars){
    tables.clear();
    const taken=new Set(regulars.map(a=>a.seat.table));
    for(const seat of seats){
      const key=seat.table.propId;
      if(taken.has(seat.table))continue;
      if(!tables.has(key))tables.set(key,[]);
      tables.get(key).push(seat);
    }
    for(const id of nextUse.keys())if(!tables.has(id))nextUse.delete(id);
    for(const [id,p] of claims){
      const chair=tables.get(id)?.find(a=>a.propId===p.seat?.propId);
      const stop=p.patioStop;
      if(stop){
        if(stop.cup && stop.chair?.cup===stop.cup)stop.chair.cup=null;
        stop.chair=chair;
        if(chair && stop.cup){
          Object.assign(stop.cup,patioCup(chair,true));
          if(p.tableGlass===stop.cup)chair.cup=stop.cup;
        }
      }
    }
  }
  function update(dt,sim,hours,crowd,allow){
    if(!dt || !crowd)return;
    const open=hours>=8 && hours<23;
    for(const [id,p] of claims){
      const stop=p.patioStop;
      if(!stop || p.gone || !crowd.people.includes(p)){
        if(stop?.cup)clearTableCup(p);
        claims.delete(id);
        if(tables.has(id))nextUse.set(id,sim.elapsed+21);
      }else if(!open || stop.chair?.venue && !isOpen(stop.chair.venue,hours))stop.closed=true;
    }
    if(!allow || !open || !tables.size || sim.room || claims.size>=5)return;
    remaining-=dt;
    if(remaining>0)return;
    remaining=.18;
    for(const [id,chairs] of tables){
      const {player,seat}=sim,first=chairs[0];
      if(claims.has(id) || nextUse.get(id)>sim.elapsed || distance(first,player)>52 ||
        Math.abs(first.y-player.y)>4 || distance(first.table,player)<2.75 ||
        first.venue && !isOpen(first.venue,hours) || !stable(first.table) ||
        chairs.some(a=>a.propId===seat?.propId))continue;
      const near=crowd.nearbyPeople(first.table,3.4);
      for(const chair of chairs){
        if(!stable(chair))continue;
        for(const p of near){
          if(!beside(p,chair) || !available(p) || !crowd.people.includes(p))continue;
          // Do not advance any of the city's shared random streams.
          const seed=(Math.imul(Math.round(p.look.height*1e7)+11987*p.look.member,0x6c8e9cf5)>>>0)/4294967296;
          if(seed>=.54)continue;
          const coffee=p.carry || sidewalkCoffee(p,p.look,'walk',null,0,-1);
          if(coffee && !carryingCoffee(p))continue;
          if(!sit(p,chair,near,sim.streetObjects,seed/.54))continue;
          if(coffee)bringCup(p,chair,seed/.54);
          claims.set(id,p);
          return;
        }
      }
    }
  }
  return {refresh,update,occupied:chair=>claims.get(chair.table.propId)?.seat?.propId===chair.propId};
}
