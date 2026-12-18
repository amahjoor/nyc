import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation} from '../dist/simulation.js';
import {indoorTarget,stepInRoom} from '../dist/room-combat.js';
import {roomPoint,roomLocal} from '../dist/room.js';

function setup(skew=0){
  const sim=new Simulation({bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},roads:[],buildings:[],spawn:{x:0,z:0,angle:0}});
  const plan={kind:'bar',width:6,depth:7,x:0,z:0,tx:1,tz:0,nx:0,nz:-1,skew,things:[],place:{id:1},staff:[],seats:[]};
  const target={x:0,y:1.4,z:3,look:{height:1.72}};
  sim.doorway={plan,floor:1.4,actors:[target]};
  sim.enterRoom(plan,{a:0,b:.34});
  const [x,z]=roomPoint(plan,0,2);
  Object.assign(sim.player,{x,y:1.4,z,angle:0,grounded:true});
  Object.assign(target,{x,z:z+1.08});
  return {sim,player:sim.player,plan,target};
}

test('a restaurant uses the real room floor and walls through the windup and contact frame',()=>{
  for(const skew of [-.35,0,.43]){
    for(const blocked of [false,true]){
      const {sim,player,target,plan}=setup(skew);
      if(blocked)plan.things.push({a:0,b:2.52,h:2.1,solid:true,w:3,d:.15});
      assert.equal(indoorTarget(sim),blocked?undefined:target);
      assert.ok(sim.fight(target,'light'));
      for(let i=0;i<12;i++){
        sim.elapsed+=sim.meleeAction.timing.contact/12;
        sim._guideStrike(sim.meleeAction.timing.contact/12);
      }
      assert.equal(!!sim.meleeAction.point,!blocked);
      assert.ok(player.z<=2.22 || !blocked);
      assert.equal(player.y,1.4);
    }
  }
});

test('a counter stops a low kick and a dodge, high clear punches still work',()=>{
  const {sim,player,plan}=setup();
  plan.things.push({a:0,b:2.47,w:4,d:.3,h:1,solid:true});
  assert.ok(sim.clearStrikePath({limb:'hand'},{x:0,y:2.88,z:3}));
  assert.ok(!sim.clearStrikePath({limb:'foot'},{x:0,y:1.56,z:3}));
  const hit=stepInRoom(sim.room,player,0,4);
  assert.ok(hit.z<=2.32);
  assert.equal(sim.room.b,roomLocal(plan,hit.x,hit.z).b);
  assert.ok(sim.dodge(-1));
});

test('sitting, non-dining venues and robbery sequences keep their existing controls',()=>{
  const {sim,target}=setup();
  sim.seat={};assert.ok(!sim.fight(target));
  sim.seat=null;sim.doorway.take={};assert.ok(!sim.fight(target));
  sim.doorway.take=null;sim.room.kind='shop';assert.ok(!sim.fight(target));assert.ok(!sim.kick(target));
});