import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation} from '../dist/simulation.js';
import {PierFishing,SPECIES,fishFor,tackleHint,castLane} from '../dist/fishing.js';

const water={level:0,bed:-5};
const waterAt=(x,z)=>z>1.55?water:null;
function pier(seed=175342){
  const sim=new Simulation({bounds:{minX:-300,maxX:300,minZ:-350,maxZ:350},roads:[],buildings:[],
    missionPoints:[],spawn:{x:0,z:0,angle:0},sampleSurface:()=>({kind:'pier',elevation:1.61}),waterColumn:waterAt});
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const fishing=sim.fishing=new PierFishing(sim,{random});
  const run=(seconds,input={})=>{for(let i=0;i<Math.ceil(seconds*30);i++)sim.step(input,1/30);};
  function until(stage){
    for(let i=0;i<600;i++){
      if(fishing.active?.stage===stage)return;
      run(1/30);
    }
    assert.fail('Never reached '+stage+' from '+fishing.active?.stage);
  }
  assert.ok(fishing.start(0));
  function cast(seconds=.82){
    fishing.press();run(seconds);fishing.release();
    assert.equal(fishing.active.stage,'cast');
    until('wait');
  }
  return {sim,run,until,cast,fishing,r:fishing.active};
}

test('a short cast, long cast and angled cast land in a continuous lane of water',()=>{
  const {sim,cast,run,r,fishing}=pier();
  const initial=r.target;
  run(.32,{turn:1});
  assert.ok(r.angle<0 && r.target.x<0);
  assert.ok(fishing.changeBait());
  cast(.3);
  assert.ok(r.line<initial.distance && r.target.x<0);
  assert.ok(!fishing.changeBait());
  assert.equal(sim.moveEvents.filter(x=>x.waterEffect).length,1);
  fishing.press();assert.equal(r.stage,'miss');assert.match(r.message,/Too soon/);
  fishing.press();cast(1.18);assert.ok(r.line>initial.distance);
  const lane=castLane(r.origin,0,(x,z)=>z>11 && z<12?null:waterAt(x,z));
  assert.ok(lane.max<=11);
  assert.equal(castLane(r.origin,0,waterAt,(x,z)=>z>4),null);
  assert.equal(castLane({...r.origin,y:20},0,waterAt),null);
  const inland=()=>null;
  assert.equal(castLane(r.origin,0,inland),null);
});

test('a nibble is not a strike and a single cast cannot score twice',()=>{
  const {fishing,r,run,until,cast}=pier();
  cast();
  run(r.bite-1.54);
  assert.ok(r.nibble);assert.equal(r.stage,'wait');
  until('bite');assert.match(tackleHint(r,0)[0],/Strike/);
  until('miss');assert.match(r.message,/spat/);
  assert.deepEqual(fishing.log,{});
  until('ready');
  // Tapping twice is an alternative to holding the button.
  fishing.press();fishing.release();run(.6);fishing.press();assert.equal(r.stage,'cast');
  run(1,{forward:-1,moveZ:-1});assert.equal(fishing.active,null);
});

test('excess load, sustained slack and a sudden interruption all have consequences',()=>{
  for(const failure of ['break','slip','push']){
    const {fishing,r,sim,run,until,cast}=pier(82308);
    cast();until('bite');fishing.press();
    if(failure==='push'){
      sim.player.x+=.72;run(.1);assert.equal(fishing.active,null);continue;
    }
    if(failure==='break')fishing.press();
    until('miss');assert.match(r.message,failure==='break'?/snapped/:/slipped/);
    assert.deepEqual(fishing.log,{});
  }
});

test('reeling between runs, bracing and releasing records personal bests across a save',()=>{
  const {fishing,r,sim,run,until,cast}=pier(423101);
  for(let n=1;n<=2;n++){
    cast();until('bite');fishing.press();
    for(let tick=0;tick<800 && r.stage==='fight';tick++){
      if(r.reeling===r.activeRun){fishing.press();fishing.release();}
      run(1/30,{turn:r.activeRun?-r.side:0});
      assert.ok(Number.isFinite(r.float.x));
    }
    until('landed');
    assert.ok(fishing.log[r.fish.species.id].weight>=r.fish.weight);
    assert.match(tackleHint(r,0)[1],/lb/);run(.4);
    assert.equal(Object.values(fishing.log).reduce((sum,x)=>sum+x.count,0),n);
    fishing.press();until('ready');
  }
  const restored=new PierFishing(sim);
  restored.restore({...JSON.parse(JSON.stringify(fishing.log)),shark:{weight:123}});
  assert.deepEqual(restored.log,fishing.log);
  restored.restore({scup:{count:-1,weight:NaN},fluke:'fish'});
  assert.deepEqual(restored.log,{});
});

test('a range of depth, presentation and time of day can reach every local species',()=>{
  let seed=1519;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const seen=new Set();
  for(let i=0;i<640;i++){
    const f=fishFor(random,i%3,random()*24+5,random()*6,i%24);seen.add(f.species.id);
    assert.ok(f.length>=f.species.low && f.length<=f.species.high && f.weight>0);
    if(i%3===1)assert.ok(!['tautog','toadfish'].includes(f.species.id));
  }
  assert.equal(seen.size,SPECIES.length);
});
