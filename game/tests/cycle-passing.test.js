import test from 'node:test';
import assert from 'node:assert/strict';
import {createBikeTraffic} from '../dist/bike-traffic.js';
import {indexBikeLanes} from '../dist/bike-lanes.js';
import {seeded} from '../dist/crowd.js';

const bag=(x,z)=>Math.hypot(x,z-54)<.69;
async function street(count=1,settings={}){
  const index=await indexBikeLanes({lines:[['protected',13,0,0,0,2000]],links:[[0,1,0,0]]});
  const bells=[],focus={x:25,z:80};
  const ctx={visible:true,rideable:()=>true,blocked:bag,...settings};
  const traffic=createBikeTraffic({index,heightAt:()=>0,capacity:count,random:seeded(7),
    appearance:()=>({}),onBell:(r,panic)=>bells.push([r.id,panic])});
  traffic.update(focus,0,ctx);
  const riders=traffic.riders;
  riders.forEach((r,i)=>Object.assign(r,{d:46-i*5,x:0,z:46-i*5,heading:0,speed:5,cruise:5}));
  function run(seconds,hz=30,check=()=>{}){
    for(let i=0;i<seconds*hz;i++){
      const last=riders.map(p=>[p.x,p.z]);
      traffic.update(focus,1/hz,ctx);
      for(const [j,r] of riders.entries()){
        assert.ok(Math.hypot(r.x-last[j][0],r.z-last[j][1])<=5.24/hz,'no snap out or back');
        for(const p of riders)if(r!==p)assert.ok(Math.hypot(r.x-p.x,r.z-p.z)>1.95,'bicycles keep their clearance');
        check(r);
      }
    }
  }
  return {riders,ctx,bells,run};
}

test('a file passes a bag on the clear side, leans and merges back at different frame rates',async()=>{
  for(const hz of [15,30,60]){
    const {run,riders}=await street(3,{rideable:x=>x>0});
    const banked=new Set();
    run(13,hz,r=>{
      assert.ok(!bag(r.x,r.z) && r.x>=0);
      if(Math.abs(r.bank)>.04)banked.add(r.id);
    });
    assert.equal(banked.size,3);
    for(const r of riders)assert.ok(r.z>65 && r.x===0 && Math.abs(r.heading)<.001);
  }
});

test('a stopped file holds for traffic, then rides off when the opening is safe',async()=>{
  const car={x:1.8,z:58,y:0,speed:-3,angle:0};
  const {run,riders,ctx}=await street(3,{rideable:x=>x>0,cars:[car]});
  run(8);
  for(const r of riders)assert.ok(r.z<53 && r.speed<.1 && r.x===0);
  ctx.cars=[];
  run(16,30,r=>assert.ok(!bag(r.x,r.z)));
  for(const r of riders)assert.ok(r.z>60 && r.x===0);
});

test('a cyclist reacts to a cut-in, waits for a walker, then cautiously rides around',async()=>{
  const player={x:1.1,y:0,z:49,velocityX:-2,mode:'walk'};
  const {run,riders,bells}=await street(1,{player,blocked:()=>false});
  run(.1);
  assert.deepEqual(bells,[[1,true]]);
  player.x=0;player.velocityX=0;
  run(1.3);
  assert.ok(riders[0].z<48 && riders[0].speed<.2 && !riders[0].pass);
  run(8,30,r=>assert.ok(Math.hypot(r.x,r.z-49)>.95));
  assert.ok(riders[0].z>57 && riders[0].x===0);
  assert.equal(bells.length,1);
});

test('a blocked curb gives no permission to bypass through the sidewalk or on a missing deck',async()=>{
  const {run,riders,ctx}=await street(1,{rideable:()=>false});
  run(6);
  assert.ok(riders[0].z<53 && riders[0].speed<.1);
  ctx.blocked=()=>false;
  run(4);
  assert.ok(riders[0].z>58);
});

test('a rider boxed in at the Bowery can push off around a stopped bumper without snapping',async()=>{
  // Rotate the measured positions to our north/south test lane.
  const sin=Math.sin(1.07125),cos=Math.cos(1.07125);
  for(const sign of [-1,1]){
    const car={x:sign*(1.194*cos-2.17*sin),z:46+1.194*sin+2.17*cos,angle:sign*(2.88-1.07125),speed:0};
    const {run,riders,ctx}=await street(1,{blocked:()=>false,cars:[car],rideable:()=>false});
    const [r]=riders;
    r.speed=0;
    run(5);
    assert.equal(r.z,46);
    ctx.rideable=x=>sign*x>=0;
    let swung=false;
    run(12,30,r=>{
      const u=r.x-car.x,v=r.z-car.z,dx=Math.sin(car.angle),dz=Math.cos(car.angle);
      const f=Math.max(-1.41,Math.min(1.41,u*dx+v*dz));
      assert.ok(Math.hypot(u-f*dx,v-f*dz)>1.48);
      if(sign*r.x>1)swung=true;
    });
    assert.ok(swung && r.z>62 && r.x===0);
  }
});

test('a rider can give a parked car full width when there is room',async()=>{
  const {run,riders}=await street(1,{blocked:()=>false,cars:[{x:0,z:54,y:0,angle:0,parked:true}]});
  run(11,30,r=>{
    if(Math.abs(r.z-54)<2.7)assert.ok(Math.abs(r.x)>1.5);
  });
  assert.ok(riders[0].z>61 && riders[0].x===0);
});

test('a cyclist yields before passing a stationary vehicle that is still occupied',async()=>{
  const car={x:0,z:54,y:0,angle:0,parked:false,speed:0};
  const {run,riders}=await street(1,{blocked:()=>false,cars:[car]});
  run(2);
  assert.ok(riders[0].speed<.55 && !riders[0].pass);
  run(16,30,r=>{
    if(Math.abs(r.z-54)<2.65)assert.ok(Math.abs(r.x)>1.5);
  });
  assert.ok(riders[0].z>63 && riders[0].x===0);
});
