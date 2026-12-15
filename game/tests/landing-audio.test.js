import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation} from '../dist/simulation.js';
import {jumpStep} from '../dist/jump-motion.js';
import {WorldSounds} from '../dist/world-sounds.js';
import {receiveImpulse,startTumble,stepImpulse} from '../dist/character-physics.js';

function recorder(){
  const played=[];
  const audio=Object.assign(Object.create(WorldSounds.prototype),{
    playing:true,play(key,actor,level){played.push({key,level,dy:actor.y,phase:actor.reaction?.roll?.phase});},
    variation:key=>key,
  });
  return {played,audio};
}

test('player impacts follow ground contact and do not repeat through a pause or recovery',()=>{
  for(const hz of [12,30,60]){
    const {audio,played}=recorder();
    const p={x:0,y:5,z:0,vy:-9,mode:'walk'};
    const r=receiveImpulse(p,1,1,{fall:true});
    for(let i=0;i<4*hz && p.reaction;i++){
      stepImpulse(p,1/hz,(_,x,z)=>({x,z}),()=>0);
      audio.fallContact(p);audio.fallContact(p);
      audio.playing=false;audio.fallContact(p);audio.playing=true;
    }
    assert.equal(r.grounded,true);
    assert.ok(played.every(e=>e.dy===0));
    assert.equal(played.filter(e=>e.key==='fall').length,1);
    assert.equal(played.filter(e=>e.key==='cloth').length,1);
  }
});

test('a shoulder roll has a separate catch, weight transfer and cloth movement',()=>{
  const {audio,played}=recorder(),p={x:0,y:0,z:0,mode:'walk'};
  const r=receiveImpulse(p,0,12,{fall:true});
  startTumble(r,12,-1);
  for(let i=0;i<300 && p.reaction;i++){
    stepImpulse(p,1/60,(_,x,z)=>({x,z}),()=>0);
    audio.fallContact(p);
  }
  assert.deepEqual(played.map(e=>e.key),['bagHit','fall','cloth','cloth']);
  assert.ok(played[0].phase<.31 && played[1].phase>.48 && played[1].phase<.68);
});

test('a contact between two airborne frames still sounds at ground level and restarts the flight',()=>{
  const sim=new Simulation({spawn:{x:0,z:0},roads:[],buildings:[],missionPoints:[],
    bounds:{minX:-20,minZ:-20,maxX:20,maxZ:20},sampleSurface:()=>({elevation:3})});
  const {audio,played}=recorder();
  const p=sim.player;
  Object.assign(p,{y:3.12,grounded:false,vy:-3.78});
  const airborne=jumpStep(null,{...p,jump:true},.08,.21);
  audio.feet(sim,sim.elapsed,0);
  sim.step({jumpPressed:true},.15);
  assert.ok(!p.grounded && p.vy>3 && p.touchdown.impact>4);
  assert.ok(p.touchdown.age>.09 && p.touchdown.age<.14);
  const next=jumpStep(airborne,{...p,jump:true,landingAge:p.touchdown.age,impact:p.touchdown.impact},.15,.5);
  assert.ok(next!==airborne && next.drive && next.age<.1);
  audio.feet(sim,sim.elapsed,0);
  audio.feet(sim,sim.elapsed,0);
  sim.step({},.09);
  audio.feet(sim,sim.elapsed,1);
  assert.deepEqual(played.map(e=>e.key),['hard','cloth']);
  assert.ok(played.every(e=>e.dy===3));
  sim.step({},.25);
  assert.equal(p.touchdown,null);
});

test('the surface and weight are taken from the touchdown, even when the next frame was slow',()=>{
  let quiet=0;
  for(const [kind,impact] of [['wood',3],['metalStep',6],['tile',7]]){
    const {audio,played}=recorder();
    const p={x:0,y:.4,z:0,mode:'walk',vy:-1,grounded:false};
    const sim={player:p};
    audio.feet(sim,0,0);
    p.touchdown={x:0,y:.1,z:0,age:.08,impact,floor:kind,metal:kind==='metalStep'};
    p.grounded=true;p.y=.1;
    audio.feet(sim,.15,0);
    audio.feet(sim,.17,0);
    assert.deepEqual(played.map(e=>e.key),impact<=4?[kind,'cloth']:[kind,'fall','cloth']);
    assert.ok(played[0].level>quiet);
    quiet=played[0].level;
  }
});
