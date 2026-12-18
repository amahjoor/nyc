import {AISLE_RADIUS,crossesFixture,roomPoint} from './room.js';
import {aroundPeople,peopleInRoom,shopAisle} from './room-walk.js';

// One cycle is one repetition or a phrase of a continuous movement.
// Each has a single drive window within the movement.
const exercise=(id,name,stat,reps,period,load=0)=>({id,name,stat,reps,period,load});
export const STATIONS={
  treadmill:{name:'Treadmill',drills:[
    exercise('jog','Tempo run','cardio',8,1.35),
    exercise('sprint','Sprint intervals','cardio',8,1.16)]},
  spinBike:{name:'Spin bike',drills:[
    exercise('ride','Seated spin','cardio',8,1.4),
    exercise('climb','Standing climb','cardio',7,1.62)]},
  dumbbells:{name:'Dumbbells',drills:[
    exercise('curl','Biceps curls','strength',6,1.97,15),
    exercise('press','Shoulder press','strength',6,1.86,20),
    exercise('raise','Lateral raises','strength',6,2.11,10)]},
  weightBench:{name:'Incline bench',drills:[
    exercise('bench','Dumbbell press','strength',6,1.93,25),
    exercise('fly','Dumbbell fly','strength',6,2.19,15)]},
  barbellRack:{name:'Power rack',drills:[
    exercise('squat','Barbell squats','strength',5,2.27,65),
    exercise('pull','Pull-ups','strength',5,2.05)]},
  cableStation:{name:'Cable machine',drills:[
    exercise('row','Standing rows','strength',6,2.11,30),
    exercise('crossover','Cable crossover','strength',6,2.18,15)]},
  exerciseMat:{name:'Exercise mat',drills:[
    exercise('push','Push-ups','strength',7,1.64),
    exercise('lunge','Reverse lunges','strength',6,2.12),
    exercise('climber','Mountain climbers','cardio',8,1.28)]},
  reformer:{name:'Pilates reformer',drills:[
    exercise('legs','Footwork','strength',6,2.31),
    exercise('bridge','Hip bridges','strength',6,2.14)]},
  heavyBag:{name:'Heavy bag',drills:[
    exercise('jab','Jab and cross','boxing',8,1.38),
    exercise('hook','Body hooks','boxing',8,1.27)]},
};

export const stationFor=t=>t && Object.hasOwn(STATIONS,t.shape)?STATIONS[t.shape]:null;
export const drills=Object.values(STATIONS).flatMap(s=>s.drills);
export const stationBusy=(view,t)=>view.claims?.has(t) ||
  view.actors?.some(a=>!a.gone && !a.escape && !a.reaction && a.spot?.equipment===t);

export function nearbyStation(sim){
  const {room:r,doorway:view,player:p}=sim;
  if(!r?.finish?.fitness || !view || view.closed || view.handoff || sim.seat || p.mode!=='walk' || p.armed ||
    p.reaction || p.move || p.swing>0 || p.grounded===false || sim.ending || r.b>r.depth-.33)return null;
  const sin=Math.sin(p.angle),cos=Math.cos(p.angle);
  let best=null,score=Infinity;
  for(const t of r.things){
    if(!stationFor(t))continue;
    const da=t.a-r.a,db=t.b-r.b;
    const gap=Math.hypot(Math.max(0,Math.abs(da)-t.w/2),Math.max(0,Math.abs(db)-t.d/2));
    if(gap>1.43)continue;
    const x=da*r.tx-db*r.nx,z=da*r.tz-db*r.nz;
    const front=(sin*x+cos*z)/Math.max(.05,Math.hypot(x,z));
    if(front<-.33 && gap>.44)continue;
    const value=gap+.68*(1-front)+(stationBusy(view,t) ? .34 : 0);
    if(value>=score || r.things.some(u=>u.solid && t!==u && crossesFixture(r,t,u,.035)))continue;
    score=value;best=t;
  }
  return best;
}

const distance=(a,b)=>Math.hypot(a.a-b.a,a.b-b.b);
export function trainingSpot(r,t){
  const [fa,fb]=t.face??[0,-1];
  const offset={
    treadmill:.165,spinBike:t.d*.20,exerciseMat:0,reformer:0,weightBench:.262,
    barbellRack:.425,heavyBag:.96,cableStation:t.d*.5+.414,
    dumbbells:(fa?t.w:t.d)*.5+.528,
  }[t.shape];
  const reverse=t.shape==='weightBench' || t.shape==='reformer';
  const da=reverse?fa:-fa,db=reverse?fb:-fb;
  const [x,z]=roomPoint(r,t.a,t.b),[xx,zz]=roomPoint(r,t.a+da,t.b+db);
  return {a:t.a+fa*offset,b:t.b+fb*offset,angle:Math.atan2(xx-x,zz-z),
    // The belt in business-fixtures starts at .23 and is .035 thick.
    up:t.shape==='treadmill' ? .265 : t.shape==='barbellRack' ? .066 : t.shape==='exerciseMat' ? .054 : 0};
}

// Walk in the public aisle until the last step. Only that final reach
// is allowed to enter the footprint of the selected machine. The return
// point is kept clear for dismounting or an interrupted exercise.
export function stationPath(view,t,from,actor){
  const r=view.plan,spot=trainingSpot(r,t),aisle=shopAisle(view);
  const [fa,fb]=t.face||[0,-1];
  const others=actor?peopleInRoom(view,actor):[];
  const open=others.length?aroundPeople(view,others,from):()=>true;
  const edge=AISLE_RADIUS+.001;
  const within=p=>Math.abs(p.a)<=r.width/2-edge && p.b>=edge && p.b<=r.depth-edge;
  const safe=(a,b)=>aisle.clear(a,b,AISLE_RADIUS-.001) && open(a,b);
  const options=[];
  const add=(a,b)=>options.push({a,b});
  if(['dumbbells','cableStation','heavyBag','exerciseMat'].includes(t.shape))add(spot.a,spot.b);
  const across=(fa?t.d:t.w)*.5+.376,front=(fa?t.w:t.d)*.5+.372;
  for(const sign of [-1,1]){
    add(t.a+fa*front+fb*sign*.15,t.b+fb*front-fa*sign*.15);
    for(const shift of [.16,-.2,.43])
      add(t.a+fb*sign*across+fa*shift,t.b-fa*sign*across+fb*shift);
  }
  let best=null,budget=Infinity;
  for(const end of options){
    if(!within(end) || !aisle.clear(end,end,edge) || !aisle.clear(end,spot,.21,t) || !open(end,spot))continue;
    const step=distance(end,spot),cost=step*1.45;
    if(step>1.38 || cost+distance(from,end)>=budget)continue;
    const path=aisle.route(from,end,safe);
    if(!path)continue;
    let previous=from,length=0;
    for(const next of path){length+=distance(previous,next);previous=next;}
    if(length+cost<budget){
      best={path,end,spot};budget=length+cost;
    }
  }
  return best;
}

// Regulars and visitors share the same anchors and drill clock as a player.
// A visitor gets a short set and steps back down. A regular works at a
// station in a row of identical machines, leaving a spare of that kind.
export function memberSet(view,machine,random){
  const drills=stationFor(machine).drills;
  const unused=drills.filter(d=>!view.actors.some(p=>p.training?.drill===d));
  const choices=unused.length?unused:drills;
  const drill=choices[Math.floor(random()*choices.length)];
  const period=drill.period*(.93+.16*random());
  const mount=['weightBench','reformer','exerciseMat'].includes(machine.shape)?1.14:.72;
  const reps=Math.max(3,Math.round(6.6/period));
  return {view,machine,drill,period,load:drill.load,spot:trainingSpot(view.plan,machine),
    mount,duration:2*mount+period*reps,offset:random()*period*reps,phase:0,blend:0};
}

export function memberClock(a,time,remaining){
  const visiting=remaining!=null;
  const t=visiting?a.duration-remaining:time+a.offset;
  const u=visiting?Math.min(1,Math.max(0,Math.min(t,remaining)/a.mount)):1;
  const turns=Math.max(0,t-(visiting?a.mount:0))/a.period;
  a.blend=u*u*(3-2*u);
  a.round=Math.floor(turns);
  a.stage=u===1?'set':t<a.mount?'mount':'dismount';
  a.phase=u===1?turns-a.round:0;
}
