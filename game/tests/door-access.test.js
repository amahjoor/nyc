import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blocksApproach, fitsFrontage, locatePile } from '../dist/door-access.js';

test('a measured walking line fits between a shop and the furniture along the kerb',()=>{
  const edge={x:3.6,z:-3,nx:.6,nz:.8};
  const item={x:edge.x-2.32*.6,z:edge.z-2.32*.8,radius:.3,half:.45,tx:.8,tz:-.6};
  assert.ok(fitsFrontage(edge,item));
  assert.ok(!fitsFrontage(edge,{...item,tx:.6,tz:.8}));
  assert.ok(!fitsFrontage(edge,{...item,z:edge.z+.3}));
  assert.ok(fitsFrontage(null,item));
});
import { bagsOf } from '../dist/trash.js';

test('a pile stays together and leaves a clear way from a slanted doorway to the kerb',()=>{
  const x=190.796,z=-28.464,nx=-Math.sin(.991),nz=-Math.cos(.991),tx=-nz,tz=nx;
  const fronts=[{x,z,nx,nz,tx,tz},{x:x+tx*3,z:z+tz*3,nx,nz,tx:-tx,tz:-tz}];
  const edge={tx,tz,before:9,after:12},px=x+nx*1.62,pz=z+nz*1.62;
  assert.ok(blocksApproach(fronts,px,pz,.33));
  for(const side of [-1,1]){
    const p=locatePile(fronts,edge,px,pz,5,side);
    assert.ok(p);
    assert.ok((p.x-px)*tx+(p.z-pz)*tz<0,'the other shop rules out one side');
    assert.ok(Math.abs((p.x-px)*nx+(p.z-pz)*nz)<1e-6);
    for(const b of bagsOf({...p,tx,tz,bags:14}))assert.ok(!blocksApproach(fronts,b.x,b.z,b.size));
  }
  assert.equal(locatePile(fronts,{...edge,before:2},px,pz,5),null);
});

test('the ends of long benches count, and a bench clear of the door is retained',()=>{
  const fronts=[{x:0,z:0,tx:-1,tz:0,nx:0,nz:1}];
  assert.ok(blocksApproach(fronts,1.45,1,.21,.77,1,0));
  assert.ok(!blocksApproach(fronts,1.45,1,.21,.77,0,1));
  assert.ok(!blocksApproach(fronts,0,4,.25));
  assert.ok(!blocksApproach(fronts,0,-2,.25));
});

test('a tyre path, the ticket walk and a school double door stay clear of kerb furniture',()=>{
  const f={x:0,z:0,tx:-1,tz:0,nx:0,nz:1,width:7,place:{kind:'parking'}};
  assert.equal(blocksApproach([f],3.82,7.1,.25),true);
  assert.equal(blocksApproach([f],4,4,.13),false);
  assert.equal(blocksApproach([f],4,4,.13,1.2,-1,0),true);
  assert.equal(blocksApproach([f],1.3,9,.25),false);
  f.place.kind='school';
  assert.equal(blocksApproach([f],1.7,2.2,.3),true);
  assert.equal(blocksApproach([f],2.2,2.2,.3),false);
  f.place.kind='bakery';
  assert.equal(blocksApproach([f],1.7,2.2,.3),false);
});
