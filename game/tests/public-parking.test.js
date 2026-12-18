import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation} from '../dist/simulation.js';
import {roomLocal,roomPoint} from '../dist/room.js';
import {garagePlan} from '../dist/parking-plan.js';
import {parkingSite} from '../dist/site-physics.js';

function lot(width=22,depth=23,yaw=0){
  const nx=-Math.sin(yaw),nz=-Math.cos(yaw);
  const frame={x:1,z:-.2,tx:-nz,tz:nx,nx,nz};
  const ring=coords=>coords.map(([a,b])=>roomPoint(frame,a,b));
  const building={id:'b',height:23,polygon:ring([[-width/2,0],[width/2,0],[width/2,depth],[-width/2,depth]])};
  const place={id:'lot',kind:'parking',name:'Main Street',x:1,z:0,bin:1007548};
  const front={...frame,building,width:Math.min(width,7),place};
  return {building,front,ring};
}

function street(width=22,yaw=0){
  const {front,building}=lot(width,23,yaw);
  const f=garagePlan(front);
  const spot=(a,b)=>{const [x,z]=roomPoint(f,a,b);return {x,z,angle:yaw};};
  const spawn=spot(f.lane,-8);
  let sim;
  sim=new Simulation({bounds:{minX:-80,minZ:-80,maxX:80,maxZ:80},
    roads:[],buildings:[building],spawn,
    sampleSurface:(x,z,opts)=>sim?.sites.surfaceAt(x,z,opts)??{elevation:0}});
  const site=parkingSite(f);
  sim.sites.set([site]);
  const car=sim._makeCar('test','sedan',spawn,yaw);
  sim.cars=[car];sim.cash=250;sim.moves=true;
  sim._startDriving(car);
  const loc=()=>roomLocal(f,car.x,car.z);
  const step=(n,input={})=>{for(let i=0;i<n;i++)sim.step(input,1/120);};
  return {sim,car,p:sim.player,f,spot,step,loc,gate:site.gate};
}

test('drive through the survey, leave the car, return, pay one ticket and clear the gate',()=>{
  for(const [w,yaw] of [[4.9,-1.83],[7,.71],[12,0],[34,2.87]]){
    const {sim,car,p,step,loc,gate}=street(w,yaw);
    const reports=[];
    sim.offence=kind=>reports.push(kind);
    step(460,{forward:.5});step(145,{brake:true});
    assert.ok(loc().b>9 && gate.open===0 && car.parkingTicket);
    const original=car.parkingTicket;
    assert.equal(sim.interact(),true);
    step(400);
    assert.equal(p.mode,'walk');
    assert.equal(car.parkingTicket,original);
    assert.ok(sim.interact());
    step(420);
    assert.equal(p.mode,'drive');
    assert.equal(sim.vehicle,car);
    step(623,{forward:-.17});step(100,{brake:true});
    assert.ok(loc().b>3.7 && loc().b<4.1);
    assert.match(sim.sites.visit().hint,/Pay \$16/);
    assert.equal(sim.sites.interact(),true);
    assert.equal(sim.sites.interact(),false);
    assert.equal(sim.cash,234);
    step(100);step(400,{forward:-.45});
    assert.ok(loc().b< -4 && !car.parkingTicket);
    assert.equal(reports.length,0);
  }
});

test('a pedestrian can pay by the island and the grace period survives a paused exit',()=>{
  const {sim,p,car,f,step,spot,gate}=street();
  let time=915;
  sim.sites.minutes=()=>time;
  step(460,{forward:.5});step(148,{brake:true});
  assert.ok(sim.interact());step(407);
  Object.assign(p,spot(f.arm-.81,f.gateAt));
  time+=122;step(3);
  assert.equal(sim.sites.visit().price,28);
  sim.cash=10;
  assert.equal(sim.sites.interact(),true);
  assert.equal(sim.cash,10);
  assert.equal(car.parkingTicket.paidUntil,undefined);
  sim.cash=130;
  assert.ok(sim.sites.interact());assert.equal(sim.cash,102);
  assert.equal(car.parkingTicket.paidUntil,time+20);
  Object.assign(car,spot(f.lane,5));
  sim._startDriving(car);
  step(96);assert.equal(gate.open,1);
  Object.assign(car,spot(f.lane,f.gateAt));
  time+=21;step(160);
  assert.equal(gate.open,1);
  assert.ok(!gate.blocks(car));
});

test('an unpaid fast exit breaks the arm and reports the car once',()=>{
  const {sim,car,step,loc,gate}=street();
  const reports=[];
  sim.offence=(kind,info)=>reports.push({kind,info});
  step(460,{forward:.5});step(141,{brake:true});
  assert.equal(gate.open,0);
  step(425,{forward:-1});
  assert.ok(loc().b< -4 && gate.broken>0 && !car.parkingTicket);
  assert.equal(reports.length,1);
  assert.equal(reports[0].kind,'theft');
  assert.ok(reports[0].info.witnessReport);
  assert.equal(sim.cash,250);
});

test('the survey still blocks the walls, cars and rooftop, and only marked spaces can be seeded',()=>{
  const {sim,step,spot,f,car}=street(32);
  const q=spot(f.lane,12),side=spot(f.lo+.26,12);
  assert.ok(sim.isBlocked(q.x,q.z,.4));
  assert.ok(!sim.isBlocked(q.x,q.z,.4,{baseHeight:0}));
  assert.ok(sim.isBlocked(q.x,q.z,.4,{baseHeight:4}));
  assert.ok(sim.isBlocked(side.x,side.z,.4,{baseHeight:0}));
  assert.ok(sim.sites.driveway(spot(0,-7)));
  assert.ok(!sim.sites.driveway(spot(9,-7)));
  const spaces=f.spaces.filter(s=>s.fill<.72);
  assert.ok(spaces.length>1);
  sim.syncParkedCars(spaces);
  assert.ok(sim.cars.length>1);
  step(460,{forward:.5});step(145,{brake:true});
  assert.ok(car.parkingTicket && (car.damage??0)===0);
  sim.sites.set([]);
  assert.ok(sim.isBlocked(q.x,q.z,.4,{baseHeight:0}));
});

test('the camera lowers before the garage lintel and follows the car back out',async()=>{
  const {chaseVehicle}=await import('../dist/car-camera.js');
  for(const hz of [15,60,144]){
    const {sim,f,car,spot}=street(7);
    const eye={},anchor={height:0};
    for(const dir of [1,-1]){
      car.velocityZ=dir*7;
      for(let i=0;i<4*hz;i++){
        Object.assign(anchor,spot(f.lane,dir>0?-9+7*i/hz:19-7*i/hz));
        chaseVehicle(eye,anchor,car,sim,null,()=>0,0,.38,9.3,1/hz,false);
        const {b}=roomLocal(f,eye.x,eye.z);
        if(b>.15 && b<f.depth-1)assert.ok(eye.y>=1.7 && eye.y<f.ceiling-.37);
        if(b>.12 && b<.68)assert.ok(eye.y<f.clearance);
      }
    }
    assert.ok(eye.y>3.5);
  }
});

test('stepping into the next bay still leaves F on the door just used',()=>{
  const {sim,p,car,spot,step,f}=street();
  step(460,{forward:.5});step(140,{brake:true});
  assert.ok(sim.interact());step(390);
  const {a,b}=roomLocal(f,p.x,p.z);
  const next=spot(a+Math.sign(a-f.lane)*1.32,b);
  const other=sim._makeCar('neighbor','sedan',next,next.angle);
  sim.cars.unshift(other);
  assert.ok(Math.hypot(p.x-car.x,p.z-car.z)>1.32);
  assert.equal(sim.getNearbyCar(),car);
  Object.assign(p,spot(a+Math.sign(a-f.lane)*1.05,b));
  assert.equal(sim.getNearbyCar(),other);
});
