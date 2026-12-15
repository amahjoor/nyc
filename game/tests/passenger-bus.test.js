import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../dist/simulation.js';
import { BUS_FLOOR, BUS_SEATS } from '../dist/bus-layout.js';
import { createTransitNetwork } from '../dist/transit-network.js';
import { busFare,busStreetContact,createBusPassenger,createScheduledBus } from '../dist/passenger-bus.js';
import { createBusRiders } from '../dist/bus-riders.js';
import { createCrowd, dress, seeded } from '../dist/crowd.js';
import { localPoint, worldPoint } from '../dist/subway-space.js';

function schedule(route='M'){
  const network=createTransitNetwork({week:'fixture',
    stops:[[0,0,'First','bus:1'],[0,200,'Second','bus:2'],[100,250,'Terminal','bus:3']],
    lines:{'bus:M':[route,'Local','000000']},shapes:[[0,0,50,100,0,200,100,250]],
    patterns:[{line:'bus:M',head:'Terminal',shape:0,stops:[0,1,2],noBoard:[1]}]});
  const service=network.departures(network.stops[0],95,{profiles:[[[[0,100,170],[],[[100,127]]]]]} )[0];
  const bus=createScheduledBus(network,service,{heightAt:()=>5,kerb:()=>null});
  bus.update(96);return bus;
}

test('a scheduled bus opens its front door at the curb, takes the mapped bend, and honours a drop-off-only stop',()=>{
  const bus=schedule();
  const cross=z=>busStreetContact(bus,worldPoint(bus.frame,-1.22,0,z),worldPoint(bus.frame,-1.34,0,z));
  assert.ok(cross(4));assert.equal(cross(-1.8),null);
  bus.update(150);
  assert.ok(bus.frame.x>34,'GTFS shape bends east between calls');
  assert.equal(bus.door,0);assert.equal(cross(4),null);
  bus.update(195);assert.equal(bus.stops[bus.index].name,'Second');
  assert.ok(bus.canExit);assert.equal(bus.canBoard,false);
  bus.update(275,true);assert.equal(bus.stops[bus.index].name,'Terminal');assert.ok(bus.canExit);
  bus.update(275);assert.ok(bus.finished);
});

test('sampling a future bend does not consume a request and the heading has no sharp corner',()=>{
  const bus=schedule();
  bus.requested=true;bus.requestIndex=1;
  const here=bus.frame;
  let prev=bus.sample(102).frame;
  for(let i=1;i<900;i++){
    const next=bus.sample(102+i*.1).frame;
    const turn=next.angle-prev.angle;
    assert.ok(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<.06);
    prev=next;
  }
  assert.equal(bus.index,0);assert.equal(bus.frame,here);
  assert.equal(bus.requested,true);
  assert.equal(bus.sample(bus.arrivals[1]).i,1);
});

test('tapping charges once, skipping settles once, and riders can walk through the rear door at a stop',()=>{
  for(const tap of [false,true]){
    const bus=schedule(),p={angle:0,velocityX:0,velocityZ:0};
    let paid=0,evaded=0,exited=0;
    const sim={player:p,cash:10,offence:kind=>{assert.equal(kind,'fare');evaded++;}};
    const ride=createBusPassenger(bus,{x:-.2,z:4},{sim,turnCamera(){},paid(){paid++;},exit(){exited++;}});
    if(tap){ride.interact();ride.interact();}
    const move=(dx,dz)=>{
      const s=Math.sin(bus.frame.angle),c=Math.cos(bus.frame.angle);
      p.velocityX=c*dx+s*dz;p.velocityZ=-s*dx+c*dz;ride.walk(p,1);
    };
    move(0,-2);move(0,-1);assert.equal(ride.reader,false);
    assert.equal(sim.cash,tap?7:10);assert.equal(paid,Number(tap));assert.equal(evaded,Number(!tap));
    ride.interact();assert.ok(bus.requested);
    bus.update(150,true);move(0,0);move(0,-2.8);move(-2,0);assert.equal(exited,0);
    bus.update(195,true);move(0,0);move(-2,0);assert.equal(exited,1);
    assert.equal(evaded,Number(!tap));
  }
});

test('SBS admits riders through the rear door, express fares differ, and the airport Q70 is free',()=>{
  assert.equal(busFare('BxM7'),7.25);assert.equal(busFare('Bx7'),3);
  for(const [line,fare] of [['M15-SBS',3],['Q70-SBS',0]]){
    const bus=schedule(line),point=x=>worldPoint(bus.frame,x,0,-1.8);
    const at=busStreetContact(bus,point(-1.22),point(-1.34));
    assert.ok(at);assert.equal(bus.fare,fare);
    const sim={cash:10,player:{},offence:()=>assert.fail('unexpected fare evasion')};
    const ride=createBusPassenger(bus,at,{sim,paid(){},turnCamera(){},exit(){}});
    assert.equal(ride.reader,Boolean(fare));ride.interact();
    assert.equal(sim.cash,10-fare);
  }
});

test('a stop request stays lit through a pickup-only call',()=>{
  const bus=schedule();
  bus.service.pattern.noExit.add(1);
  const sim={cash:10,player:{}};
  const ride=createBusPassenger(bus,{x:0,z:4},{sim,paid(){},turnCamera(){},exit(){}});
  ride.interact();ride.interact();
  bus.update(195,true);assert.ok(bus.requested);assert.equal(bus.canExit,false);
  bus.update(267,true);assert.equal(bus.requested,false);assert.ok(bus.canExit);
});

function sidewalkBus(){
  const network=createTransitNetwork({week:'fixture',stops:[[0,0,'First','bus:1'],[0,35,'Second','bus:2'],[0,70,'Third','bus:3']],
    lines:{'bus:M':['M1','Local','000000']},shapes:[[0,0,0,70]],
    patterns:[{line:'bus:M',head:'Third',shape:0,stops:[0,1,2],noExit:[1]}]});
  const service=network.departures(network.stops[0],95,{profiles:[[[[0,24,48],[],[[100,127]]]]]})[0];
  return createScheduledBus(network,service,{heightAt:()=>0,kerb:(_x,z)=>({x:0,z,nx:1,nz:0})});
}

test('a sidewalk NPC waits, boards through the door, rides seated and walks away at a permitted stop',()=>{
  const bus=sidewalkBus();
  const walks=[{points:[[0,-18],[0,90]],normals:[[1,0]],lengths:[0,108],length:108,depth:3}];
  const crowd=createCrowd({life:{crowding:()=>.09,wardrobe:()=>({casual:1})},random:seeded(27)});
  const riders=createBusRiders(bus,13);
  const step=time=>{
    bus.update(time);
    riders.update(time,.05,crowd);
    crowd.update(.05,{walks,focus:bus.frame,time});
    const drivers=[],passengers=[];
    riders.draw(drivers,passengers);
    return {driver:drivers[0],passenger:passengers[0]};
  };
  // Start with the normal sidewalk population, then observe the same person at each stage.
  step(76);
  let waiting,boarding,seated,driver,exiting,body,anchor,previous;
  const lowering=[],rising=[];
  for(let i=0;i<1405;i++){
    const time=78+i*.05, frame=step(time);
    driver??=frame.driver;
    waiting??=crowd.people.find(person=>person.busWait);
    if(frame.passenger?.contactActor!==waiting || !waiting)continue;
    assert.ok(!crowd.people.includes(waiting),'the rider has one active body');
    const r=frame.passenger,point=localPoint(bus.frame,r);
    body??=r;
    assert.equal(body,r,'one clock from the sidewalk to the destination');
    if(previous)assert.ok(Math.hypot(point.x-previous.x,point.z-previous.z)<.113,'no snap on or off the cushion');
    previous=point;
    if(r.sitting){
      seated=r;
      const {weight,leaving}=r.seat;
      if(weight===1){
        anchor??={x:point.x,z:point.z,phase:r.idlePhase};
        assert.ok(Math.hypot(point.x-anchor.x,point.z-anchor.z)<1e-8);
        assert.equal(r.idlePhase,anchor.phase);
      }else (leaving?rising:lowering).push(weight);
      if(bus.index===1)assert.ok(!bus.canExit);
    }else if(bus.index===0){
      boarding=frame.passenger;
      const local=localPoint(bus.frame,boarding);
      if(local.x< -1.12)assert.ok(Math.abs(local.z-4)<1.3,'boarding uses the front vestibule');
    }else if(bus.index===2)exiting=frame.passenger;
  }
  assert.ok(waiting && boarding && seated,"the waiting NPC became the bus's seated passenger");
  assert.equal(driver.clip,'drive');assert.ok(Number.isInteger(driver.look.member));
  assert.equal(seated.look,waiting.look,'the passenger retains their original cast member and clothes');
  assert.ok(exiting,'the passenger walks out at the terminal');
  assert.ok(anchor && rising.length>9 && lowering.length>9);
  assert.ok(rising.every((w,i)=>i===0 || w<rising[i-1]));
  assert.ok(lowering.every((w,i)=>i===0 || w>lowering[i-1]));
  assert.ok(crowd.people.includes(waiting),'the same NPC returns to the crowd');
  assert.ok(waiting.z>62 && waiting.x<0,'the NPC continues on the destination sidewalk');
  riders.reset();crowd.dispose();
});

for(const blocked of [false,true])test(`a late runner ${blocked?'misses a bus when the path is blocked':'boards behind the regular rider and sits as the bus pulls away'}`,()=>{
  const bus=sidewalkBus(), departure=bus.departures[0];
  const run={points:[[0,-25],[0,90]],normals:[[1,0]],lengths:[0,115],length:115,depth:3};
  const walks=[run], crowd=createCrowd({life:{crowding:()=>0,wardrobe:()=>({casual:1})},
    blocked:(_x,z)=>blocked && z>-3 && z< -2});
  const riders=createBusRiders(bus,0);
  const walker=z=>({run,s:25+z,lane:.64,way:-1,x:-.64,y:0,z,look:{...dress('casual',seeded(59)),pace:1.4},
    state:'walk',age:2,heading:Math.PI,phase:0,shove:[0,0],steerX:0,steerZ:0});
  const regular=walker(0), late=walker(-13.2);
  const occupied=BUS_SEATS.find(s=>s.x>0 && s.z===3.2);
  crowd.people.push(regular);
  let ran=false, seated=false, movingInAisle=false, returned=false;
  for(let i=0;i<1170;i++){
    const time=92+i*.05;
    if(i===40)crowd.people.push(late);
    bus.update(time);riders.update(time,.05,crowd,occupied);
    crowd.update(.05,{walks,focus:bus.frame,time});
    const passengers=[];
    riders.draw([],passengers);
    for(const guest of passengers){
      if(guest.seat?.weight!==1)continue;
      const at=localPoint(bus.frame,guest);
      assert.ok(Math.hypot(at.x-occupied.x,at.z-occupied.z)>.5,'leave the player their seat');
    }
    if(late.busWait?.running && late.walkSpeed>2.2)ran=true;
    const aboard=passengers.find(rider=>rider.contactActor===late);
    if(aboard){
      assert.ok(!crowd.people.includes(late));
      if(time<departure)assert.ok(passengers.some(rider=>rider.contactActor===regular && rider.sitting));
      if(time>departure && bus.index===0 && !aboard.sitting)movingInAisle=true;
      seated ||= aboard.sitting;
    }
    if(time>departure && !late.busWait && crowd.people.includes(late) && late.state==='walk')returned=true;
  }
  assert.ok(ran,'the commuter jogs along the sidewalk');
  assert.equal(seated,!blocked);
  assert.equal(movingInAisle,!blocked);
  assert.ok(returned,'the same NPC returns to ordinary sidewalk walking');
  assert.equal(bus.departures[0],departure,'the bus did not wait for the runner');
  riders.reset();crowd.dispose();
});

function inAisle(side,z=.44){
  const bus=schedule('Q70'),at={x:side*.09,z};
  const spawn=worldPoint(bus.frame,at.x,BUS_FLOOR,at.z);
  const sim=new Simulation({spawn,roads:[],buildings:[],
    bounds:{minX:-4000,maxX:4000,minZ:-4000,maxZ:4000},sampleSurface:()=>({elevation:5})});
  sim.cars=[];
  const p=sim.player;
  Object.assign(p,spawn,{angle:bus.frame.angle+side*Math.PI/2,grounded:true});
  let yaw=p.angle,time=96;
  const ride=sim.busPassenger=createBusPassenger(bus,at,{sim,paid(){},turnCamera(delta){yaw+=delta;},exit(){}});
  const step=(input={})=>{
    bus.update(time+=1/60,true);
    sim.step(input,1/60);
  };
  return {sim,ride,p,bus,step,yaw:()=>yaw};
}

test('a request, a bend and an interrupted sit stay in the same bus frame',()=>{
  for(const side of [-1,1]){
    const {sim,ride,p,step,bus,yaw}=inAisle(side);
    assert.equal(ride.seatAction(),'SIT');
    assert.ok(ride.useSeat());
    const {anchor}=sim.seat.bus;
    assert.equal(anchor.x,side*.93);
    assert.equal(ride.seatAction(),'STAND');
    const start=yaw()-bus.frame.angle;
    let turn=0;
    for(let i=0;i<3600;i++){
      step({moveX:.55,moveZ:.18});
      if(i===320)ride.interact();
      turn=Math.max(turn,Math.abs(bus.frame.angle));
      if(i<90)continue;
      assert.equal(sim.seat.weight,1);
      assert.equal(sim.seat.stepSpeed,0);
      assert.ok(Math.abs(p.y-bus.frame.y-BUS_FLOOR)<1e-6);
      assert.ok(Math.hypot(ride.x-anchor.x,ride.z-anchor.z)<1e-6);
      assert.ok(Math.abs(Math.sin(yaw()-bus.frame.angle-start))<1e-6);
      assert.ok(Math.abs(Math.sin(p.angle-bus.frame.angle-anchor.heading))<1e-6);
      const eye=localPoint(bus.frame,ride.seatedCamera(i*.05,p.y+1.14,.48));
      assert.ok(Math.abs(eye.x)<.65 && Math.abs(eye.z)<5.6 && Math.hypot(eye.x-ride.x,eye.z-ride.z)>.82);
    }
    assert.ok(bus.requested && turn>.2);
    assert.ok(ride.useSeat());
    for(let i=0;i<90 && sim.seat;i++)step();
    assert.equal(sim.seat,null);
    assert.ok(Math.hypot(ride.x-side*.09,ride.z-.44)<1e-6);
    assert.ok(ride.useSeat());
    for(let i=0;i<33;i++)step();
    assert.ok(sim.seat.weight>0 && sim.seat.weight<1);
    assert.ok(ride.useSeat());
    for(let i=0;i<90 && sim.seat;i++)step();
    assert.equal(sim.seat,null);
    assert.ok(Math.hypot(ride.x-side*.09,ride.z-.44)<1e-6);
  }
});

test('seats facing away, the reader bay and a place reserved by a boarding rider are unavailable',()=>{
  const {bus,ride,p}=inAisle(1);
  const chair=BUS_SEATS.find(s=>s.z===.44 && s.x>0);
  bus.actors={available:seat=>seat!==chair};
  assert.equal(ride.seatAction(),null);
  assert.equal(ride.useSeat(),false);
  p.angle-=Math.PI;
  assert.ok(ride.useSeat());
  assert.equal(inAisle(-1,4).ride.seatAction(),null);
});
