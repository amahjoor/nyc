import { dress, KIT, seeded } from './crowd.js';
import { BUS_DOOR_SECONDS, BUS_FLOOR, BUS_FRONT_DOOR, BUS_REAR_DOOR, BUS_HALF_WIDTH, busClock } from './passenger-bus.js';
import { BUS_SEATS } from './bus-layout.js';
import { localPoint, worldPoint, turnBetween } from './subway-space.js';

const AISLE=.02, WALK_PACE=2.15;
const SEATS=[[.93,3.2],[-.93,1.82],[.93,1.82],[-.93,1.13],[.93,-.25],[.93,-.94],[.93,-2.33],[-.93,-3.02]]
  .map(([x,z])=>BUS_SEATS.find(seat=>seat.x===x && seat.z===z));
const CHAIR_STEP=.469,TURN=.509,LOWER=.772,RISE=.68;
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t);
const standX=seat=>Math.sign(seat.x)*CHAIR_STEP;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const walkingTime=(from,path)=>path.reduce((sum,p,i)=>sum+distance(p,path[i-1]||from),0)/WALK_PACE;

export function createBusRiders(bus, seed) {
  const look={...dress('office',seeded(seed)),top:0x91abc8,bottom:0x123c72};
  look.kit&=~(KIT.bag|KIT.backpack);
  const driver={look,clip:'drive',sitting:true,time:0,drivingBus:bus,onTransport:true};
  const riders=[];
  const {pattern,base}=bus.service;
  const exits=bus.stops.map((_,i)=>i).filter(i=>!pattern.noExit.has(i));
  let queue=null, transfer=null, activeCrowd=null;

  function releaseQueue(){
    if(queue?.person)activeCrowd.releaseBusWait(queue.person);
    if(queue?.late)activeCrowd.releaseBusWait(queue.late);
    queue=null;
  }

  function finishTransfer(completed){
    const rider=transfer;
    transfer=null;
    if(!rider.exiting && (completed || rider.x>=-BUS_HALF_WIDTH)){
      rider.sat=driver.time;
      rider.arrivalHeading=rider.heading;
      Object.assign(rider,{x:standX(rider.seat),y:BUS_FLOOR,z:rider.seat.z});
    }else{
      riders.splice(riders.indexOf(rider),1);
      activeCrowd.leaveBus(rider.person,rider.sidewalk,rider.frame.angle);
    }
  }

  function walkThroughDoor(dt){
    const rider=transfer;
    // Unfold the knees before stepping into the aisle. Only the
    // remainder of a long frame can be spent on the walk to the door.
    if(rider.exiting){
      const walking=driver.time-rider.rose-RISE;
      if(walking<=0)return;
      if(walking<=dt+1e-6)rider.x=standX(rider.seat);
      dt=Math.min(dt,walking);
    }
    let budget=WALK_PACE*dt;
    while(budget>0 && rider.path.length){
      const point=rider.path[0], gap=distance(rider,point);
      if(gap>.001){
        const target=Math.atan2(point.x-rider.x,point.z-rider.z);
        rider.heading+=turnBetween(rider.heading,target)*Math.min(1,dt*10);
      }
      rider.figure.phase+=Math.min(budget,gap)*4.53;
      if(gap>budget){
        const t=budget/gap;
        for(const axis of ['x','y','z'])rider[axis]+=(point[axis]-rider[axis])*t;
        return;
      }
      Object.assign(rider,point);rider.path.shift();budget-=gap;
    }
    if(!rider.path.length)finishTransfer(true);
  }

  function startExit(rider,crowd,now){
    const frame=bus.frame;
    for(const z of [BUS_REAR_DOOR,BUS_FRONT_DOOR]){
      const sidewalk=crowd.busSidewalk(worldPoint(frame,-2.12,0,z),frame.angle);
      if(!sidewalk)continue;
      const outside={...localPoint(frame,sidewalk),y:sidewalk.y-frame.y};
      const path=[{x:AISLE,y:BUS_FLOOR,z:rider.z},{x:AISLE,y:BUS_FLOOR,z},
        {x:-BUS_HALF_WIDTH+.16,y:BUS_FLOOR,z},{x:-BUS_HALF_WIDTH-.16,y:outside.y,z},outside];
      if(now+walkingTime(rider,path)+RISE+.75>bus.departures[bus.index] && bus.index!==bus.stops.length-1)continue;
      Object.assign(rider,{sidewalk,frame,path,exiting:true,call:bus.index,rose:driver.time});
      rider.chair.leaving=true;
      transfer=rider;
      return true;
    }
    return false;
  }

  function startBoarding(now,crowd,late,occupied){
    const seat=SEATS.find(seat=>seat!==occupied && !riders.some(rider=>rider.seat===seat));
    const person=late?queue.late:queue.person;
    if(!seat || !person)return;
    const point=late?queue.latePoint:queue.point,frame=bus.frame,z=BUS_FRONT_DOOR;
    const start={...localPoint(frame,person),y:person.y-frame.y};
    if(start.x>-BUS_HALF_WIDTH || Math.abs(start.y)>.8)return;
    const path=[{x:-BUS_HALF_WIDTH-.20,y:start.y,z},{x:-BUS_HALF_WIDTH+.16,y:BUS_FLOOR,z},
      {x:AISLE,y:BUS_FLOOR,z},{x:AISLE,y:BUS_FLOOR,z:seat.z},{x:standX(seat),y:BUS_FLOOR,z:seat.z}];
    const deadline=bus.departures[bus.index]-(late?BUS_DOOR_SECONDS:.85);
    const boardingPath=late?path.slice(0,2):path;
    if(now+walkingTime(start,boardingPath)>=deadline || !crowd.boardBus(person,point))return;
    const firstExit=exits.findIndex(i=>i>bus.index);
    const exit=exits[Math.min(exits.length-1,firstExit+1+((seed+bus.index+riders.length) & 1))];
    // Keep the rider's own clock and identity while the bus turns.
    // World coordinates are unsuitable as a phase for idle breathing.
    const figure={look:person.look,contactActor:person,onTransport:true,
      busTrip:{age:0,remaining:Infinity},phase:person.phase||0,idlePhase:(person.phase||0)%2.43};
    const chair={seatKind:seat.seatKind,seatHeight:seat.seatHeight};
    const rider={person,figure,chair,...start,seat,exit,heading:person.heading-frame.angle,sidewalk:point,frame,path,call:bus.index};
    if(late)queue.late=null;
    else {queue.person=null;queue.boarded=(queue.boarded||0)+1;}
    riders.push(rider);transfer=rider;
  }

  function seatPassenger(rider,now){
    const {figure,chair,seat,exiting}=rider;
    const elapsed=driver.time-rider.sat;
    const trip=figure.busTrip;
    trip.age=elapsed-TURN*.86-LOWER;
    trip.remaining=bus.arrivals[rider.exit]-now;
    trip.scheduled??=trip.age+trip.remaining;
    chair.leaving=!!exiting;
    chair.weight=exiting?1-ease((driver.time-rider.rose)/RISE):ease((elapsed-TURN*.86)/LOWER);
    const turn=ease(elapsed/TURN);
    rider.heading=rider.arrivalHeading+turnBetween(rider.arrivalHeading,seat.heading)*turn;
    const step=standX(seat);
    rider.x=step+(seat.x-step)*chair.weight;
    figure.sitting=chair.weight>0;
    figure.seat=figure.sitting?chair:null;
  }

  return {
    driver,
    available(seat){
      if(transfer && Math.abs(transfer.z-seat.z)<.58)return false;
      return !riders.some(rider=>rider.seat===seat);
    },
    update(clock,dt,crowd,occupied){
      if(activeCrowd!==crowd){this.reset();activeCrowd=crowd;}
      driver.time+=dt;
      if(!crowd || !dt)return;
      const now=busClock(clock,base);
      if(transfer && !crowd.roleHurt(transfer.person)){
        const stillAtStop=transfer.call===bus.index && bus.docked;
        const inside=transfer.x>=-BUS_HALF_WIDTH;
        if(transfer.exiting ? !stillAtStop : !inside && (!stillAtStop || now>=bus.departures[transfer.call]-BUS_DOOR_SECONDS)){
          finishTransfer(false);
        }else walkThroughDoor(dt);
      }
      for(const rider of riders){
        if(rider.sat!=null && (!rider.exiting || driver.time-rider.rose<=RISE)){
          seatPassenger(rider,now);
        }else{
          rider.figure.sitting=false;
          rider.figure.seat=null;
        }
      }
      const next=bus.docked || now<bus.arrivals[bus.index]?bus.index:bus.index+1;
      const untilDeparture=bus.departures[next]-now;
      const canQueue=next<exits.at(-1) && !pattern.noBoard.has(next) && now>=bus.arrivals[next]-16 && untilDeparture>BUS_DOOR_SECONDS;
      if(queue && (queue.index!==next || !canQueue))releaseQueue();
      if(canQueue){
        queue??={index:next,nextScan:now};
        if(queue.person && (untilDeparture<=2 || !crowd.people.includes(queue.person))){
          crowd.releaseBusWait(queue.person);queue.person=null;
        }
        if(!queue.lateTried && ((seed+next) & 3)===0 && bus.canBoard && bus.index===next && untilDeparture<=6 && riders.length<SEATS.length){
          queue.lateTried=true;
          const frame=bus.frame;
          queue.latePoint=crowd.busSidewalk(worldPoint(frame,-2.12,0,BUS_FRONT_DOOR),frame.angle);
          if(queue.latePoint)queue.late=crowd.queueBusRider(queue.latePoint,frame.angle+Math.PI/2,{running:true});
        }
        if(!queue.person && (queue.boarded||0)<2 && riders.length<SEATS.length && untilDeparture>2 && queue.nextScan<=now){
          queue.nextScan=now+1;
          const frame=bus.frameAtStop(next);
          const point=crowd.busSidewalk(worldPoint(frame,-2.12,0,BUS_FRONT_DOOR),frame.angle);
          if(point){
            queue.point=point;
            const approaching=now<bus.arrivals[next];
            const hours=((now/3600)%24+24)%24;
            queue.person=crowd.queueBusRider(point,frame.angle+Math.PI/2,{hours:approaching?hours:undefined});
          }
        }
      }
      if(transfer)return;
      if(bus.canExit){
        const rider=riders.find(r=>r.exit<=bus.index && !crowd.roleHurt(r.person));
        if(rider && startExit(rider,crowd,now))return;
      }
      if(bus.canBoard && queue?.index===bus.index){
        if(queue.person)startBoarding(now,crowd,false,occupied);
        else if(queue.late)startBoarding(now,crowd,true,occupied);
      }
    },
    draw(drivers,passengers){
      const frame=bus.frame;
      Object.assign(driver,worldPoint(frame,.66,BUS_FLOOR,4.91),{heading:frame.angle});
      drivers.push(driver);
      for(const rider of riders){
        const {figure}=rider;
        Object.assign(figure,worldPoint(frame,rider.x,rider.y,rider.z));
        figure.heading=frame.angle+rider.heading;
        figure.time=driver.time;
        figure.stride=rider===transfer && !figure.sitting?.85:0;
        passengers.push(figure);
      }
    },
    reset(){
      releaseQueue();
      if(transfer && !activeCrowd.roleHurt(transfer.person))finishTransfer(false);
      transfer=null;
      for(const rider of riders)activeCrowd.releaseBusRider(rider.person);
      riders.length=0;
    }
  };
}
