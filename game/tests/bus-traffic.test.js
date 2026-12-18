import assert from 'node:assert/strict';
import test from 'node:test';
import {createTransitNetwork} from '../dist/transit-network.js';
import {createScheduledBus} from '../dist/passenger-bus.js';
import {advanceStreetBus,lineUpBus} from '../dist/bus-traffic.js';
import {Simulation} from '../dist/simulation.js';
import {vehicleAspect} from '../dist/signal-plan.js';
import {roadGap,busBody,carBody} from '../dist/road-body.js';
function schedule(corner=false){
 const network=createTransitNetwork({week:'fixture',stops:[[0,0,'First','bus:1'],[corner?40:0,corner?160:200,'Second','bus:2'],[100,250,'Terminal','bus:3']],
    lines:{'bus:M':['M','Local','000000']},shapes:[corner?[0,0,0,160,40,160,100,250]:[0,0,0,100,0,200,100,250]],
    patterns:[{line:'bus:M',head:'Terminal',shape:0,stops:[0,1,2]}]});
 const service=network.departures(network.stops[0],95,{profiles:[[[[0,corner?33:46,96],[],[[100,127]]]]]} )[0];
 const bus=createScheduledBus(network,service,{heightAt:()=>5,kerb:()=>null});
 bus.update(100);return bus;
}

test('a delayed run slows behind a car, keeps its stop request and still opens the doors for the full dwell',()=>{
  for(const fps of [5,30,120]){
    const bus=schedule(),car={x:-1.65,y:5,z:51,angle:0,speed:0};
    const dt=1/fps;
    bus.requested=true;bus.requestIndex=1;
    const preview=bus.sample(140);
    assert.equal(preview.i,1);assert.equal(bus.index,0);assert.ok(bus.requested);
    let first=0,last=0,maxBraking=0;
    for(let i=1;i<65*fps;i++){
      const clock=100+i*dt,before=bus.frame;
      advanceStreetBus(bus,clock,dt,true,i<=20*fps?[car]:[],[]);
      if(i<=20*fps){
        maxBraking=Math.max(maxBraking,((before.speed||0)-bus.frame.speed)/dt);
        const gap=roadGap(busBody(bus.frame),carBody(car));
        assert.ok(gap>1);
        assert.ok(bus.requested);
        if(i===20*fps)assert.ok(gap<1.6 && bus.frame.speed<.01);
      }
      if(i>20*fps)assert.ok(Math.hypot(before.x-bus.frame.x,before.z-bus.frame.z)<dt*9);
      if(bus.canExit){first ||=clock;last=clock;}
    }
    assert.ok(maxBraking<3,'deceleration '+maxBraking);
    assert.ok(first>147 && first<151,'delayed arrival '+first);
    assert.ok(last-first>9.25 && last-first<10);
    assert.equal(bus.requested,false);
  }
});

test('an explicit time jump follows a passenger to the new call only if the curb is free on this level',()=>{
  for(const [clockChange,level,arrived] of [[false,0,false],[true,0,true],[true,5,false]]){
    const bus=schedule(),now=bus.arrivals[1]+2;
    const stop=bus.frameAtStop(1),car={...stop,y:level,speed:0};
    bus.streetTime=bus.clock;
    advanceStreetBus(bus,now,.05,true,[car],[bus],clockChange);
    assert.equal(bus.index,arrived?1:0);
    assert.equal(bus.canExit && bus.index===1,arrived);
    assert.ok(level!==5 || Math.hypot(bus.frame.x-stop.x,bus.frame.z-stop.z)>9);
  }
});

test('a bus joins behind another run, waits for crossing traffic and ignores the deck above',()=>{
  const lead=schedule(),bus=schedule();
  lead.update(116);bus.update(116);
  assert.ok(lineUpBus(bus,[],[lead]));
  for(let i=1;i<=200;i++){
    advanceStreetBus(bus,116+i/20,.05,false,[],[lead]);
    assert.ok(roadGap(busBody(bus.frame),busBody(lead.frame))>0);
  }
  const hold=bus.frame.z;
  const car={x:bus.frame.x,y:5,z:hold+13,angle:Math.PI*.5,speed:0};
  for(let i=1;i<=200;i++){
    advanceStreetBus(bus,126+i/20,.05,false,[car],[]);
    assert.ok(roadGap(busBody(bus.frame),carBody(car))>0);
  }
  assert.ok(bus.frame.z>hold+2);
  car.y+=6;
  for(let i=1;i<=200;i++)advanceStreetBus(bus,136+i/20,.05,false,[car],[]);
  assert.ok(bus.frame.z>car.z+10);
});

test('the entire body is solid including an oblique rear corner, with the right collision normal',()=>{
  const bus={x:3,z:1,angle:.34};
  const car={x:3+1.9*Math.cos(.34)-7.8*Math.sin(.34),z:1-1.9*Math.sin(.34)-7.8*Math.cos(.34),angle:.34};
  const a=carBody(car),b=busBody(bus),hit={};
  assert.ok(roadGap(a,b,hit)<0);
  assert.ok(Math.abs(hit.depth-.3)<1e-6);
  a.x+=hit.nx*hit.depth;a.z+=hit.nz*hit.depth;
  assert.ok(Math.abs(roadGap(a,b))<1e-6);
  car.identity={asset:{design:{L:5.8,W:2.13}}};
  assert.equal(carBody(car).l,2.9);
});

test('a bus brakes before a square bend, clears the rear and keeps its heading through a week wrap',()=>{
  const bus=schedule(true);
  let maxRate=0,cruise=0,turn=Infinity;
  const dt=.05;
  for(let i=1;i<860;i++){
    const before=bus.frame;
    advanceStreetBus(bus,100+i*dt-(i>72?604800:0),dt,false,[],[]);
    const delta=bus.frame.angle-before.angle;
    const rate=Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))/dt;
    maxRate=Math.max(maxRate,rate);
    if(rate>.3)turn=Math.min(turn,bus.frame.speed);
    cruise=Math.max(cruise,bus.frame.speed);
    if(bus.canExit)break;
  }
  assert.ok(maxRate<.5 && maxRate>.3);
  assert.ok(turn<cruise*.55);
  assert.ok(bus.canExit && bus.index===1);
});

function street({width=14,x=0,z=70}={}){
  const roads=[
    {id:'avenue',width,points:[[x,-150],[x,z],[x,280]]},
    {id:'cross',width:10,points:[[-200,z],[x,z],[220,z]]},
  ];
  return new Simulation({roads,spawn:{x:55,z:3,angle:0},bounds:{minX:-300,maxX:300,minZ:-300,maxZ:300},buildings:[],missionPoints:[]});
}

function runStreet(sim,bus,fps,seconds,update){
  const dt=1/fps;
  let brake=0,waiting=0,low=Infinity;
  for(let i=1;i<=fps*seconds;i++){
    const old=bus.frame;
    sim.elapsed=i*dt;
    update?.(sim.elapsed,old);
    advanceStreetBus(bus,100+sim.elapsed,dt,false,[],[],false,sim);
    brake=Math.max(brake,((old.speed||0)-bus.frame.speed)/dt);
    if(bus.frame.z>23 && bus.frame.z<69){
      if(bus.frame.speed<.1)waiting+=dt;
      low=Math.min(low,bus.frame.speed);
    }
  }
  return {brake,waiting,low};
}

function control(sim){
  const {plan,arms}=sim.junctions[0];
  const arm=arms.findIndex(a=>Math.cos(a.angle)<-.95),group=plan.groups[arm];
  const moment=aspect=>Array.from({length:plan.cycle},(_,i)=>i)
    .find(i=>vehicleAspect(plan,group,i).aspect===aspect);
  return {plan,arm,green:moment('green'),yellow:moment('yellow'),red:moment('red')};
}

test('a delayed bus reads the same painted stop line as cars and resumes on the live clock',()=>{
  for(const fps of [5,30,90]){
    const sim=street(),bus=schedule(),{plan,arm,red,green}=control(sim);
    const stripe={nx:0,nz:-1,stopLine:{ax:-6,az:57,bx:6,bz:57}};
    sim.paintedCrossings=new Map([[plan,{[arm]:stripe}]]);
    let held;
    const {brake,waiting}=runStreet(sim,bus,fps,38,(t,frame)=>{
      sim.onlineClock=t<26?red:green;
      if(t===25)held=frame.z;
    });
    assert.ok(waiting>8 && brake<2.4);
    assert.ok(held+6<57 && held+6>56.5);
    assert.ok(bus.frame.z>87);
  }
});

test('a bus stops once at a stop sign, commits through a late yellow and ignores adjacent signals',()=>{
  const stopping=schedule();
  const {waiting}=runStreet(street({width:10}),stopping,20,26);
  assert.ok(waiting>=1 && waiting<1.35 && stopping.frame.z>95);
  for(const offset of [0,14]){
    const sim=street({x:offset}),bus=schedule(),{red,green,yellow}=control(sim);
    const {low}=runStreet(sim,bus,20,22,(t,frame)=>{
      sim.onlineClock=offset?red:frame.z<49?green:yellow;
    });
    assert.ok(low>6 && bus.frame.z>100);
  }
});

test('the driver yields to a crossing walker and watches the far side before reapplying power',()=>{
  const sim=street({x:140}),bus=schedule();
  const walker={x:-7,y:5,z:67,gaitX:1.5,gaitZ:0};
  sim.setWalkers([walker]);
  const {brake,low}=runStreet(sim,bus,20,23,(t,frame)=>{
    walker.x=-7+1.5*Math.max(0,t-8);
    if(Math.abs(walker.x-frame.x)<1.7)assert.ok(frame.z+6<walker.z-1);
  });
  assert.ok(brake<4.2 && low<3);
  assert.ok(bus.frame.z>92);
});

test('a person in the road stops the run, but a passenger, a waiting rider or another level leaves it clear',()=>{
  for(const where of ['road','aboard','pole','bridge','roof']){
    const sim=street({x:140}),bus=schedule();
    Object.assign(sim.player,{mode:'walk',x:where==='pole'?-3.54:-1.7,y:where==='bridge'?10:5,z:58});
    if(where==='roof')sim.player.standing={bus:true};
    if(where==='aboard')sim.busPassenger={};
    let held;
    const {waiting,low}=runStreet(sim,bus,20,37,(t,frame)=>{
      if(t===25){held=frame.z;sim.player.x=22;}
    });
    if(where==='road')assert.ok(waiting>9 && held>49 && held<51);
    else assert.ok(low>6 && waiting===0,where);
    assert.ok(bus.frame.z>85);
  }
});

test('on wet pavement a bus lifts earlier behind the same queue and stops at the same berth',()=>{
  function approach(roadWetness,fps){
    const bus=schedule(),car={x:-1.65,y:5,z:51,angle:0,speed:0};
    const dt=1/fps,sim={roadWetness,elapsed:0};
    let slowingAt=0;
    for(let i=1;i<=20*fps;i++){
      const speed=bus.frame.speed;
      sim.elapsed=i*dt;
      advanceStreetBus(bus,100+i*dt,dt,false,[car],[],false,sim);
      // Ignore the scheduled easing as the bus finishes pulling out.
      if(speed>bus.frame.speed+.75*dt && !slowingAt)slowingAt=bus.frame.z;
    }
    return {slowingAt,stop:bus.frame.z};
  }
  for(const fps of [15,60]){
    const dry=approach(0,fps),rain=approach(1,fps);
    assert.ok(dry.slowingAt>rain.slowingAt+4);
    assert.ok(Math.abs(dry.stop-rain.stop)<.04);
  }
});

function blockedCorner(fps,start,blocked){
  const s=new Simulation({bounds:{minX:-550,maxX:550,minZ:-550,maxZ:550},roads:[
    {id:1,name:'Spring',width:9,points:[[-350,0],[350,0]]}],buildings:[],spawn:{x:15,z:18},missionPoints:[]});
  const edge=s._graph.edges[0],lane=s._lanePoint(edge,.5);
  const c=s._makeCar('one','sedan',{x:start,z:lane.z},Math.PI/2,edge);
  Object.assign(c,{_pace:.7,_cruise:9,y:0,speed:0,identity:{asset:{design:{L:4.6,W:1.84}}}});
  const queue=s._makeCar('queue','sedan',{x:start-7,z:lane.z},Math.PI/2,edge);
  s.cars=[c,queue];
  const walker={x:start-3.24,z:lane.z,y:0,angle:0,speed:0};
  if(blocked)s.setWalkers([walker]);
  const bus={clock:0,sample(t){return {frame:{x:0,z:lane.z-7.12+t*4.4,angle:0,y:0}};},
    update(t){this.clock=t;this.frame=this.sample(t).frame;}};
  bus.update(0);bus.streetTime=0;
  const gap=()=>roadGap(busBody(bus.frame),carBody(c));
  let smallest=gap(),reversed=0,behind=Infinity;
  for(let i=1;i<=fps*20;i++){
    if(i===fps*6)s.setWalkers([]);
    advanceStreetBus(bus,i/fps,1/fps,false,s.cars,[]);
    s.setRoadBuses([bus.frame]);
    s.step({},1/fps);
    smallest=Math.min(smallest,gap(),roadGap(busBody(bus.frame),carBody(queue)),roadGap(carBody(c),carBody(queue)));
    behind=Math.min(behind,c.x);
    if(c.speed<0&&!reversed)reversed=i/fps;
  }
  return {reversed,smallest,behind,busZ:bus.frame.z,frontX:c.x,queueX:queue.x};
}

test('a nose intruding into a bus crossing backs off only when the pedestrian behind leaves',()=>{
  for(const fps of [10,30,60]){
    const {reversed,smallest,behind,busZ,frontX,queueX}=blockedCorner(fps,-3.19,true);
    assert.ok(smallest>0);
    assert.ok(reversed>=6 && reversed<7);
    assert.ok(behind<-3.6 && behind>-4.4);
    assert.ok(busZ>20 && frontX>30 && queueX>15);
  }
});

test('a free approach reserves a crossing bus before the first car can block its front corner',()=>{
  const {reversed,smallest,busZ,frontX,queueX}=blockedCorner(30,-10,false);
  assert.ok(smallest>1);
  assert.equal(reversed,0);
  assert.ok(busZ>20 && frontX>30 && queueX>15);
});
