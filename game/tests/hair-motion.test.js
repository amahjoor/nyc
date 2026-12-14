import test from 'node:test';
import assert from 'node:assert/strict';
import {hairGuide,swingHair} from '../dist/hair-motion.js';

function cut(depth,id='long01'){
  return hairGuide({marks:{eye_l:[.03,1.63,.11]},height:1.76,
    pieces:[{kind:'hair',id,position:[0,1.726,0,.03,1.63-depth,-.05]}]});
}

test('a turn sends the ends of a long cut out, the lower length lags, then both return to rest',()=>{
  assert.equal(cut(.084,'short01'),null);
  for(const guide of [cut(.643),cut(.272,'ponytail01'),cut(.478,'braid01')]){
    for(const fps of [15,60,144]){
      let s=null,side=0,drag=0,lag=0;
      for(let j=0;j<=5*fps;j++){
        const t=j/fps,moving=Math.min(2.3,Math.max(0,t-.375));
        const phase=2*Math.PI*moving/2.3,angle=Math.atan(.581*Math.sin(phase));
        const p={x:1.284*(1-Math.cos(phase)),y:1.74-.057*Math.sin(10*Math.PI*moving),z:moving*6};
        s=swingHair(s,guide,p,angle,t);
        const {upper:a,lower:b}=s;
        for(const link of [a,b]){
          assert.ok(link.z>=0 && Math.hypot(link.x,link.z)<=.70001);
        }
        const tip=k=>guide.hang*(a[k]*.424+b[k]*.576);
        side=Math.max(side,Math.abs(tip('x')));
        drag=Math.max(drag,tip('z'));
        lag=Math.max(lag,Math.abs(a.x-b.x));
      }
      assert.ok(side>.028 && side<.1 && drag>.051 && drag<.215 && lag>.023);
      for(const link of [s.upper,s.lower])assert.ok(Math.hypot(link.x,link.z)<.002);
    }
  }
});

test('a slow frame continues the motion, a jump across the map or taking a seat resets it',()=>{
  const guide=cut(.46,'braid01');
  let s;
  const step=(t,z,free=true)=>s=swingHair(s,guide,{x:0,y:1.7,z},0,t,free);
  for(let j=0;j<40;j++)step(j/60,j*.125);
  assert.ok(step(.9,6.75).lower.z>.18);
  const value=s.lower.z;
  assert.equal(step(.9,6.75).lower.z,value);
  assert.equal(step(.95,42).lower.z,0);
  assert.equal(step(1.06,42.35,false).upper.z,0);
});
