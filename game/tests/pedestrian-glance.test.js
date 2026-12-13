import test from 'node:test';
import assert from 'node:assert/strict';
import { DataUtils } from '../dist/vendor/three.module.min.js';
import { turnHead,createGlances } from '../dist/pedestrian-glance.js';

test('a shop worker greets somebody on their side of the window, then looks away',()=>{
  const gaze=createGlances(),visitor={x:1.43,y:0,z:1.33},a={spot:{}},b={spot:{}};
  const step=(dt,worker,room)=>{
    gaze.begin(dt,visitor,4);
    return gaze.pose(worker,73,'idle',0,0,0,0,1.68,room);
  };
  for(let i=0;i<12;i++){
    const prior=step(0,a,4)?.yaw || 0;
    step(.05,a,4);
    assert.ok(Math.abs(step(0,a,4).yaw-prior)<=.146);
    step(0,b,3);
  }
  const seen=step(0,a,4).yaw;
  assert.ok(seen>.38);
  assert.equal(step(0,a,4).yaw,seen);
  assert.equal(step(0,b,3),null);
  visitor.z=-2;
  for(let i=0;i<16;i++)step(.05,a,4);
  assert.ok(Math.abs(step(0,a,4).yaw)<.36);
  visitor.z=1.33;
  for(let i=0;i<16;i++)step(.05,b,3);
  assert.ok(Math.abs(step(0,b,3).yaw)<.36);
  assert.equal(gaze.pose(b,73,'cutHair',0,0,0,0,1.68,4),null);
});

test('turns stay attached at the neck and never alter a neighbour or either hand',()=>{
  const {toHalfFloat:write,fromHalfFloat:read}=DataUtils;
  const names=['hand_l','neck_01','Head','hand_r'];
  const rig={index:new Map(names.map((k,i)=>[k,i])),bind:[{}, {p:[0,1.5,.022]}, {p:[0,1.61,.04]},{}]};
  const identity=[1,0,0,0,0,1,0,0,0,0,1,0],data=Uint16Array.from(Array(8).fill(identity).flat(),write);
  const original=data.slice();
  turnHead(data,48,rig,[0,1,2,3],{yaw:.67,pitch:.17});
  assert.deepEqual(data.slice(0,60),original.slice(0,60));
  assert.deepEqual(data.slice(84),original.slice(84));
  const map=(at,p)=>[0,4,8].map(k=>[...p,1].reduce((sum,x,i)=>sum+x*read(data[at+k+i]),0));
  const diff=(x,y)=>Math.hypot(...x.map((v,i)=>v-y[i]));
  assert.ok(diff(map(60,rig.bind[1].p),rig.bind[1].p)<.002);
  assert.ok(diff(map(60,rig.bind[2].p),map(72,rig.bind[2].p))<.003);
  assert.ok(map(72,[0,1.61,.14])[0]>.057);
});
