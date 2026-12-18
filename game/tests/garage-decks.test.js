import test from 'node:test';
import assert from 'node:assert/strict';
import {savedTicket} from '../dist/parking-gate.js';
import {Simulation} from '../dist/simulation.js';
import {roomLocal,roomPoint} from '../dist/room.js';
import {parkingSite} from '../dist/site-physics.js';
import {garagePlan} from '../dist/parking-plan.js';
import {resetVehicleDynamics} from '../dist/vehicle-dynamics.js';
import {levelAt} from '../dist/garage-decks.js';
function trial(front,neighbors=[front]){
  const f=garagePlan(front,neighbors);
  const pos=(a,b,level=0)=>{
    const [x,z]=roomPoint(f,a,b);
    return {x,z,y:f.floor+level*f.rise,angle:Math.atan2(-f.nx+f.tx*(f.skew||0),-f.nz+f.tz*(f.skew||0))};
  };
  const q=f.lift??f.incline,mid=(q.l+q.r)/2;
  const spawn=pos(f.lane,-6);
  let sim;
  sim=new Simulation({bounds:{minX:spawn.x-120,minZ:spawn.z-120,maxX:spawn.x+120,maxZ:spawn.z+120},roads:[],buildings:[f.building],spawn,
    sampleSurface:(x,z,opts)=>sim?.sites.surfaceAt(x,z,opts)??{elevation:0}});
  const site=parkingSite(f);
  sim.sites.set([site]);
  const car=sim._makeCar('tester','sedan',spawn,spawn.angle);
  sim.cars=[car];sim.moves=true;sim.cash=200;
  sim._startDriving(car);
  const loc=()=>roomLocal(f,car.x,car.z);
  const step=(n,input={})=>{for(let i=0;i<n;i++)sim.step(input,1/120);};
  const set=(a,b,level=0)=>{
    resetVehicleDynamics(car);
    Object.assign(car,pos(a,b,level));
    sim._startDriving(car);sim.updateGrounding();
  };
  return {mid,f,car,sim,site,step,loc,set,pos,q,p:sim.player};
}
function garage(battery=false){
  const place=battery?{bin:1078977,x:-1060,z:1844}:{bin:1002969,x:-184,z:312};
  Object.assign(place,{kind:'parking',id:'lot',name:'Lot'});
  const angle=battery?1.21:-.79,skew=battery?0:.218;
  const basis={x:0,z:0,nx:-Math.sin(angle),nz:-Math.cos(angle),tx:Math.cos(angle),tz:-Math.sin(angle),skew};
  const l=battery?-56:-3.57,r=battery?2.06:3.57;
  const building={id:'b',height:battery?35.2:22.3,polygon:[[l,0],[r,0],[r,39],[l,39]].map(([a,b])=>roomPoint(basis,a,b))};
  return trial({...basis,building,width:7,place});
}
function drive(t,goal,direction){
  let ticks=0;
  while((goal-t.loc().b)*direction>.55 && ticks++<2200)
    t.step(1,{forward:Math.abs(t.car.speed)<3.9?.5*direction:0,brake:Math.abs(t.car.speed)>4.1});
  t.step(165,{brake:true});
  assert.ok(Math.abs(t.loc().b-goal)<1.4,'stalled at '+t.loc().b+' on the way to '+goal);
}

test('the Battery ramps connect all eight decks at wheel height and the exit takes one payment',()=>{
  const t=garage(true),{sim,car,loc,step,f,set,q}=t;
  assert.equal(f.levels,8);
  assert.ok(f.incline);
  for(let i=0;i<7;i++){
    set(f.lane,i?4.5:-6,i);
    drive(t,q.end+3,1);
    assert.equal(levelAt(f,car.y),i+1);
    const ticket=car.parkingTicket;
    assert.ok(ticket);
    assert.ok(car.wheelHeights.every(h=>Math.abs(h-(i+1)*f.rise-f.floor)<.05));
    const bay=f.spaces.find(s=>s.level===i+1);
    set(bay.a,bay.b,i+1);step(2);
    assert.equal(savedTicket(car.parkingTicket).bay,bay.label);
    assert.ok(!sim.sites.visit().price);
    assert.ok(sim.sites.headroom(car.x,car.z,car.y)>2.5);
    assert.equal(car.parkingTicket,ticket);
  }
  for(let i=7;i>0;i--){
    set(f.lane,q.end+4,i);
    drive(t,4,-1);
    assert.equal(levelAt(f,car.y),i-1);
  }
  assert.ok(loc().b>3 && sim.sites.interact());
  assert.ok(!sim.sites.interact());
  step(130);
  drive(t,-6,-1);
  assert.ok(!car.parkingTicket && !car.damage);
});

test('cars stack in the same plan coordinates without touching or falling to the first level',()=>{
  const {sim,f,car,set,step}=garage(true);
  const bays=f.spaces.filter(s=>s.label.endsWith('-01'));
  assert.equal(bays.length,8);
  assert.equal(sim.syncParkedCars(bays),8);
  step(4);
  assert.equal(new Set(sim.cars.filter(c=>c!==car).map(c=>levelAt(f,c.y))).size,8);
  set(f.lane,f.depth-4,6);step(10);
  assert.equal(levelAt(f,car.y),6);
  assert.ok(!sim._vehicleHit(car));
});

test('an oblique garage carries a car continuously, closes each landing and can be called back on foot',()=>{
  const t=garage(),{site,sim,car,p,step,pos,set,q,f}=t;
  assert.ok(f.depth>38 && f.skew>.2 && f.lift);
  assert.ok(f.spaces.some(s=>s.parallel && s.level===0));
  set(f.lane,-5);
  drive(t,(q.start+q.end)/2,1);
  const lift=site.lift;
  assert.equal(lift.visit(sim).select,0);
  const gate=pos(f.lane,q.start,0);
  assert.ok(!sim.isBlocked(gate.x,gate.z,.34,{baseHeight:gate.y}));
  let options;
  sim.sites.interact((title,rows,pick,o)=>options={rows,pick,...o});
  assert.equal(options.rows.length,3);
  options.pick(options.rows[0]);
  step(22);
  assert.ok(!options.available() && lift.closed(0));
  assert.ok(sim.isBlocked(gate.x,gate.z,.34,{baseHeight:gate.y}));
  assert.equal(sim.interact(),false);
  for(let i=0;i<1050;i++){
    const y=car.y;
    step(1,{forward:1});
    assert.ok(car.y-y<.049 && car.y>=y-.0001);
    if(!q.trip)break;
  }
  assert.equal(q.level,3);
  assert.equal(levelAt(f,p.y),3);
  assert.ok(lift.closed(0) && !lift.closed(q.height));
  drive(t,q.start-5,-1);
  assert.equal(levelAt(f,car.y),3);
  assert.ok(sim.interact());step(380);
  assert.equal(p.mode,'walk');
  Object.assign(p,pos(f.lane,q.start-1));
  assert.equal(sim.sites.visit().call,0);
  assert.ok(sim.sites.interact());
  step(1050);
  assert.equal(q.level,0);
  assert.equal(levelAt(f,car.y),3);
});

test('a saved car returns to the correct floor when the building streams back in',()=>{
  const {p,sim,f,site,car,set,step}=garage(true);
  car.parkingTicket={site:f.id,entered:200};
  const s=f.spaces.find(v=>v.level===5);
  set(s.a,s.b,5);step(3);
  car.parkingTicket=savedTicket(car.parkingTicket);
  assert.equal(car.parkingTicket.level,5);
  p.mode='walk';p.vehicleId=null;car.controlled=false;
  sim.sites.set([]);car.y=0;
  sim.sites.set([site]);
  assert.equal(levelAt(f,car.y),5);
  assert.equal(savedTicket({...car.parkingTicket,level:21}).level,undefined);
  assert.equal(savedTicket({...car.parkingTicket,level:-3}).level,undefined);
});

test('the chase lens can see under the ramp signs at either landing',async()=>{
  const {chaseVehicle}=await import('../dist/car-camera.js');
  const {sim,car,f,pos,q}=garage(true);
  for(const dir of [1,-1])for(const fps of [15,60,144]){
    const eye={},anchor={};
    const count=Math.ceil((q.end+13)*fps/6);
    car.velocityX=-6*f.nx*dir;car.velocityZ=-6*f.nz*dir;
    for(let n=0;n<count;n++){
      const b=dir===1?n*6/fps-7:q.end+6-n*6/fps;
      const spot=pos(f.lane,b);
      const sample=sim.sites.surfaceAt(spot.x,spot.z,{referenceHeight:b<q.start?f.floor:f.floor+f.rise*.5});
      Object.assign(anchor,spot,{height:b>=q.end?f.floor+f.rise:sample?.elevation??f.floor});
      chaseVehicle(eye,anchor,car,sim,null,()=>0,spot.angle,.25,9,1/fps,n===0);
      const at=roomLocal(f,eye.x,eye.z);
      if(Math.abs(at.b-q.start)<.5)assert.ok(eye.y<f.floor+f.clearHeight-.66);
    }
  }
});
