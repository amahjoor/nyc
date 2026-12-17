import assert from 'node:assert/strict';
import test from 'node:test';
import {drivingCity} from './fixtures/parked-cab.js';

function drive(speed=6,options={}){
  const bed=options.bed??-9;
  const city={bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},roads:[],buildings:[],
    spawn:{x:0,z:-7,angle:0},missionPoints:[],
    sampleSurface:(x,z)=>({kind:z<0?'pier':'water',elevation:z<0?2:bed}),
    waterColumn:(x,z)=>z>=0?{level:0,bed,tidal:true}:null,
    ...options};
  const sim=drivingCity(city);
  assert.ok(sim.interact());
  const car=sim.vehicle,p=sim.player;
  car.speed=speed;sim.cars=[car];
  const run=(s,input={forward:1})=>{for(let i=0;i<s*60;i++)sim.step(input,1/60);};
  return {sim,car,p,run};
}

test('a driven car leaves a high pier, hits water, floats without power and floods',()=>{
  const coast=[2,18].map(speed=>{
    const {sim,car,p,run}=drive(speed);
    run(1);
    assert.ok(car.flood && car.z>0 && car.y>-1);
    run(3);
    assert.equal(sim.moveEvents.filter(e=>e.kind==='splash' && e.beam).length,1);
    assert.ok(car.speed<1 && car.y>-.9 && car.y<0);
    const float=car.z;
    assert.equal(sim.callMechanic(),false);
    run(9);
    assert.ok(p.cabinWater.depth>1 && p.cabinWater.air<1);
    assert.equal(p.y,car.y);
    run(8,{forward:-1});
    assert.equal(car.flood.settled,true);
    assert.equal(car.y,-9);
    assert.equal(car.speed,0);
    assert.ok(Math.abs(car.z-float)<1);
    assert.ok(!car.destroyed && !car.burningSince);
    return float;
  });
  assert.ok(coast[1]>coast[0]+6);
});

test('unbuckling clears the door, preserves remaining air and allows the player to swim back up',()=>{
  for(const seconds of [2.8,17]){
    const {sim,car,p,run}=drive(5);
    run(seconds);
    const air=p.cabinWater.air;
    sim.moveEvents.length=0;
    assert.ok(sim.interact());
    assert.equal(p.move.kind,'bail');
    assert.equal(sim.interact(),false);
    run(1,{});
    if(seconds===17){
      assert.ok(sim.moveEvents.some(e=>e.kind==='bubbles'));
      assert.ok(!sim.moveEvents.some(e=>e.kind==='splash'));
    }
    assert.ok(!p.move && !p.reaction && !p.vehicleId && p.water && !p.cabinWater);
    assert.ok(Math.abs(p.water.air-air)<.06 && Math.abs(p.x-car.x)>1.45);
    assert.equal(sim.interact(car),false);
    run(7,{lift:1});
    assert.ok(Math.abs(p.y+1.42)<.01 && p.water.depth===0 && p.water.air===1);
    assert.ok(!car.controlled);
  }
});

test('broken windows let water in faster and a submerged engine fire is extinguished',()=>{
  const normal=drive(),broken=drive();
  broken.car.brokenGlass=1;broken.car.burningSince=0;
  normal.run(7);broken.run(7);
  assert.equal(broken.car.burningSince,null);
  assert.ok(broken.car.flood.fill>normal.car.flood.fill+.32);
  assert.ok(broken.car.y<normal.car.y);
});

test('shallow water slows the car while a supported bridge stays driveable',()=>{
  const shallow=drive(14,{bed:-.34});
  const bridge=drive(14,{sampleSurface:()=>({transportId:'bridge',elevation:5,normal:{x:0,y:1,z:0}})});
  shallow.run(1.3);bridge.run(1.3);
  assert.ok(!shallow.car.flood && !bridge.car.flood);
  assert.ok(shallow.car.speed<bridge.car.speed*.6);
  assert.equal(bridge.car.y,5);
});

test('a driver who stays in a submerged cabin runs out of air',()=>{
  const {sim,run}=drive(9);
  sim.endingSeconds=4;
  for(let i=0;i<70 && !sim.ending;i++)run(1);
  assert.equal(sim.ending.kind,'wasted');
  assert.match(sim.ending.line,/out of air/);
});
