import test from 'node:test';
import assert from 'node:assert/strict';
import {drivingCity} from './fixtures/parked-cab.js';
import {receiveImpulse,stepImpulse,startTumble} from '../dist/character-physics.js';

const office={x:56,z:11,name:'Park'};
function bail(speed,angle=0,buildings=[]){
  const sim=drivingCity({bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},
    roads:[],buildings,spawn:{x:0,z:0,angle},missionPoints:[office]});
  assert.ok(sim.interact());
  const car=sim.cars.find(c=>c.controlled);
  sim.cars=[car];
  car.speed=speed;
  assert.ok(sim.interact());
  return {p:sim.player,car,sim};
}

test('seat release follows the rolling car, clears the door and responds to exit speed',()=>{
  for(const speed of [5,8,13,24,-10]){
    const {p,car,sim}=bail(speed,1.24);
    const start={x:p.x,z:p.z};
    let peak=0,span=0;
    const clips=new Set();
    let old=start,last=0;
    for(let i=0;i<480;i++){
      sim.step({},1/120);
      peak=Math.max(peak,p.y);
      if(p.move){
        span=Math.max(span,Math.hypot(car.x-p.x,car.z-p.z));
        assert.ok(car.doorOpen>=last);
        last=car.doorOpen;
        assert.ok(Math.hypot(p.x-old.x,p.z-old.z)<(Math.abs(speed)+10)/120);
      }
      old={x:p.x,z:p.z};
      clips.add(p.reaction?.clip);
    }
    assert.ok(peak<.14,'no upward launch');
    assert.equal(last,1);
    assert.ok(span>1.82 && span<2.06);
    assert.equal(clips.has('roll'),speed>10);
    assert.equal(clips.has('knocked'),speed===8 || speed<0);
    assert.equal(clips.has('getUp'),speed!==5);
    assert.ok(p.grounded && !p.move && !p.reaction);
    assert.equal(sim.health,100,'no collision with the car being exited');
    assert.ok(Math.hypot(car.x-start.x,car.z-start.z)>2);
  }
});

test('braking before the body clears the door changes the landing',()=>{
  const {p,car,sim}=bail(18);
  for(let i=0;i<18;i++)sim.step({},1/120);
  assert.ok(p.move);
  car.velocityX=car.velocityZ=car.speed=0;
  car._loose=0;car.parked=true;
  for(let i=0;i<128;i++){
    sim.step({},1/120);
    assert.ok(!p.reaction?.roll);
  }
  assert.ok(p.grounded);
});

test('downhill sliding retains friction at different refresh rates but releases on a ledge',()=>{
  function slide(fps,slope,ledge=Infinity){
    const actor={x:0,z:0,y:0};
    const r=receiveImpulse(actor,0,21,{fall:true});
    startTumble(r,21,1);
    let leftGround=false;
    for(let i=0;i<4*fps && actor.reaction;i++){
      stepImpulse(actor,1/fps,(_,x,z)=>({x,z}),a=>-slope*a.z-(a.z>ledge?2:0));
      if(actor.z>1 && r.clearance>.71)leftGround=true;
    }
    assert.equal(actor.reaction,null);
    return {z:actor.z,leftGround};
  }
  const flat=slide(60,0);
  for(const fps of [12,24,30,60,120])for(const slope of [-.091,.037,.121]){
    const down=slide(fps,slope);
    assert.ok(Math.abs(down.z-flat.z)<.93,[fps,slope,down.z,flat.z].join(' '));
    assert.ok(!down.leftGround);
    assert.equal(slide(fps,slope,2.1).leftGround,true);
  }
});
