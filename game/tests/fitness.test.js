import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation} from '../dist/simulation.js';
import {planRoom,planUpstairs} from '../dist/interiors.js';
import {menuFor} from '../dist/menu.js';

const place={id:'mercer',kind:'gym',name:'Equinox',x:0,z:0};
const door={x:0,z:0,nx:0,nz:1,tx:1,tz:0,width:9,building:{height:12},place};
const pass=menuFor(place).find(t=>t.name==='Day pass');

function club(){
  const sim=new Simulation({bounds:{minX:-500,minZ:-500,maxX:500,maxZ:500},
    roads:[],buildings:[],missionPoints:[],spawn:{x:0,z:2,angle:Math.PI}});
  const plan=planRoom(door);
  sim.doorway={plan,actors:[],floor:0};
  assert.ok(sim.enterRoom(plan,{a:0,b:.6}));
  sim.sites.minutes=()=>sim.minute;
  sim.minute=18*60;
  return sim;
}

test('pay once for both floors at a single gym, even overnight or after a save',()=>{
  const sim=club(),fitness=sim.fitness;
  assert.equal(pass.effect,'dayPass');
  assert.ok(!sim.buy(pass));
  assert.equal(fitness.remaining(),0);
  sim.cash=80;
  assert.ok(!sim.buy(pass,{street:true}));
  assert.ok(!sim.buy(pass,{place:{...place,id:'other'}}));
  let sales=0;
  const sale=()=>sales++;
  assert.ok(sim.buy(pass,{sale}));
  assert.equal(fitness.remaining(),1440);
  assert.ok(!sim.pep);
  assert.deepEqual(Object.keys(sim.shopping.inventory),[]);
  sim.room=planUpstairs(sim.doorway.plan);
  sim.minute+=480;
  assert.ok(!sim.buy(pass,{sale}));
  assert.deepEqual([sim.cash,sim.spent,sales],[55,25,1]);
  assert.equal(fitness.remaining(),960);
  const next=club();next.minute=sim.minute;
  next.fitness.restore(JSON.parse(JSON.stringify(fitness.record())));
  assert.equal(next.fitness.remaining(),960);
  assert.equal(next.fitness.remaining({...place,id:'other'}),0);
  next.minute+=960;
  assert.equal(next.fitness.remaining(),0);
  assert.deepEqual(next.fitness.record().passes,[]);
  next.cash=25;
  assert.ok(next.buy(pass));
  assert.equal(next.cash,0);
});

test('malformed, expired and impossible gym passes are discarded',()=>{
  const sim=club(),key=place.id;
  sim.fitness.restore({passes:[null,{},['',2000],[key,NaN],[key,1e9],[key,Infinity],[key,870]]});
  assert.equal(sim.fitness.remaining(),0);
});

test('progress survives a save, rests between repeated sets and never rewrites the character preset',()=>{
  const sim=club(),f=sim.fitness,base={muscle:.04,dials:{'nose-scale':.28,'torso-vshape-decr-incr':.94}};
  const push={stat:'strength',reps:6},bike={stat:'cardio',reps:8};
  assert.equal(f.build(base),base);
  assert.ok(f.free);
  assert.equal(f.status(push.stat),'ready');
  assert.deepEqual(f.finish(push,6,false),{stat:'strength',gain:7,value:7,grew:true});
  assert.equal(f.status(bike.stat),'pass');
  assert.ok(!f.free);
  sim.cash=30;
  assert.ok(sim.buy(pass));
  assert.equal(f.status(push.stat),'rest');
  assert.equal(f.status(bike.stat),'ready');
  sim.minute+=3;
  assert.equal(f.status(push.stat),'ready');
  f.finish(bike,4,false);
  assert.ok(f.stride>1 && f.impact>1 && f.resistance>1);
  const saved=JSON.parse(JSON.stringify(f.record())),other=club().fitness;
  other.sim.minute=sim.minute;
  other.restore(saved);
  assert.equal(other.done,2);assert.equal(other.reps,14);
  assert.deepEqual(other.build(base),f.build(base));
  assert.ok(other.build(base).muscle>base.muscle);
  assert.equal(other.build(base).dials['nose-scale'],.28);
  assert.equal(other.build(base).dials['torso-vshape-decr-incr'],1);
  assert.deepEqual(base,{muscle:.04,dials:{'nose-scale':.28,'torso-vshape-decr-incr':.94}});
  for(let n=0;n<4;n++){sim.minute+=4;f.finish(push,6,true);}
  assert.equal(f.status(bike.stat),'tomorrow');
  assert.equal(f.finish(bike,8,false),undefined);
  sim.minute+=1440;
  assert.equal(f.done,0);assert.ok(f.free);
  assert.equal(f.status(push.stat),'ready');
  assert.equal(f.sets,6);
});

test('a trained player runs faster, has capped bonuses and gains no benefit from invalid numbers',()=>{
  const run=stats=>{
    const sim=club();
    sim.room=null;sim.doorway=null;
    sim.fitness.restore({stats});
    for(let i=0;i<60;i++)sim.step({moveZ:1,run:true},1/60);
    return sim;
  };
  const base=run({strength:NaN,boxing:'100',cardio:-50}),strong=run({strength:9999,boxing:100,cardio:100});
  assert.deepEqual(base.fitness.stats,{strength:0,cardio:0,boxing:0});
  assert.ok(strong.player.speed>base.player.speed);
  assert.ok(strong.player.speed/base.player.speed<=1.091);
  assert.equal(strong.fitness.impact,1.5);
  assert.ok(Math.abs(strong.fitness.resistance-1.45)<1e-6);
  assert.equal(strong.fitness.build({muscle:.88}).muscle,1);
});

test('recovery completes after active play if the business clock is still catching up',()=>{
  const sim=club(),f=sim.fitness;
  f.issue(sim.room.place);
  sim.elapsed=100;
  f.finish({stat:'cardio',reps:8},7,false);
  sim.elapsed+=8;
  assert.equal(f.status('cardio'),'rest');
  sim.elapsed+=1;
  assert.equal(f.status('cardio'),'ready');
  const later=club();
  later.fitness.restore(f.record());
  assert.equal(later.fitness.status('cardio'),'rest');
  later.elapsed+=10;
  assert.equal(later.fitness.status('cardio'),'ready');
});
