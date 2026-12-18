// A call about somebody else must never enter the player's wanted system.
// Borrow people already on the beat. A radio report supplies a location,
// not a live pointer to a person several corners away.
import {carPoint,doorMotion,DOOR_TIME,localPoint} from './car-door.js';
import {clearDoor} from './door-clearance.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const level=(a,b)=>Math.abs((a.y??0)-(b.y??0))<2.8;
const point=({x,y,z})=>({x,y,z});

export class StreetPatrol {
  constructor(sim){
    this.sim=sim;
    this.police=sim.police;
    this.crew=[];
    this.seen=null;
    this.car=null;
    this.lookIn=0;
    this.routeIn=0;
    this.outOfSight=Infinity;
    this.report=null;
    this.braking=false;
    this.access=null;
  }

  get assigned(){return !!this.car || this.crew.length>0;}
  observes(unit,target,range,watching=false){
    const d=gap(unit,target);
    if(d>range || !level(unit,target))return false;
    if(!watching && d>6){
      const a=unit.angle??unit.heading;
      if((target.x-unit.x)*Math.sin(a)+(target.z-unit.z)*Math.cos(a)<.18*d)return false;
    }
    return this.sim._hasSight(unit,target);
  }
  available(car){
    return this.police._available(car) && !car._crewOut && !car.parked && !car.slumped &&
      car.unit!=='esu' && !car.driverEjected && !!car._edge;
  }
  send(car){
    this.car=car;
    this.routeIn=0;
    this.braking=false;
    car._route=[];
  }
  dispatch(to){
    const sim=this.sim;
    let best=null,cost=380,routes;
    for(const car of sim.cars){
      const d=gap(car,to);
      if(d>=cost || !this.available(car))continue;
      let drive=d;
      if(d>19 || !level(car,to)){
        routes??=sim._patrolRoutes(to);
        const route=routes.plan(car,cost);
        if(!route)continue;
        drive=Math.max(d,route.meters);
      }
      if(drive<cost){best=car;cost=drive;}
    }
    if(best)this.send(best);
  }
  // A foot patrol can see a robbery without a call. Once a witness has
  // finished reporting it, a passing unit also knows who to look for.
  scan(dt,suspect,incident){
    this.outOfSight+=dt;
    this.crew=this.crew.filter(o=>this.police.officers.includes(o) && !o.dead && !o.reaction);
    if(this.car && (!this.sim.cars.includes(this.car) || !this.police._available(this.car)))this.releaseCar();
    this.lookIn-=dt;
    if(this.lookIn>0)return;
    this.lookIn=.23;
    if(!this.crew.length){
      const post=this.police.fieldOfficers.find(o=>o.post && o.post.post!=='case' &&
        o.post.unit?.activity!=='boat' && !o.ride && !o.reaction && !o.dead && !o.gone &&
        (incident || this.report) && this.observes(o,suspect,23));
      if(post)this.crew.push(this.police._respondFromPost(post));
    }
    if(!this.car && (incident || this.report)){
      const passing=this.sim.cars.find(c=>this.available(c) && this.observes(c,suspect,26));
      if(passing)this.send(passing);
    }
    if(this.crew.some(o=>!o.exiting && this.observes(o,suspect,36,true)) ||
        this.car && !this.car._crewOut && this.observes(this.car,suspect,32,!!this.seen)){
      this.seen=point(suspect);
      this.outOfSight=0;
    }
    if(!this.car && (this.report || this.seen))this.dispatch(this.seen||this.report);
  }
  drive(car,dt){
    const goal=this.seen || this.report;
    if(!goal)return false;
    const distance=gap(car,goal);
    if(distance>31)this.braking=false;
    if(distance<18 && level(car,goal))this.braking=true;
    if(this.braking){
      car._sceneBrake=true;
      if(Math.abs(car.speed)>.48)return false;
      if(this.police._dismount(car)){
        this.crew.push(...this.police.officers.filter(o=>o.carId===car.id));
        return true;
      }
      return false;
    }
    if((this.routeIn-=dt)<=0){
      this.routeIn=1.35;
      const routes=this.sim._patrolRoutes(goal);
      if(routes.plan(car,480))car._route=routes.route(car);
    }
    return false;
  }
  nearest(suspect){
    let officer=null,reach=Infinity;
    for(const o of this.crew){
      const d=gap(o,suspect);
      if(!o.exiting && d<reach && this.observes(o,suspect,36,true)){officer=o;reach=d;}
    }
    return officer;
  }

  // Approach the nearer clear rear door. Both the swing and the path of
  // the hips through the frame are tested against the current street.
  rearDoor(suspect){
    const car=this.car;
    if(!car?._crewOut || car.crewDoors || car.doorOpen)return null;
    const side=localPoint(car,suspect).x>=0?1:-1;
    for(const s of [side,-side]){
      const frame=clearDoor(this.sim,car,s,s,-.76);
      if(frame?.rear)return {frame,...carPoint(car,frame.standX,frame.standZ)};
    }
    return null;
  }
  load(suspect,door){
    const car=this.car;
    const frame=clearDoor(this.sim,car,door.frame.side,door.frame.side,-.76);
    if(!frame?.rear || gap(suspect,carPoint(car,frame.standX,frame.standZ))>.44)return false;
    frame.start=localPoint(car,suspect);
    frame.angle=suspect.heading-car.angle;
    this.access={kind:'door',t:0,T:DOOR_TIME.door,access:frame,floor:suspect.y};
    car.doorSide=frame.side;
    car.doorRear=true;
    return true;
  }
  board(suspect,dt){
    const {access:move,car}=this;
    move.t=Math.min(move.T,move.t+dt);
    const m=doorMotion(move);
    // Traffic resets a closed rear latch every step while the player is away.
    car.doorRear=true;
    car.doorOpen=m.open;
    Object.assign(suspect,carPoint(car,m.x,m.z));
    suspect.heading=car.angle+m.yaw;
    suspect.y=move.floor+((car.y??move.floor)+move.access.cabin.y-move.floor)*m.seat;
    suspect.streetRole.clip=m.slide>.4?'sit':'cuffed';
    return move.t>=move.T;
  }
  releaseCar(){
    const car=this.car;
    if(car && !car.controlled && !car.onlineDriver){
      if(this.access){car.doorOpen=0;car.doorRear=false;}
      if(!this.police.stars){car.siren=false;car._sceneBrake=false;car._route=[];}
    }
    this.car=null;
    this.access=null;
  }
  close(){
    this.releaseCar();
    for(const o of this.crew){o.cuffing=false;o.footRoute=null;}
    this.crew.length=0;
  }
}
