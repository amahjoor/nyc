import test from 'node:test';
import assert from 'node:assert/strict';
import { neighborhoodShops } from '../dist/block-shops.js';
import { planRoom } from '../dist/interiors.js';
import { indexFootprints, signFor } from '../dist/places.js';
import { builtDepth, roomsOverlap } from '../dist/room-fit.js';
import { roomPoint } from '../dist/room.js';
import { buildShopFront } from '../dist/shop-front.js';
import { recordShop } from '../dist/shop-stock.js';

const ring=(x,z,w,d)=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]];
const block=(w=26,d=16)=>({id:'nyc:767:0',polygon:ring(0,0,w,d),shopBay:2.7});
const focus={x:9,z:-4};
const frontage=(_x,z)=>z<0;

test('an unclaimed commercial wall gets persistent, differently stocked walk-in tenants',()=>{
  const b=block(),fp=indexFootprints([b]);
  const shops=neighborhoodShops([],fp,frontage,focus);
  assert.equal(shops.length,3);
  const key=fs=>fs.map(f=>[f.x,f.place.id,f.place.name,f.place.kind,f.maxDepth]).sort();
  const back=neighborhoodShops([],fp,frontage,{x:28,z:16});
  assert.deepEqual(key(shops),key(back));
  const line=shops.slice().sort((a,b)=>a.x-b.x);
  for(const [i,f] of line.entries()){
    assert.ok(f.place.fictional);
    assert.equal(signFor(f.place).name,f.place.name);
    assert.notEqual(f.place.kind,line[i-1]?.place.kind);
    const plan=planRoom(f,(x,z)=>fp.at(x,z)===b);
    assert.equal(plan.depth,12);
    assert.ok(plan.things.length>0);
    assert.equal(fp.at(...roomPoint(plan,0,-1.4)),null);
    assert.equal(fp.at(...roomPoint(plan,0,plan.depth)),b);
    for(const closed of [false,true]){
      const face=buildShopFront(plan,closed);
      for(const attr of Object.values(face.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
      face.userData.dispose();
    }
  }
});

test('a surveyed tenant owns its depth and returns before any new leases',()=>{
  const b=block(41,19),fp=indexFootprints([b]);
  const f={building:b,place:{id:'original'},x:4.5,z:0,tx:1,tz:0,nx:0,nz:-1,width:9,returns:[{side:-1,length:10}]};
  const before=structuredClone(f);
  const shops=neighborhoodShops([f],fp,()=>true,focus);
  assert.deepEqual(f,before);
  assert.ok(shops.length>=3);
  assert.ok(shops.every(a=>!(a.x===0 && a.z-a.width/2<10)));
  for(const [i,a] of shops.entries()){
    const da=builtDepth(a.maxDepth);
    assert.ok(!roomsOverlap(a,f,da,12));
    for(const b of shops.slice(i+1))assert.ok(!roomsOverlap(a,b,da,builtDepth(b.maxDepth)));
  }
});

test('residential walls, courtyards, private frontage and blocked doorways stay clear',()=>{
  for(const change of [{shopBay:0},{holes:[ring(.5,2,7,4)]},{polygon:ring(0,0,8,3)}]){
    const b={...block(8,16),...change};
    assert.deepEqual(neighborhoodShops([],indexFootprints([b]),frontage,focus),[]);
  }
  const b=block(8,16);
  assert.deepEqual(neighborhoodShops([],indexFootprints([b]),()=>false,focus),[]);
  assert.deepEqual(neighborhoodShops([],indexFootprints([b,{polygon:ring(3,-1.6,2,1)}]),frontage,focus),[]);
  assert.deepEqual(neighborhoodShops([{building:b,place:{fictional:true}}],indexFootprints([b]),frontage,focus),[]);
});

test('leases are bounded in dense blocks and the trade on each sign agrees with its stock',()=>{
  const lots=Array.from({length:27},(_,i)=>({...block(),polygon:ring(i%3*28-28,Math.floor(i/3)*18-72,26,14),id:'nyc:'+i}));
  const fp=indexFootprints(lots),trades=new Set();
  for(const dx of [-23,38])for(const dz of [-62,-19,11,50]){
    const shops=neighborhoodShops([],fp,()=>true,{x:dx,z:dz});
    assert.equal(shops.length,36);
    for(const f of shops){
      if(f.place.kind==='music')assert.ok(recordShop(f.place));
      assert.ok(f.place.group && f.place.storeSign.tagline);
      trades.add(f.place.kind);
    }
    assert.equal(new Set(shops.map(f=>f.place.id)).size,shops.length);
  }
  assert.ok(trades.size>=15);
});
