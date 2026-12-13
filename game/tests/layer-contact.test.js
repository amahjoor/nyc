import test from 'node:test';
import assert from 'node:assert/strict';
import { contactForClothes } from '../dist/body-occlusion.js';

function sheet(y,r=.40,kind='garment'){
  const position=new Float32Array([-r,y,r, r,y,r, r,y,-r, -r,y,-r, 0,y,0]);
  const normal=new Float32Array(position.length);
  for(let i=1;i<normal.length;i+=3)normal[i]=1;
  return {position,normal,index:Uint16Array.of(0,1,4,1,2,4,2,3,4,3,0,4),kind};
}

test('layer contact reaches a covered collar, leaves open surfaces clear and stays local',()=>{
  const collar=sheet(1.57,.06),hat=sheet(1.60,.21,'hat'),eye=sheet(1.58,.17,'eyes');
  const bare=contactForClothes([collar,eye]);
  assert.equal(bare.size,1);
  assert.ok(bare.get(collar).every(v=>v===0));
  const dressed=contactForClothes([collar,hat,eye]);
  assert.ok(dressed.get(hat).every(v=>v===0));
  assert.ok(dressed.get(collar)[4]>175);
  assert.deepEqual(contactForClothes([hat,collar]).get(collar),dressed.get(collar));
  assert.deepEqual(contactForClothes([collar,sheet(1.85)]).get(collar),bare.get(collar));
});

test('invalid or clipped triangles and unreferenced vertices leave finite byte weights',()=>{
  const patch=sheet(.01,1.9);
  patch.index=Uint32Array.of(0,1,4,4,2,0,0,0,1);
  const before=patch.position.slice();
  const b=contactForClothes([patch]).get(patch);
  assert.ok(b instanceof Uint8Array);
  assert.equal(b.length,5);
  assert.equal(b[3],0);
  assert.deepEqual(patch.position,before);
});
