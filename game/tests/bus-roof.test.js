import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation} from '../dist/simulation.js';
import {worldPoint,localPoint} from '../dist/subway-space.js';
import {ROOF_Y,AC_Y,busTop,tryBusClimb} from '../dist/bus-roof.js';

function stop(x=1.72,z=0,angle=-Math.PI/2){
  const sim=new Simulation({bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},roads:[],buildings:[],spawn:{x:0,z:0,angle:0}});
  sim.cars=[];sim.moves=true;
  const player=sim.player,bus={x:3,y:0,z:5,angle:.58,id:'citybus:17/7833',speed:0,bus:true};
  sim.setRoadBuses([bus]);
  Object.assign(player,worldPoint(bus,x,0,z),{angle:bus.angle+angle,grounded:true});
  const step=(jump=false)=>{
    bus.z+=Math.cos(bus.angle)*bus.speed/120;bus.x+=Math.sin(bus.angle)*bus.speed/120;
    sim.step({handbrake:jump},1/120);
  };
  return {sim,player,bus,step};
}

test('a jump at either side or end reaches the real roof and the raised unit',()=>{
  for(const [x,z,angle,expected] of [
    [1.72,.4,-Math.PI/2,AC_Y],[-1.72,3,Math.PI/2,ROOF_Y],
    [0,6.39,Math.PI,ROOF_Y],[.1,-6.42,0,ROOF_Y],
  ]){
    const {player,bus,step}=stop(x,z,angle);
    step(true);
    assert.equal(player.move?.support.id,bus.id);
    assert.equal(player.move.kind,'climb');
    const {T,grip}=player.move;
    assert.ok(T>1.75 && T<2.36 && grip.y===ROOF_Y);
    const edge=localPoint(bus,grip);
    assert.ok(Math.abs(Math.max(Math.abs(edge.x)-1.28,Math.abs(edge.z)-6)+.028)<1.e-6);
    let previous=0,lift=0;
    for(let i=0;i<310;i++){
      step();
      if(player.move){
        assert.ok(player.move.phase>=previous && player.move.phase<=1);
        previous=player.move.phase;
        if(previous>.191 && previous<.24)lift=player.y;
      }
    }
    assert.ok(lift>.76 && lift<1.26 && player.grounded);
    assert.equal(player.y,expected);
    assert.equal(busTop(bus,player.x,player.z),expected);
    assert.equal(player.standing.id,bus.id);
  }
});

test('an occupied bus can pull away during the climb, turn underfoot and carry a vertical jump',()=>{
  const {bus,player,step}=stop();
  step(true);
  let before;
  for(let i=0;i<450;i++){
    if(i===120)bus.speed=3.6;
    if(i>140 && i<401)bus.angle+=.004;
    step();
    if(i===245)before=localPoint(bus,player);
  }
  const check=()=>{
    const local=localPoint(bus,player);
    assert.ok(Math.hypot(before.x-local.x,before.z-local.z)<.001);
    assert.ok(player.standing?.bus && Math.abs(player.angle-bus.angle+Math.PI/2)<.001);
    assert.ok(player.speed<.002);
  };
  check();
  step(true);
  assert.ok(!player.grounded && player.vy>3 && !player.standing);
  assert.ok(Math.abs(Math.hypot(player.velocityX,player.velocityZ)-3.6)<.001);
  for(let i=0;i<144;i++)step();
  check();
  assert.equal(player.airCarry,null);
});

test('leave the roof on foot with forward momentum, fall, and recover on the street',()=>{
  const {bus,player,sim,step}=stop();
  step(true);
  for(let i=0;i<270;i++)step();
  bus.speed=4;
  const s=Math.sin(bus.angle),c=Math.cos(bus.angle);
  for(let i=0;i<130 && player.grounded;i++){
    bus.x+=s/30;bus.z+=c/30;
    sim.step({moveX:c,moveZ:-s},1/120);
  }
  assert.ok(!player.grounded && !player.standing && player.y>2.8);
  assert.ok(Math.abs(player.velocityX*s+player.velocityZ*c-4)<.12);
  for(let i=0;i<640;i++)step();
  assert.ok(player.grounded && !player.move && !player.standing && !player.reaction);
  assert.equal(player.y,0);
});

test('boarding, height, reach, headroom and lost services do not produce phantom roofs',()=>{
  const {bus,player,sim,step}=stop();
  bus.speed=8;
  assert.ok(!tryBusClimb(sim));
  bus.speed=0;bus.y=7;
  assert.ok(!tryBusClimb(sim));
  bus.y=0;sim.busPassenger={};
  assert.ok(!tryBusClimb(sim));
  sim.busPassenger=null;player.angle+=Math.PI;
  assert.ok(!tryBusClimb(sim));
  player.angle-=Math.PI;
  const original=sim.isBlocked;
  sim.isBlocked=(x,z,r,options)=>options?.baseHeight>2;
  assert.ok(!tryBusClimb(sim));
  sim.isBlocked=original;
  step(true);
  for(let i=0;i<110;i++)step();
  assert.ok(player.move && player.y>1);
  bus.x+=70;
  step();
  assert.ok(!player.move && !player.standing && player.x<10);
  for(let i=0;i<490;i++)step();
  assert.ok(player.grounded && player.y===0 && player.x<10);
});
