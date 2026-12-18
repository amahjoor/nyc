import test from 'node:test';
import assert from 'node:assert/strict';
import {parkingSurvey} from '../dist/parking-survey.js';
import {parkingRecord} from '../dist/parking-record.js';

test('a surveyed garage keeps its capacity, address and service across naming modes',()=>{
  const p={x:-184,z:312,bin:1002969};
  const record=parkingRecord(p);
  assert.equal(record.address,'349 CANAL ST');
  assert.equal(record.cars,225);
  assert.equal(record.bikes,20);
  assert.equal(record.floors,4);
  assert.equal(record.service,'valet');
  assert.deepEqual(record,parkingRecord({...p,name:'Wooster Park It'}));
  assert.equal(parkingRecord({...p,bin:1078977}),undefined);
  assert.equal(parkingRecord({...p,x:0,z:0}),undefined);
  assert.equal(parkingRecord({x:-1060,z:1844,bin:1078977}).floors,8);
  assert.equal(parkingRecord({x:-1060,z:1844,bin:1078977}).service,'self');
});
test('only a small set of licensed sites have sufficient parcel data to use a building floor count',()=>{
  const rows=Object.values(parkingSurvey);
  assert.ok(rows.length>1500);
  assert.ok(rows.filter(v=>v[3]>=2).length>90);
  assert.ok(rows.filter(v=>v[3]===0).length>1000);
  for(const [bin,cars,bikes,floors,year] of rows){
    assert.ok(cars>=0 && bikes>=0);
    if(floors)assert.ok(bin && Number.isInteger(floors) && floors>0 && (year===0 || year>1750));
  }
});

test('the entry plaque shows licensed capacities, location, operating mode and the active name',async()=>{
  const {garageNotices}=await import('../dist/parking-signs.js');
  const place={name:'Wooster Park It',x:-184,z:312,bin:1002969};
  const record=parkingRecord(place);
  const lines=garageNotices({place,record,service:record.service});
  assert.ok(lines.includes('WOOSTER PARK IT') && lines.includes('349 CANAL ST'));
  assert.ok(lines.includes('VALET SERVICE') && lines.includes('CAPACITY   225 VEHICLES'));
  assert.ok(lines.includes('BICYCLES   20 SPACES'));
});

test('parking search recognizes the alias, street address and operating mode',async()=>{
  const {garageStops}=await import('../dist/parking-record.js');
  const {matchPresets}=await import('../dist/local-search.js');
  const matches=q=>matchPresets(q,garageStops);
  assert.equal(matches('valet parking').length,4);
  assert.equal(matches('self park').length,1);
  assert.equal(matches('70 Greenwich')[0],matches('Battery parking')[0]);
  assert.equal(matches('349 Canal Street')[0],matches('Wooster Parking')[0]);
  assert.equal(matches('Canal parking')[0].detail,'349 Canal St · Valet · 4 levels');
  for(const p of garageStops)assert.equal(matches(p.name)[0],p);
});
