import {roomLocal,roomPoint} from './room.js';
import {parkingHeight,parkingFee} from './parking-plan.js';
import {formatMoney,payFor} from './money.js';
import {plateFor} from './license-plates.js';
import {resetVehicleDynamics,vehicleTravelSpeed} from './vehicle-dynamics.js';
import {carPoint,localPoint,doorMotion,DOOR_TIME} from './car-door.js';
import {clearDoor} from './door-clearance.js';

const clamp=(x,l,r)=>Math.max(l,Math.min(r,x));
const point=(f,a,b)=>{
  const [x,z]=roomPoint(f,a,b);
  return {x,z};
};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const local=(f,p)=>roomLocal(f,p.x,p.z);
const bearing=f=>Math.atan2(-f.nx+f.tx*(f.skew||0),-f.nz+f.tz*(f.skew||0));
const delta=t=>Math.atan2(Math.sin(t),Math.cos(t));
const broken=c=>c.destroyed || c.flood || c.burningSince!=null || c.slumped;
const unavailable=c=>broken(c) || c.type==='police' || c.hired || c.chauffeured ||
  c.onlineDriver || c.onlineRide;

// The attendant handles one live claim at a time, including the ride to
// the tandem bay and the walk back. Nobody swaps the customer's car for
// a display model. The claim and its receipt travel on the entry ticket.
export class GarageValet {
  constructor(plan,gate,lift){
    this.f=plan;
    this.gate=gate;
    this.lift=lift;
    this.home=point(plan,plan.left+.58,3.53);
    const q=plan.lift;
    if(q){
      this.platform=(q.start+q.end)*.5;
      this.mid=(q.l+q.r)*.5;
    }
    this.bay=q?Math.min(q.start-3.38,Math.max(5.34,q.start-7.55)):plan.depth-2.98;
    this.actor={...this.home,y:parkingHeight(plan,3.53),id:'valet:'+plan.id,
      heading:Math.atan2(plan.nx,plan.nz),clip:'idle',speed:0,time:0,phase:0,stride:0};
    this.phase='desk';
  }
  visit(sim){
    const f=this.f,p=sim.player,car=sim.vehicle;
    if(sim.ending || sim.room || sim.seat || sim.subway || p.move || p.reaction ||
      p.y<f.street-.5 || p.y>f.floor+1.5)return;
    const {a,b}=local(f,p);
    if(car){
      const t=car.parkingTicket;
      if(this.phase!=='desk' || p.mode!=='drive' || t?.site!==f.id || t.paidUntil>=this.gate.time ||
         unavailable(car) || sim.onlineSeats?.(car)?.length || t.reported || b<4.26 || b>Math.min(7.9,(f.lift?.start??f.depth)-2.64) ||
         Math.abs(a-f.lane)>.98 || Math.abs(delta(car.angle-bearing(f)))>.47)return;
      if(vehicleTravelSpeed(car)>.36)return {hint:'Stop here for valet service'};
      return {hint:'E · Hand over keys    F · Park yourself',valet:'offer',car};
    }
    if(p.mode!=='walk' || Math.hypot(a-f.arm,b-f.gateAt)>2.65 && distance(p,this.home)>1.94)return;
    const claim=this.car?.parkingTicket;
    if(!claim)return;
    if(claim.valet==='claimed')return {hint:'Retrieving '+plateFor(this.car).text+'    Keep the lane clear'};
    const price=parkingFee(f.rates,this.gate.time-claim.entered);
    return {hint:'E · Claim '+plateFor(this.car).text+'    '+formatMoney(price),car:this.car,valet:'claim',price};
  }
  interact(sim,open){
    const v=this.visit(sim);
    if(!v?.valet)return false;
    const claim=v.valet==='claim',car=v.car;
    const title=(claim?'Claim':'Valet')+' · '+plateFor(car).text;
    const rows=claim?[{name:'Bring my car around',note:formatMoney(v.price)},{name:'Leave it here'}]:
      [{name:'Hand over keys',note:formatMoney(this.f.rates[0])+' first hour · Pay on return'},
        {name:'Park it myself'},{name:'Pay and leave',note:formatMoney(this.gate.visit(sim)?.price??this.f.rates[0])}];
    const available=()=>{
      const current=this.visit(sim);
      return current?.valet===v.valet && current.car===car && current.price===v.price;
    };
    const pick=row=>{
      if(!available())return;
      if(row===rows[0]){
        if(claim){
          if(!payFor(sim,v.price,'Valet · '+this.f.place.name)){
            sim._say('Come back with '+formatMoney(v.price)+' to claim your car.',4);
            return;
          }
          car.parkingTicket.valet='claimed';
          sim._say('Paid '+formatMoney(v.price)+' · Wait beside the reader while I get your car.',4);
        }else this.accept(sim,car);
      }else if(row===rows[2])this.gate.pay(sim);
    };
    if(open)open(title,rows,pick,{available});
    else pick(rows[0]);
    return true;
  }
  accept(sim,car){
    if(this.lift && (this.f.lift.trip || this.lift.blocked(sim,car))){
      sim._say('The car lift is occupied. Give it a minute.',3);
      return;
    }
    if(!sim.interact() || sim.player.mode!=='walk')return;
    this.car=car;
    this.ticket=car.parkingTicket;
    this.ticket.valet='parked';
    this.phase='handoff';
    this.reserve(true);
    sim._say('Got your keys. Come to the reader by the gate when you’re ready.',4);
  }
  reserve(active){
    if(this.lift)this.f.lift.attended=active;
  }
  // Site streaming may replace a facade or discard a distant garage.
  // An unattended claim resumes in the same garage, never at the kerb.
  restore(car){
    if(this.car===car)return true;
    if(this.car || !car.parkingTicket?.valet || broken(car))return false;
    this.car=car;
    this.ticket=car.parkingTicket;
    Object.assign(car,point(this.f,this.f.lane,this.bay),{angle:bearing(this.f),parked:true});
    resetVehicleDynamics(car);
    this.store();
    this.phase='waiting';
    return true;
  }
  store(){
    const f=this.f,car=this.car;
    if(this.lift)this.ticket.level=1;
    car.y=this.lift?f.floor+f.rise:parkingHeight(f,this.bay);
    delete car.valetDriver;
    delete this.ticket.bay;
    car.doorOpen=0;
  }
  unlock(paid){
    const car=this.car;
    if(car){
      if(paid)this.ticket.paidUntil=this.gate.time+20;
      delete this.ticket.valet;
      delete car.valetDriver;
      if(!car.onlineDriver && !car.controlled){
        car.doorOpen=0;
        resetVehicleDynamics(car);
      }
    }
    this.reserve(false);
    this.car=this.ticket=this.actor.boarding=null;
    this.actor.inCar=false;
    this.returning=this.upstairs=false;
    this.phase='desk';
  }
  detach(){
    if(!this.car)return;
    const f=this.f;
    if(f.lift?.attended){
      const q=f.lift;
      q.trip=null;q.open=1;q.level=q.height=0;
      this.reserve(false);
    }
    resetVehicleDynamics(this.car);
    Object.assign(this.car,point(f,f.lane,this.bay),{angle:bearing(f)});
    this.store();
  }
  walk(target,dt,brisk=false){
    const a=this.actor,d=distance(a,target);
    if(d<.048)return true;
    const pace=brisk && d>2.4?3.18:1.82;
    const step=Math.min(d,dt*pace);
    a.heading+=clamp(delta(Math.atan2(target.x-a.x,target.z-a.z)-a.heading),-8*dt,8*dt);
    a.x+=(target.x-a.x)*step/d;
    a.z+=(target.z-a.z)*step/d;
    a.phase+=step*4.5;
    a.clip=pace>2?'jog':'walk';a.speed=pace;a.stride=1;
    a.y=this.upstairs?this.f.floor+this.f.rise:parkingHeight(this.f,local(this.f,a).b);
    return false;
  }
  // Walk past the corner of the body before turning in to the latch.
  // In a narrow bay the passenger side can be the only usable door.
  door(sim,exit,dt){
    const a=this.actor,c=this.car;
    let m=a.boarding;
    if(!m){
      const side=localPoint(c,a).x>0?1:-1;
      const first=exit?(this.returning || !this.lift?-1:1):side;
      const frame=clearDoor(sim,c,first) || clearDoor(sim,c,-first);
      if(!frame)return false;
      const at=carPoint(c,frame.standX,frame.standZ);
      const pos=localPoint(c,a);
      if(!exit){
        if(frame.side*pos.x<1.23){
          if(!this.walk(carPoint(c,frame.side*1.42,Math.sign(pos.z||1)*2.99),dt))return false;
        }
        if(!this.walk(at,dt))return false;
      }
      frame.start=localPoint(c,a);
      frame.end={x:frame.standX,z:frame.standZ};
      frame.exit=exit;
      frame.angle=exit?-frame.side*.9:a.heading-c.angle;
      const kind=exit?'getOut':'door';
      m=a.boarding={kind,t:0,T:DOOR_TIME[kind]+frame.cross,access:frame,car:c.id};
      a.inCar=false;
      delete c.valetDriver;
      c.doorSide=frame.side;
    }
    m.t=Math.min(m.t+dt,m.T);
    const pose=m.access.motion=doorMotion(m);
    c.doorRear=false;c.doorOpen=pose.open;c.doorHold=.22;
    Object.assign(a,carPoint(c,pose.x,pose.z));
    a.y=c.y;a.heading=c.angle+pose.yaw;
    a.clip=pose.slide>.43?'sit':'idle';
    if(m.t<m.T)return false;
    if(!exit){a.inCar=true;c.valetDriver=a;}
    a.boarding=null;
    return true;
  }
  wait(sim){
    if(!(this.waitUntil>sim.elapsed)){
      sim._say('Valet · Please keep the lane and lift clear.',3);
      this.waitUntil=sim.elapsed+6;
    }
  }
  // A rolling stop at each landing. Look along the direction of travel
  // even in reverse, and leave the driver a path around the rear bumper.
  drive(sim,to,dt){
    const f=this.f,c=this.car;
    const {a,b}=local(f,c);
    const goal=f.lift && to===this.platform?this.mid:f.lane;
    const left=Math.abs(to-b),sign=Math.sign(to-b);
    if(left<.008){
      resetVehicleDynamics(c);
      return true;
    }
    const pace=Math.min(sign<0?3.25:4.5,Math.abs(c.speed)+dt*2.55,Math.sqrt(5*left));
    const blocked=(o,width,length)=>{
      if(o===c || Math.abs(o.y-c.y)>2.1 || distance(c,o)>9.3)return false;
      const at=localPoint(c,o);
      return Math.abs(at.x)<width && at.z*sign>0 && at.z*sign<length+Math.min(left,pace*pace/6);
    };
    if(blocked(sim.player,1.31,2.98) || sim.onlineBodies?.some(p=>blocked(p,1.31,2.98)) ||
       sim.cars.some(car=>blocked(car,1.97,5))){
      resetVehicleDynamics(c);
      c.braking=true;
      this.wait(sim);
      return false;
    }
    const travel=Math.min(left,pace*dt/Math.hypot(1,f.skew||0));
    const bend=(goal-a)/Math.max(left*.48,.42);
    const theta=bearing(f)+clamp(Math.atan(bend*sign),-.24,.24)*Math.min(1,left*.75);
    c.angle+=clamp(delta(theta-c.angle),-dt*.78,dt*.78);
    const end=b+travel*sign;
    Object.assign(c,point(f,a+clamp(bend*travel,-Math.abs(goal-a),Math.abs(goal-a)),end));
    c.y=this.upstairs?f.floor+f.rise:parkingHeight(f,end);
    resetVehicleDynamics(c,pace*sign);
    c.reversing=sign<0;
    c.braking=left<1.35;
    return false;
  }
  ride(sim,to,aboard){
    const f=this.f,q=f.lift;
    if(!q.trip && q.level===to)return true;
    if(!q.trip){
      const {a,b}=local(f,sim.player);
      if((a>q.l-.25 && a<q.r+.25 && b>=q.start-.46 && b<=q.end+.3 &&
        Math.abs(sim.player.y-f.floor-q.height)<2.2) || this.lift.blocked(sim,this.car)){
        this.wait(sim);return false;
      }
      this.lift.start(sim,to,null,aboard?this.car:null);
    }
    if(!aboard && this.phase==='footLift')this.actor.y=f.floor+q.height;
    return false;
  }
  step(sim,dt){
    const a=this.actor,c=this.car,f=this.f;
    a.time+=dt;a.clip='idle';a.stride=a.speed=0;
    if(!c){
      if(this.phase==='back'){
        if(this.walk(this.home,dt))this.phase='desk';
        return;
      }
      const p=sim.player;
      if(distance(p,a)<8)a.heading+=clamp(delta(Math.atan2(p.x-a.x,p.z-a.z)-a.heading),-3*dt,3*dt);
      return;
    }
    if(c.parkingTicket!==this.ticket || c.controlled || broken(c) || !sim.cars.includes(c)){
      this.unlock(this.ticket.valet==='claimed');
      return;
    }
    const q=f.lift;
    // If the customer changes their mind before we get out, don't walk
    // the full length of the garage twice just to fetch the same keys.
    if(!this.returning && this.ticket.valet==='claimed'){
      if(this.phase==='park' && this.upstairs){
        this.phase='approach';this.returning=true;
      }else if(this.phase==='alongside' || this.phase==='walking' || this.phase==='back'){
        this.phase=this.upstairs || !q?'boarding':'call';this.returning=true;
      }
    }
    switch(this.phase){
      case 'handoff':
        if(sim.player.move?.car===c.id)return;
        if(q && !this.ride(sim,0,false))return;
        this.phase='boarding';
        break;
      case 'boarding':
        if(this.door(sim,false,dt))this.phase=q?'approach':'park';
        break;
      case 'approach':
        if(this.drive(sim,this.platform,dt))this.phase='ride';
        break;
      case 'ride':
        if(this.ride(sim,this.returning?0:1,true)){
          this.upstairs=!this.returning;
          this.phase='park';
          if(this.upstairs)this.ticket.level=1;
          else delete this.ticket.level;
        }
        break;
      case 'park':
        if(this.drive(sim,this.returning?5.35:this.bay,dt))this.phase='stepOut';
        break;
      case 'stepOut':
        if(!this.door(sim,true,dt))return;
        if(this.returning){
          this.unlock(true);
          this.phase='back';
          sim._say('Here are your keys · F to drive. Exit within 20 city minutes.',4);
        }else{
          this.store();
          this.phase=q?'alongside':'back';
        }
        break;
      case 'alongside':{
        const side=localPoint(c,a).x>0?1:-1;
        if(this.walk(carPoint(c,side*1.44,3.16),dt))this.phase='walking';
        break;
      }
      case 'walking':
        if(!this.upstairs && local(f,a).b<5.57 && !this.walk(point(f,f.lane,5.72),dt))break;
        if(this.walk(point(f,this.mid,this.platform),dt,true))this.phase='footLift';
        break;
      case 'footLift':
        if(this.ride(sim,this.returning?1:0,false)){
          this.upstairs=this.returning;
          this.phase=this.returning?'boarding':'back';
        }
        break;
      case 'back':
        if(q && local(f,a).b>5.83 && !this.walk(point(f,f.lane,5.72),dt,true))break;
        if(this.walk(this.home,dt)){
          this.reserve(false);
          this.phase=c?'waiting':'desk';
        }
        break;
      case 'waiting':
        if(this.ticket.valet!=='claimed')return;
        if(q && q.trip)return;
        this.returning=true;
        this.reserve(true);
        this.phase=q?'call':'boarding';
        break;
      case 'call':
        if(this.ride(sim,0,false))this.phase='walking';
        break;
    }
  }
}
