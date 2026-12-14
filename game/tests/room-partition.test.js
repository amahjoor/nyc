import test from 'node:test';
import assert from 'node:assert/strict';
import {indexFootprints,solveFrontages} from '../dist/places.js';
import {planRoom} from '../dist/interiors.js';
import {shareFloor,roomsOverlap} from '../dist/room-fit.js';
const f=(x,z,id,kind='books')=>({x,z,id,name:id,kind,group:'shop'});
function shops(w,d,places,rev=false){
  const ring=[[0,0],[w,0],[w,d],[0,d]];
  const footprints=indexFootprints([{polygon:rev?ring.reverse():ring}]);
  const fronts=solveFrontages(places,footprints,(x,z)=>x<0||z<0||x>w||z>d);
  const plans=fronts.map(r=>planRoom(r,(x,z)=>!!footprints.at(x,z)));
  return {fronts,plans};
}

test('tenants on opposite streets share a building and keep their mapped doors',()=>{
  const points=[f(10,0,'A'),f(10,18,'B')];
  for(const reverse of [false,true]){
    const {plans:[a,b]}=shops(25,18,points,reverse);
    assert.equal(a.depth,8.6);
    assert.equal(b.depth,8.6);
    assert.equal(roomsOverlap(a,b),false);
    for(const p of [a,b]){
      assert.equal(p.x,p.place.x);
      assert.equal(p.z,p.place.z);
    }
  }
  const {plans}=shops(25,18,[points[0],f(10,18,'C','gas')]);
  assert.equal(plans.find(Boolean).depth,12);
});

test('a crossing street can trim one room without losing either door',()=>{
  const points=[f(9,0,'A'),f(0,9,'B')];
  for(const reverse of [false,true]){
    const {plans:[a,b]}=shops(25,18,points,reverse);
    assert.equal(roomsOverlap(a,b),false);
    assert.deepEqual([a.depth,b.depth].sort((x,y)=>x-y),[4.6,12]);
    const {plans}=shops(25,18,[f(5,0,'A'),f(0,5,'B')],reverse);
    assert.ok(plans.every(p=>p.depth>=3.6));
    assert.ok(roomsOverlap(...plans));
  }
});

test('the angled West Village corner keeps a clear space behind the butcher counter',()=>{
  const butcher={x:-28.342,z:-966.172,nx:-.41884966,nz:-.90805559,tx:.90805559,tz:-.41884966,width:7};
  const market={x:-14.504,z:-969.486,nx:.82546735,nz:-.56444987,tx:.56444987,tz:.82546735,
    width:5.652,skew:-.1691753,returns:[{side:-1,length:12}]};
  assert.ok(roomsOverlap(butcher,market,12,12));
  shareFloor([butcher,market],()=>true);
  assert.equal(butcher.maxDepth,undefined);
  assert.equal(market.maxDepth,10);
  assert.equal(market.returns[0].length,9.6);
  assert.equal(roomsOverlap(butcher,market,12,9.6),false);
});

test('touching walls, small courtyards and signs on shallow wings do not steal depth',()=>{
  const a={x:3,z:0,tx:1,tz:0,nx:0,nz:-1,width:6};
  const b={...a,x:9},c={...a,z:14,nz:1};
  assert.equal(roomsOverlap(a,b,12,12),false);
  shareFloor([a,b,c],(_,z)=>z<10 || z>11);
  for(const p of [a,b,c])assert.equal(p.maxDepth,undefined);
});
