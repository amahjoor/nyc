import test from 'node:test';
import assert from 'node:assert/strict';
import { createTransitNetwork } from '../dist/transit-network.js';
import { busFare,busStreetContact,createBusPassenger,createScheduledBus } from '../dist/passenger-bus.js';
import { worldPoint } from '../dist/subway-space.js';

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
