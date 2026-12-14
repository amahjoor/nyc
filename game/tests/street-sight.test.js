import test from 'node:test';
import assert from 'node:assert/strict';
import {indexFootprints} from '../dist/places.js';
import {streetSight} from '../dist/street-sight.js';

function block(x,z,w,d,height=18){
  return {height,polygon:[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]};
}
const noon=[0,1,0], eye={x:0,y:2,z:0};
const flat=()=>0;
function behind(buildings){
  return streetSight()(eye,indexFootprints(buildings),flat,0,noon) || (()=>false);
}

test('the far side of a solid block can hide a complete actor but a close passerby stays in frame',()=>{
  const occupied=behind([block(-11,17,22,26)]);
  assert.ok(occupied(0,1,80,2.6));
  assert.ok(occupied(0,1,80,4.5));
  assert.equal(occupied(0,1,11,2.6),false);
  assert.equal(occupied(0,1,31,2.6),false);
  assert.equal(occupied(35,1,80,2.6),false);
  assert.equal(occupied(0,14,80,2.6),false);
  assert.equal(occupied(0,NaN,80,2.6),false);
});

test('courtyards, narrow lots, open passages and unknown roofs do not fill a view',()=>{
  const shared=[block(-36,28,30,32),block(6,28,30,32)];
  const u={height:30,polygon:[[-28,80],[-28,20],[-6,20],[-6,76],[6,76],[6,20],[28,20],[28,80]]};
  const court={...block(-33,16,66,52),holes:[block(-5,18,10,48).polygon]};
  for(const list of [shared,[block(-28,35,54,8)],[u],[court],[block(-14,20,28,26,5)],
      [{...block(-14,20,28,26),heightEstimated:true}]]){
    assert.equal(behind(list)(0,1,110,2.6),false);
  }
});

test('occlusion tracks moving cameras, changed terrain, streamed lots and long shadows',()=>{
  const index=indexFootprints([block(-9,32,18,18)]);
  const look=streetSight(),p={...eye};
  const ground=look(p,index,flat,10,noon);
  assert.equal(ground(0,1,80,2.6),true);
  p.x=11;
  assert.equal(look(p,index,flat,10,noon)(0,1,80,2.6),false);
  p.x=0;
  assert.equal(look(p,index,flat,10,[.99,.08,0])(0,1,80,2.6),false);
  assert.equal(look(p,index,()=>12,11,noon)(0,1,80,2.6),false);
  assert.equal(look(p,indexFootprints([]),flat,11,noon),null);
  assert.equal(look(null,index,flat,11,noon),null);
});
