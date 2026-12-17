import test from 'node:test';
import assert from 'node:assert/strict';
import {localWalkRoute,smoothWalkRoute,walkTowards} from '../dist/pedestrian-motion.js';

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

test('a diagonal block has a straight walking line while posts and curb crossings keep their turns',()=>{
  const start={x:0,z:0};
  const path=Array.from({length:14},(_,i)=>({x:(1+Math.floor(i/2))*.4,z:Math.floor((i+1)/2)*.4}));
  assert.deepEqual(smoothWalkRoute(start,path,()=>false),[path.at(-1)]);
  const street=smoothWalkRoute(start,path,()=>false,x=>x>.9 && x<2.2);
  assert.ok(street.some(p=>p.x===path[3].x) && street.some(p=>p.x===path[4].x));
  assert.ok(street.some(p=>p.x===path[9].x) && street.some(p=>p.x===path[10].x));

  const blocked=(x,z)=>Math.hypot(x-1.3,z-1.3)<.37;
  const around=smoothWalkRoute(start,[{x:0,z:.4},{x:0,z:1.4},{x:1.4,z:2.4},path.at(-1)],blocked);
  assert.ok(around.length>1);
  let a=start;
  for(const b of around){
    for(let i=1;i<=100;i++)assert.ok(!blocked(a.x+(b.x-a.x)*i/100,a.z+(b.z-a.z)*i/100));
    a=b;
  }
});

test('momentum cannot carry a walker in circles around a short series of tight turns',()=>{
  for(const hz of [15,30,60,120]){
    const p={x:0,z:0,heading:0,steerX:0,steerZ:1.8};
    let elapsed=0;
    for(let i=0;i<14;i++){
      const x=(1+Math.floor(i/2))*.4,z=Math.floor((i+1)/2)*.4;
      while(Math.hypot(x-p.x,z-p.z)>.08){
        assert.ok(elapsed++<hz*8);
        const d=walkTowards(p,x,z,1.8/hz,[],()=>true,[],1/hz);
        assert.ok(d<=1.8/hz && Math.abs(p.heading)<Math.PI, 'no full turn at '+hz+' Hz');
      }
    }
  }
});

test('a waiting file can shuffle to either side without spinning to face each correction',()=>{
  const p={x:0,z:0,heading:0};
  for(let i=0;i<240;i++){
    const target=Math.floor(i/20)%2 ? -.25 : .25;
    walkTowards(p,target,0,1.4/30,[],()=>true,[],1/30,0,1);
    assert.ok(Math.abs(p.heading)<.78);
    if(i%20===19)assert.ok(Math.abs(p.x-target)<.04);
  }
});
