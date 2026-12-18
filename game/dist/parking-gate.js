import {roomLocal} from './room.js';
import {deckName,levelAt} from './garage-decks.js';
import {parkingFee} from './parking-plan.js';
import {formatMoney,payFor} from './money.js';
import {plateFor} from './license-plates.js';

const valid=(t,time)=>Number.isFinite(t?.paidUntil) && t.paidUntil>=time;
const speed=car=>Math.max(Math.abs(car.speed||0),Math.hypot(car.velocityX||0,car.velocityZ||0));
const amount=(plan,ticket,time)=>parkingFee(plan.rates,time-ticket.entered);
const ticketOf=(plan,car)=>car?.parkingTicket?.site===plan.id?car.parkingTicket:null;
const clamp=v=>Math.max(0,Math.min(1,v));

export function savedTicket(t){
  if(!t || typeof t.site!=='string' || t.site.length>128 || !Number.isFinite(t.entered) || t.entered<0)return;
  const saved={site:t.site,entered:t.entered};
  if(typeof t.name==='string')saved.name=t.name.slice(0,100);
  if(typeof t.bay==='string' && /^(?:[AB]\d{2}|P(?:[1-9]|10)-\d{2})$/.test(t.bay))saved.bay=t.bay;
  if(Number.isFinite(t.paidUntil) && t.paidUntil>=t.entered)saved.paidUntil=t.paidUntil;
  if(Number.isInteger(t.level) && t.level>0 && t.level<10)saved.level=t.level;
  if(t.valet==='parked' || t.valet==='claimed')saved.valet=t.valet;
  if(t.reported===true)saved.reported=true;
  return saved;
}

// The ticket travels with the vehicle, including when the driver gets
// out. There is one entry beam and a separate exit reader on the island.
export class ParkingGate {
  constructor(plan){
    this.plan=plan;
    this.open=0;
    this.broken=0;
    this.time=0;
  }
  step(sim,car,dt,minutes){
    const f=this.plan;
    this.time=minutes;
    this.broken=Math.max(0,this.broken-dt);
    let raise=false;
    if(car && Math.abs(car.x-f.x)<f.width+f.depth+10 && Math.abs(car.z-f.z)<f.width+f.depth+10){
      const {a,b}=roomLocal(f,car.x,car.z);
      const level=levelAt(f,car.y);
      if(level>0){
        this.markBay(ticketOf(f,car),car,a,b,level);
        this.open=clamp(this.open-1.42*dt);
        return;
      }
      const lane=a>=f.left-.35 && a<=f.right+.35;
      const close=lane && b> -7 && b<f.gateAt+2.55;
      const atGate=lane && b>=f.gateAt-2.65 && b<=f.gateAt+2.65;
      const ticket=ticketOf(f,car);
      if(!ticket){
        raise=close;
        if(b>=f.gateAt+2.55 && b<f.depth && a>=f.lo && a<=f.hi && (b>=f.joint || lane) &&
            Math.abs((car.y??f.floor)-f.floor)<2.3){
          car.parkingTicket={site:f.id,entered:minutes,name:f.place.name};
          sim._say('Ticket · '+plateFor(car).text+'    '+formatMoney(f.rates[0])+' first hour · Pay on exit',4);
        }
      }else{
        this.markBay(ticket,car,a,b,level);
        const paid=valid(ticket,minutes);
        raise=paid && lane && b<f.gateAt+7.2;
        // An arm must not close on an axle if the exit grace period
        // expires or the driver stops under it before reaching the street.
        if(atGate && this.open>.77 && b<f.gateAt+2.36 && Number.isFinite(ticket.paidUntil)){
          raise=true;
          if(!paid)ticket.paidUntil=minutes+1;
        }
        const outward=(car.velocityX||0)*f.nx+(car.velocityZ||0)*f.nz;
        if(!paid && !this.broken && atGate && outward>4.35 && b<=f.gateAt+2.54){
          this.broken=27;
          this.report(sim,car);
        }
        if(b<f.gateAt-2.55){
          if(!paid && !ticket.reported)this.report(sim,car);
          delete car.parkingTicket;
          if(paid)sim._say('Paid · Drive safe.',2);
        }
      }
    }
    this.open=this.broken?1:clamp(this.open+(raise?1.74:-1.42)*dt);
  }
  markBay(ticket,car,a,b,level){
    if(!ticket)return;
    if(level>0)ticket.level=level;
    else delete ticket.level;
    if(speed(car)>=.42){delete ticket.bay;return;}
    const space=this.plan.spaces.find(s=>(s.level??0)===level && Math.abs(a-s.a)<s.along/2 && Math.abs(b-s.b)<s.deep/2);
    if(space)ticket.bay=space.label;
    else delete ticket.bay;
  }
  report(sim,car){
    if(car.parkingTicket.reported)return;
    car.parkingTicket.reported=true;
    const {x,z,street:y}=this.plan;
    sim.offence('theft',{x,y,z,witnessReport:true,message:'The garage camera reported an unpaid exit · '+plateFor(car).text});
  }
  // A car can break a lowered arm. Foot traffic walks past the reader.
  blocks(actor){return this.open<.72 && actor?.controlled && !this.broken;}

  visit(sim){
    const f=this.plan,p=sim.player;
    if(p.move || p.reaction || sim.ending || sim.room || sim.subway || sim.seat ||
      p.y<f.street-1 || p.y>f.floor+f.ceiling)return;
    const {a,b}=roomLocal(f,p.x,p.z);
    let car=sim.vehicle;
    const level=levelAt(f,p.y);
    if(level){
      if(b<f.joint && (a<f.left || a>f.right))return;
      if(b<=0 || b>f.depth || a<f.lo || a>f.hi)return;
      const ticket=ticketOf(f,car);
      const way=f.lift?'Vehicle lift to P1':'Down ramp to exit';
      if(ticket?.bay && speed(car)<.42)return {hint:ticket.bay+'   ·   F to park'};
      return {hint:deckName(level)+' of '+f.levels+'    '+way};
    }
    if(car){
      if(b< -9 || b>f.depth || a<f.lo-.2 || a>f.hi+.2 || (b<Math.max(f.joint,0) && (a<f.left-.7 || a>f.right+.7)))return;
      const ticket=ticketOf(f,car);
      if(!ticket)return {hint:'P  ·  '+formatMoney(f.rates[0])+' first hour    '+formatMoney(f.rates[4])+' daily max    Enter slowly'};
      if(ticket.reported)return {hint:'Unpaid exit reported'};
      if(valid(ticket,this.time))return {hint:'Paid  ·  Exit through the raised gate'};
      if(a<f.left || a>f.right || b>f.gateAt+6.8)return {hint:'F · Leave car     Pay at the exit reader'};
      if(speed(car)>.62)return {hint:'Stop to pay  ·  '+formatMoney(amount(f,ticket,this.time))};
    }else{
      if(p.mode!=='walk' || Math.hypot(a-f.arm,b-f.gateAt)>2.25)return;
      let cleared;
      for(const other of sim.cars){
        const t=ticketOf(f,other);
        if(!t || t.valet || t.reported || other.controlled)continue;
        if(valid(t,this.time)){cleared=other;continue;}
        if(!car || t.entered>car.parkingTicket.entered)car=other;
      }
      if(!car && cleared)return {hint:plateFor(cleared).text+' paid    Walk to car · F to drive'};
      if(!car)return {hint:'P  ·  '+formatMoney(f.rates[0])+' first hour    '+formatMoney(f.rates[4])+' daily max'};
    }
    const price=amount(f,car.parkingTicket,this.time);
    return {car,price,hint:'E · Pay '+formatMoney(price)+'    '+plateFor(car).text};
  }
  pay(sim){
    const v=this.visit(sim);
    if(!v?.car)return false;
    if(!payFor(sim,v.price,'Parking · '+this.plan.place.name)){
      sim._say('Parking costs '+formatMoney(v.price)+'. '+(sim.vehicle?'Press F and walk out beside the gate.':'Come back to pay when you have enough.'),5);
      return true;
    }
    v.car.parkingTicket.paidUntil=this.time+20;
    sim._say('Parking paid · '+formatMoney(v.price)+'    Exit within 20 city minutes.',4);
    return true;
  }
}
