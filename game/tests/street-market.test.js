import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canalMarket,pugBooth,marketPitches,planMarkets,mainCarts,marketPoint,marketBodies,selling} from '../dist/street-market.js';
import {indexKerbs} from '../dist/kerb-index.js';

const stations=JSON.parse(readFileSync(new URL('../dist/transit.json',import.meta.url))).stations;
function edge(p,nz=1){
  return indexKerbs([{points:[[p.x-38,p.z],[p.x+38,p.z]],normals:[[0,nz]],length:76,depth:4.5}]);
}
test('eligible subway sites are spaced out, repeatable and clear of the permanent stops',()=>{
  const pitches=marketPitches(stations);
  assert.ok(pitches.length>200);
  assert.equal(pitches,marketPitches(stations));
  assert.equal(new Set(pitches.map(p=>p.id)).size,pitches.length);
  for(const [i,p] of pitches.entries())if(p.id.startsWith('pitch-station-')){
    assert.ok(pitches.slice(0,i).every(other=>Math.hypot(p.x-other.x,p.z-other.z)>=134));
  }
  for(const hr of [0,.01,6,10,18,22,23.99])assert.ok(selling('halalcart',hr));
  assert.ok(!selling('canal',23) && !selling('pugbooth',7));
  assert.equal(planMarkets(pugBooth,[pugBooth],edge(pugBooth),[],{},4).length,0);
});

test('both curb directions face customers, reject obstacles and guard the walking strip',()=>{
  for(const p of [pugBooth,mainCarts[1],{...canalMarket[0],along:null}])for(const side of [-1,1]){
    const kerb=edge(p,side);
    const [s]=planMarkets(p,[p],kerb,[],{clear:()=>true});
    assert.ok(s);
    assert.ok((marketPoint(s,0,1).z-p.z)*side<0);
    assert.ok(marketBodies(s,0).every(body=>body.id.includes(p.id) && body.radius>0));
    for(const checks of [{lanes:{overlaps:()=>true}},{clear:(x,z)=>Math.abs(z-p.z)<1.7}])
      assert.equal(planMarkets(p,[p],kerb,[],checks,11,[s]).length,0);
    const [shifted]=planMarkets(p,[p],kerb,[],{clear:x=>Math.abs(x-p.x)>.32});
    assert.notEqual(shifted.x,s.x);
    assert.equal(planMarkets(p,[p],kerb,[],{},11,[shifted])[0],shifted);
    assert.equal(planMarkets({...p,x:p.x+285},[p],kerb,[]).length,0);
  }
});

test('a Canal Street row stays on the same sidewalk and leaves room between displays',()=>{
  const edge=canalMarket[0],{tx,tz}=edge.along;
  const kerbs=indexKerbs([{points:[-40,40].map(r=>[edge.x+r*tx,edge.z+r*tz]),normals:[[-tz,tx]],length:80}]);
  const stalls=planMarkets(edge,canalMarket,kerbs,[]);
  assert.ok(stalls.length>=4);
  for(const [i,a] of stalls.entries())for(const b of stalls.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=4.45);
});

test('a blocked median in Brooklyn sends the cart to the next clear curb within search range',()=>{
  const p=mainCarts.find(v=>v.name==='Borough Grill');
  const kerbs=indexKerbs([1,9,37].map(z=>({
    points:[[p.x-36,p.z+z],[p.x+36,p.z+z]],normals:[[0,-1]],length:72,depth:5
  })));
  const [s]=planMarkets(p,[p],kerbs,[],{clear:(x,z)=>z-p.z>6});
  assert.ok(s && s.z>p.z+9 && s.z<p.z+10);
  assert.equal(planMarkets(p,[p],kerbs,[],{clear:(x,z)=>z-p.z>30}).length,0);
});

test('bus boarding, benches and the path out of the shelter take priority over a previous cart',()=>{
  const p=mainCarts[11],kerbs=edge(p),old=planMarkets(p,[p],kerbs,[]);
  const shelter={x:p.x,z:p.z-1.25,tx:1,tz:0,nx:0,nz:1};
  const [s]=planMarkets(p,[p],kerbs,[],{shelters:[shelter],stops:[{x:p.x+6,z:p.z}]},4,old);
  assert.ok(s.x<p.x-5.6);
});

test('map arrivals face the correct serving window or the first row on Canal',async()=>{
  const {marketDoor,marketStops}=await import('../dist/street-market.js');
  for(const stop of [marketStops[0],marketStops[1],marketStops[2]]){
    const p=stop.what==='canal'?canalMarket[0]:stop;
    const stand={kind:p.kind==='place'?p.what:p.kind,x:p.x,z:p.z,place:p,nx:0,nz:1,tx:1,tz:0};
    assert.equal(marketDoor(stop,[]),undefined);
    const door=marketDoor(stop,[stand]);
    assert.ok(door && door.nz===-1 && door.z<stand.z);
  }
});
