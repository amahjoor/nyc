import {roomLocal} from './room.js';
import {levelAt,deckName,onPlatform} from './garage-decks.js';
import {resetVehicleDynamics} from './vehicle-dynamics.js';

const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>t*t*(3-2*t);
const gateTime=.78;
const stopped=car=>!car || Math.hypot(car.speed||0,car.velocityX||0,car.velocityZ||0)<.36;

// The moving deck has a single position shared by the wheels, feet,
// landing shutters and cab lights. Closing precedes travel at either end.
export class GarageLift{
  constructor(plan){
    this.plan=plan;
    this.q=plan.lift;
    const {l,r,start}=this.q;
    this.gates=[{l,r,start:start-.054,end:start+.054}];
  }
  closed(y){
    return this.q.open<.95 || Math.abs(y-this.q.height)>1.85;
  }
  rider(sim){
    const t=this.q.trip;
    return !!t?.passenger && (t.car?sim.vehicle===t.car:t.passenger===sim.player && t.passenger.mode==='walk');
  }
  visit(sim){
    const p=sim.player,f=this.plan,q=this.q;
    const car=sim.vehicle;
    if(sim.room || sim.subway || sim.ending || p.move || p.reaction || sim.seat ||
      !car && (p.mode!=='walk' || p.grounded===false) || p.y<f.street-.4 || p.y>f.floor+f.ceiling)return;
    const {a,b}=roomLocal(f,p.x,p.z);
    if(a<q.l || a>q.r || b<q.start-(car?4.2:1.9) || b>q.end+.06 || b<0)return;
    const level=levelAt(f,p.y);
    if(q.attended)return {hint:'Lift in use by attendant'};
    if(q.trip)return {hint:'Lift   '+deckName(q.trip.from)+'  →  '+deckName(q.trip.to),inTransit:true};
    if(level!==q.level)return {hint:'E · Call vehicle lift to '+deckName(level),call:level};
    const gap=car?2.54:.39;
    if(b-q.start<gap || q.end-b<gap){
      const hint=b-q.start<gap?(car?'Pull all the way onto the lift':'Step into the lift'):'Move back from the end wall';
      return {hint};
    }
    if(!stopped(car))return {hint:'Stop to choose a floor'};
    return {hint:'E · Vehicle lift    '+deckName(level)+' / '+f.levels,select:level,car};
  }
  blocked(sim,car){
    const q=this.q;
    return sim.cars.some(other=>{
      if(other===car || Math.abs(other.y-(this.plan.floor+q.height))>2.3)return false;
      const {a,b}=roomLocal(this.plan,other.x,other.z);
      return a>q.l-1 && a<q.r+1 && b>q.start-2.33 && b<q.end+1.1;
    });
  }
  start(sim,to,passenger,car){
    const f=this.plan,q=this.q;
    if(q.trip || q.level===to || !Number.isInteger(to) || to<0 || to>=f.levels)return false;
    if(this.blocked(sim,car)){
      sim._say('Lift occupied. Move the car clear of the gate first.',3);
      return false;
    }
    if(car)resetVehicleDynamics(car);
    if(passenger)passenger.velocityX=passenger.velocityZ=0;
    q.trip={elapsed:0,from:q.level,to,passenger,car,duration:1.1+Math.abs(q.level-to)*f.rise/2.9};
    return true;
  }
  interact(sim,open){
    const v=this.visit(sim);
    if(v?.call!=null){this.start(sim,v.call,null,null);return true;}
    if(v?.select==null)return !!v?.inTransit;
    const rows=[];
    for(let i=this.plan.levels-1;i>=0;i--)if(i!==v.select){
      rows.push({name:deckName(i),note:i?'Parking':'Street · Exit',floor:i});
    }
    const available=()=>{
      const at=this.visit(sim);
      return at?.select===v.select && at.car===v.car;
    };
    const pick=row=>{if(available())this.start(sim,row.floor,sim.player,v.car);};
    if(open)open('Vehicle lift · '+deckName(v.select),rows,pick,{available,index:v.select?rows.length-1:0});
    else pick(rows.find(row=>row.floor===v.select+1)??rows.at(-1));
    return true;
  }
  step(sim,dt){
    const f=this.plan,q=this.q,t=q.trip;
    if(!t)return;
    const ride=this.rider(sim);
    const elapsed=t.elapsed+=dt;
    const progress=smooth(clamp((elapsed-gateTime)/t.duration));
    q.height=(t.from+(t.to-t.from)*progress)*f.rise;
    q.open=clamp(Math.max(1-elapsed/gateTime,(elapsed-gateTime-t.duration)/gateTime));
    if(!ride && t.car?.valetDriver)t.car.y=f.floor+q.height;
    if(ride){
      const p=sim.player,{a,b}=roomLocal(f,p.x,p.z);
      if(onPlatform(q,a,b)){
        p.y=f.floor+q.height;p.vy=0;p.grounded=true;
        if(t.car)t.car.y=p.y;
      }else t.passenger=null;
    }
    if(elapsed>=t.duration+2*gateTime){
      q.level=t.to;q.open=1;q.trip=null;
      if(ride)sim._say(deckName(q.level)+(q.level?' · Reverse off the lift':' · Street level'),2.4);
    }
  }
}
