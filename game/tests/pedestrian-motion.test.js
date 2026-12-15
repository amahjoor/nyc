import test from 'node:test';
import assert from 'node:assert/strict';
import {localWalkRoute,walkTowards} from '../dist/pedestrian-motion.js';

// The starting point just clears this circular post. A full stride
// along +x would end in the clear but the first few centimetres do not.
const clear=(x,z)=>Math.hypot(x-.08,z-.341)>=.35;

test('a local detour checks the very start of a step beside a post',()=>{
  const path=localWalkRoute({x:0,z:0},{x:1.65,z:0},(x,z)=>!clear(x,z),.55,6);
  assert.ok(path.length>0);
  assert.ok(clear(path[0].x*.01,path[0].z*.01));
  assert.ok(path.at(-1).x>1);
});

test('a shorter restart after a blocked turn still clears the post',()=>{
  const p={x:0,z:0,steerX:0,steerZ:1.5};
  const distance=walkTowards(p,2,0,.2,[],clear,[],.1);
  assert.ok(clear(p.x,p.z));
  assert.ok(distance<=.04+1e-6);
  assert.equal(distance,Math.hypot(p.x,p.z));
  assert.ok(walkTowards(p,-2,0,.2,[],clear,[],.1)>0,'can walk away on the next step');
});
