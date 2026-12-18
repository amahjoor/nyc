import test from 'node:test';
import assert from 'node:assert/strict';
import {Object3D,Vector3} from '../dist/vendor/three.module.min.js';
import {Simulation} from '../dist/simulation.js';
import {placeCycle} from '../dist/cycling.js';
import {mountedBike,driveBike,rollBike} from '../dist/bicycle-motion.js';

function mount(hz=30){
  const sim=new Simulation({bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},buildings:[],roads:[],missionPoints:[],spawn:{x:0,z:0}});
  sim.dockedBikes=[{id:'West St',x:0,z:0,y:0,angle:0}];
  assert.ok(sim.interact());
  const p=sim.player,m=sim.bike.motion;
  const run=(t,input)=>{for(let i=0;i<Math.round(t*hz);i++)sim.step(input,1/hz);};
  return {sim,p,m,run};
}

test('brake, plant both feet and steer backwards, keeping the pedals still',()=>{
  const {run,p,m}=mount();
  run(2,{forward:1});
  assert.ok(p.speed>4);
  run(1.4,{handbrake:true});
  assert.equal(p.speed,0);
  const {z}=p,phase=m.phase,travel=m.travel;
  run(.2,{forward:-1});
  assert.equal(p.z,z);
  run(2,{forward:-1,turn:1});
  assert.ok(p.angle>.6 && p.x<-.6 && p.z<z-.7);
  assert.ok(p.speed< -1.2 && p.speed> -1.5 && m.shuffle>4 && m.backing>.95);
  assert.equal(phase,m.phase);
  assert.ok(m.travel<travel-1.8);
  run(.65,{});
  assert.equal(p.speed,0);
});

test('pedal into a wheelie, coast with the crank stopped, lower with the brake',()=>{
  const frames=[];
  for(const hz of [15,30,60,144]){
    const {run,p,m}=mount(hz);
    run(1,{wheelie:true});
    assert.equal(m.lift,0);
    run(2,{forward:1,wheelie:true});
    assert.ok(m.lift>.61 && m.lift<.86);
    assert.ok(m.travel>m.frontTravel+.3);
    frames.push([p.speed,p.z,m.phase,m.lift]);
    run(.4,{handbrake:true});
    assert.ok(m.lift<.03);
    run(.75,{});
    const phase=m.phase;
    run(1,{});
    assert.equal(phase,m.phase);
    assert.ok(p.speed>0);
  }
  for(const frame of frames)assert.deepEqual(frame,frames[0]);
});

test('passive downhill speed and freewheeling follow the terrain normal',()=>{
  const roll=grade=>{
    const b=mountedBike(),p={speed:4,angle:0};
    for(let i=0;i<360;i++){
      driveBike(p,b,{forward:0,turn:0},grade,0,1/120);
      rollBike(b,p.speed,1/120);
    }
    assert.equal(b.phase,0);
    return p.speed;
  };
  assert.ok(roll(-.14)>5.6 && roll(.14)<.1);
});

test('both scales pivot through the rear axle on a banked slope',()=>{
  for(const scale of [.89,1.11])for(const grade of [0,-.16,.19]){
    const bike=new Object3D(),at={x:35,y:1.5,z:12,angle:-1.03};
    const point=z=>bike.localToWorld(new Vector3(0,.345,z));
    bike.scale.setScalar(scale);
    placeCycle(bike,at,scale,.14,grade);
    const rear=point(-.52),front=point(.52);
    placeCycle(bike,at,scale,.14,grade,.71);
    assert.ok(point(-.52).distanceTo(rear)<1e-6);
    assert.ok(point(.52).y>front.y+.49);
  }
});
