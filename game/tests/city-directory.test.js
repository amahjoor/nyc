import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCityDirectory } from '../dist/city-directory.js';
import { createPlaceIndex, placeRecords } from '../dist/local-search.js';
import { createPlaceLayer } from '../dist/map-places.js';
import { KINDS, KIND } from '../dist/places.js';

const kinds=[...KINDS.map(k=>k.label),'Landmark'];
const places=Array.from({length:1184},(_,i)=>['First Slice '+i,i,30,KIND.pizza.index,1]);
places[0]=['Life Time',3,40,KIND.coffee.index,1];
places[23]=['CHASE',8,2,KIND.bank.index,1];
places[512]=['Central Hospital',50,18,KIND.hospital.index,1];
places[1124]=['Washington Square Arch',49,16,KINDS.length,1];
const data={kinds,places};

function workerFixture(failAt=0){
  return {
    jobs:0,stopped:false,
    postMessage(data){
      this.jobs++;
      assert.ok(data.places.length<=512);
      if(this.jobs===failAt)return this.onerror({});
      queueMicrotask(()=>this.onmessage({data:placeRecords(structuredClone(data),data.usePuns)}));
    },
    terminate(){this.stopped=true;}
  };
}

test('search, delivery shifts and map pins share the public name from a single directory build',async()=>{
  const worker=workerFixture();
  const {index,layer,pizzerias}=await buildCityDirectory(data,{start:()=>worker,usePuns:true});
  assert.equal(worker.jobs,3);
  assert.ok(worker.stopped);
  assert.equal(layer.count,index.count);
  const bank=index.search('Chased Bank')[0];
  assert.equal(bank.x,8);
  assert.equal(layer.members('bank')[0].name,bank.name);
  assert.equal(index.search('Lift Time')[0].what,'Gym');
  assert.equal(pizzerias[0].name,layer.members('eat')[0].name);
  assert.equal(pizzerias.length,places.length-4);
});

test('blocked, stalled or interrupted workers resume in order with no duplicate businesses',async()=>{
  const expected=createPlaceIndex(data,false),layer=createPlaceLayer(data);
  const worker=workerFixture(2),stall={...workerFixture(),postMessage(){}};
  for(const start of [()=>{throw Error('Blocked');},()=>worker,()=>stall]){
    const built=await buildCityDirectory(data,{usePuns:false,start,timeout:12});
    assert.equal(built.index.count,expected.count);
    assert.deepEqual(built.index.search('first slice',{limit:Infinity}),expected.search('first slice',{limit:Infinity}));
    assert.deepEqual(built.index.nearestRecovery('hospital',{x:0,z:0}),expected.nearestRecovery('hospital',{x:0,z:0}));
    assert.deepEqual(built.layer.totals,layer.totals);
    assert.equal(built.layer.members('landmark')[0].name,'Washington Square Arch');
    assert.equal(built.pizzerias.length,places.length-4);
  }
  assert.equal(worker.jobs,2);
  assert.ok(worker.stopped&&stall.stopped);
});
