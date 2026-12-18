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
