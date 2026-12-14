import assert from 'node:assert/strict';
import test from 'node:test';
import {createTransitNetwork} from '../dist/transit-network.js';
import {createScheduledBus} from '../dist/passenger-bus.js';
import {advanceStreetBus,lineUpBus} from '../dist/bus-traffic.js';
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
