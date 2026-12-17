import test from 'node:test';
import assert from 'node:assert/strict';
import {clearDoor} from '../dist/door-clearance.js';
import {carPoint,doorMotion} from '../dist/car-door.js';
import {beginEntry,stepMove} from '../dist/player-moves.js';
import {doorFrame,DOOR_SWING} from '../dist/door-hardware.js';
import {drivingCity} from './fixtures/parked-cab.js';

function kerb(angle=0){
  const sim=drivingCity({bounds:{minX:-300,maxX:300,minZ:-300,maxZ:300},
    roads:[],buildings:[],missionPoints:[],spawn:{x:0,z:0,angle:0}});
  const car=sim.ownedCab,posts=[];
  Object.assign(car,{x:0,z:0,y:0,angle,speed:0,_driven:true});
  Object.assign(sim.player,carPoint(car,1.65,-1.19),{angle,y:0});
  sim.cars=[car];sim.moves=true;
  sim.isBlocked=(x,z,r,probe)=>posts.some(p=>Math.hypot(x-p.x,z-p.z)<r+.12 && !(probe?.baseHeight>=p.h));
  return {car,sim,post:(x,z,h=1.2)=>posts.push({...carPoint(car,x,z),h})};
}

test('a post limits the sweep on entry and exit without blocking the driver',()=>{
  for(const yaw of [0,.71,-1.64]){
    const {car,sim,post}=kerb(yaw);
    post(1.65,.3);
    const normal=doorFrame(sim,car,1).swing;
    assert.ok(beginEntry(sim,car));
    for(const kind of ['door','getOut']){
      const move=sim.player.move,f=move.access;
      assert.equal(move.kind,kind);
      assert.ok(f.swing>.29 && f.swing<normal && f.squeeze>.2);
      assert.equal(f.side,1);
      let peak=0;
      for(let i=0;i<150 && sim.player.move;i++){
        stepMove(sim,1/45);
        const angle=car.doorOpen*DOOR_SWING;
        peak=Math.max(car.doorOpen,peak);
        for(let depth=0;depth<=f.hinge-f.latch;depth+=.04){
          const point=carPoint(car,f.w+depth*Math.sin(angle),f.hinge-depth*Math.cos(angle));
          assert.ok(!sim.isBlocked(point.x,point.z,.032));
        }
        assert.ok(!sim.isBlocked(sim.player.x,sim.player.z,.245));
      }
      assert.ok(peak>normal*.31);assert.ok(!sim.player.move);
      if(kind==='door'){assert.equal(sim.player.mode,'drive');assert.ok(sim.interact());}
    }
    assert.equal(sim.player.mode,'walk');
  }
});

test('an obstruction behind the latch changes the stance and the trajectory of the hips',()=>{
  const {car,sim,post}=kerb();
  post(1.4,-.2);
  assert.ok(beginEntry(sim,car));
  const move=sim.player.move;
  assert.equal(move.left,1);assert.ok(move.access.standZ<-.34);
  for(let i=0;i<=100;i++){
    const p=doorMotion({...move,t:move.T*i/100});
    assert.ok(!sim.isBlocked(p.x,p.z,.245));
  }
});

test('a sealed side sends an empty-car driver round the end but never through an occupant or wall',()=>{
  const {car,sim,post}=kerb();
  post(1.25,.33);
  assert.ok(beginEntry(sim,car));
  assert.equal(sim.player.move.left,-1);
  assert.ok(sim.player.move.approach?.length>=3);
  sim.player.move=null;
  assert.equal(beginEntry(sim,car,{side:1,along:0}),false);
  post(-1.25,.33);
  assert.equal(beginEntry(sim,car),false);
  assert.equal(sim.player.move,null);
});

test('a curb below the door skin does not prevent the door from swinging',()=>{
  const {car,sim,post}=kerb();
  post(1.65,.3,.12);
  assert.equal(clearDoor(sim,car,1).swing,doorFrame(sim,car,1).swing);
});
