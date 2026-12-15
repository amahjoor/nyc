import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Matrix4, PerspectiveCamera, Scene } from '../dist/vendor/three.module.min.js';
import { indexBikeLanes,createLaneMarkings } from '../dist/bike-lanes.js';

test('NYC lane data covers five boroughs and draws the mapped protected lane on First Avenue',async()=>{
  const data=JSON.parse(readFileSync(new URL('../dist/bike-lanes.json',import.meta.url)));
  assert.deepEqual(Object.keys(data.byBorough).sort(),['1','2','3','4','5']);
  assert.ok(data.source.endsWith('/mzxg-pwib.json'));
  assert.deepEqual([...new Set(data.lines.map(row=>row[0]))].sort(),['buffer','lane','path','protected','shared','signed']);
  const index=await indexBikeLanes(data);
  const x=1598,z=-875;
  const nearby=index.within({minX:x-20,maxX:x+20,minZ:z-20,maxZ:z+20});
  assert.ok([...nearby].some(l=>l.kind==='protected'));
  const paint=createLaneMarkings(new Scene(),index,()=>3);
  paint.update({x,z},true,0);
  const before=paint.mesh.geometry;
  assert.ok(before.attributes.position.count>100);
  assert.ok(Math.abs(before.attributes.position.getY(0)-3.038)<.03);
  paint.update({x,z},true,0);assert.equal(paint.mesh.geometry,before);
  paint.update({x,z},false,0);assert.equal(paint.mesh.visible,false);
  paint.update({x:100000,z:100000},true,1);assert.equal(paint.mesh.geometry.attributes.position.count,0);
});

test('riders stop at a red, cross into the next directed block on green and keep their appearance',async()=>{
  const {createBikeTraffic}=await import('../dist/bike-traffic.js');
  const {planJunction,vehicleAspect}=await import('../dist/signal-plan.js');
  const {seeded}=await import('../dist/crowd.js');
  const index=await indexBikeLanes({lines:[['protected',13,0,0,0,640],['protected',13,20,660,20,1500]],
    links:[[0,1,0,0,0,65],[1,2,0,0,60,0]],streets:['First Ave']});
  const traffic=createBikeTraffic({index,heightAt:()=>2,capacity:1,random:seeded(6),appearance:()=>({height:1.76})});
  const focus={x:18,z:25,y:2},plan=planJunction({x:0,z:64,arms:[{angle:0,width:18},{angle:Math.PI/2,width:11,inbound:true},{angle:Math.PI,width:18,inbound:true}]});
  const ctx={visible:true,junctions:[{x:0,z:64,plan}],time:0};
  const phase=aspect=>Array.from({length:plan.cycle},(_,t)=>t).find(t=>vehicleAspect(plan,0,t).aspect===aspect);
  ctx.time=phase('red');traffic.update(focus,0,ctx);const r=traffic.riders[0],look=r.look;
  const [edge]=index.departures.get(0);Object.assign(r,{edge,x:0,z:44,d:44,y:2,heading:0,speed:4});
  for(let i=0;i<200;i++)traffic.update(focus,.1,ctx);
  assert.ok(Math.abs(r.z-57.5)<.2 && r.speed<.05);
  ctx.time=phase('green');
  let biggest=0;
  for(let i=0;i<85;i++){const last={x:r.x,z:r.z};traffic.update(focus,.1,ctx);biggest=Math.max(biggest,Math.hypot(last.x-r.x,last.z-r.z));}
  assert.equal(r.edge.start,1);assert.ok(r.z>67);assert.ok(biggest<1);
  assert.equal(traffic.figures[0].look,look);assert.equal(traffic.figures[0].clip,'cycle');
  traffic.submit(null);
  assert.equal(traffic.meshes.reduce((n,m)=>n+m.count,0),1);
  const z=r.z;traffic.update(focus,0,ctx);assert.equal(r.z,z);
});

test('two-way path cyclists keep right and yield to people; parked cars leave lane and intersection space',async()=>{
  const {createBikeTraffic}=await import('../dist/bike-traffic.js');
  const {bikeLaneParking}=await import('../dist/bike-lanes.js');
  const {seeded}=await import('../dist/crowd.js');
  const index=await indexBikeLanes({lines:[['path',13,0,0,0,2000]],links:[[0,1,0,1]],streets:['Greenway']});
  const traffic=createBikeTraffic({index,heightAt:()=>0,capacity:7,random:seeded(34),appearance:()=>({})});
  const focus={x:12,z:100},ctx={visible:true,people:[]};traffic.update(focus,0,ctx);
  assert.equal(new Set(traffic.riders.map(r=>r.edge.reverse)).size,2);
  for(const r of traffic.riders)assert.ok(r.edge.reverse?r.x>0:r.x<0);
  const rider=traffic.riders[0],dir=rider.edge.reverse?-1:1;
  const walker={x:rider.x,z:rider.z+dir*7};ctx.people.push(walker);
  for(let i=0;i<70;i++)traffic.update(focus,.1,ctx);
  assert.ok(rider.speed<.05 && (walker.z-rider.z)*dir>1);
  const lanes=await indexBikeLanes({lines:[['protected',13,0,0,0,2000]],links:[[0,1,0,2,70,70]]});
  const moved=bikeLaneParking(lanes,{x:0,z:80},()=>true);
  assert.ok(moved.x < -3);assert.equal(bikeLaneParking(lanes,{x:0,z:3},()=>true),null);
  assert.equal(bikeLaneParking(lanes,{x:0,z:80},()=>false),null);
});

test('turning a street camera culls whole bicycles without affecting their riders',async()=>{
  const {createBikeTraffic}=await import('../dist/bike-traffic.js');
  const {seeded}=await import('../dist/crowd.js');
  const index=await indexBikeLanes({lines:[['path',13,0,0,0,2000]],links:[[0,1,0,1]]});
  const scene=new Scene(),camera=new PerspectiveCamera(55,1,.1,240);
  const traffic=createBikeTraffic({scene,index,heightAt:()=>0,capacity:7,random:seeded(34),appearance:()=>({})});
  const focus={x:0,z:100},ctx={visible:true};
  traffic.update(focus,0,ctx);
  const all=traffic.bicycles.slice(),actors=traffic.figures.slice();
  const parts=scene.children.find(g=>g.isGroup).children;
  const check=n=>{
    assert.equal(traffic.meshes.reduce((n,m)=>n+m.count,0),n);
    assert.deepEqual(parts.map(m=>m.count),[n*2,n*2,n*2]);
  };
  camera.position.set(0,1,100);
  const near=all.filter(b=>b.z<100);
  assert.ok(near.length>0 && near.length<all.length);
  for(const sign of [-1,1]){
    camera.rotation.y=sign<0?0:Math.PI;
    camera.updateMatrixWorld();
    traffic.submit(camera,[0,1,0]);
    check(sign<0?near.length:all.length-near.length);
    assert.deepEqual(traffic.bicycles,all);
    assert.deepEqual(traffic.figures,actors);
    const matrix=new Matrix4();
    for(const mesh of [...traffic.meshes,...parts])for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      assert.equal(Math.sign(matrix.elements[14]-100),sign);
    }
  }
  traffic.submit(camera,[0,1,0],()=>true);
  check(0);
  traffic.submit(null);
  check(all.length);
  traffic.clearDraw();
  check(0);
  assert.deepEqual(traffic.bicycles,all);
  assert.deepEqual(traffic.figures,actors);
  traffic.submit(null);
  check(all.length);
  assert.ok(traffic.take(all[0]));
  traffic.submit(null);
  check(all.length-1);
  traffic.update(focus,0,{visible:false});
  traffic.submit(null);
  check(0);
});

test('replicated bike frames share capacity with rotating parts across both styles',async()=>{
  const {createBikeTraffic}=await import('../dist/bike-traffic.js');
  const scene=new Scene(),camera=new PerspectiveCamera(55,1,.1,180);
  camera.updateMatrixWorld();
  const {MAX_BIKES}=await import('../dist/shared-scene.js');
  const traffic=createBikeTraffic({scene,capacity:2});
  const networkBikes=Array.from({length:MAX_BIKES+2},(_,i)=>[0,1,i?-20-i*2:20,0,i%2,1,i/5]);
  traffic.update({},0,{visible:true,networkBikes});
  traffic.submit(camera,[0,1,0]);
  assert.deepEqual(traffic.meshes.map(m=>m.count),[MAX_BIKES/2,MAX_BIKES/2]);
  assert.deepEqual(traffic.meshes.map(m=>m.instanceMatrix.array[14]),[-24,-22]);
  const parts=scene.children.find(g=>g.isGroup).children;
  assert.ok(parts.every(m=>m.count===2*MAX_BIKES && m.count===m.instanceMatrix.count));
  traffic.update({},0,{visible:false,networkBikes});
  traffic.submit(null);
  assert.ok(parts.every(m=>!m.count));
});

test('a hard vehicle contact separates the cyclist from the bicycle and the same rider recovers it',async()=>{
  const {createBikeTraffic}=await import('../dist/bike-traffic.js');
  const {seeded}=await import('../dist/crowd.js');
  const index=await indexBikeLanes({lines:[['protected',13,0,0,0,2000]],links:[[0,1,0,0]]});
  const traffic=createBikeTraffic({index,heightAt:()=>0,capacity:1,random:seeded(7),appearance:()=>({height:1.67})});
  const focus={x:25,z:80},ctx={visible:true};traffic.update(focus,0,ctx);
  const r=traffic.riders[0],look=r.look;
  Object.assign(r,{d:45,x:0,z:45,heading:0});
  ctx.contactCar=()=>({car:{speed:8,angle:Math.PI/2},nx:1,nz:0});
  traffic.update(focus,.2,ctx);assert.equal(traffic.figures[0].clip,'knocked');assert.ok(r.x>r.crash.x+.35);
  delete ctx.contactCar;
  for(let i=0;i<120;i++)traffic.update(focus,.1,ctx);
  assert.equal(r.crash,null);assert.equal(r.look,look);assert.equal(traffic.figures[0].clip,'cycle');assert.ok(r.speed>1);
});

test('a rider bicycle blocks the walker, transfers once, and keeps its frame when remounted',async()=>{
  const {Simulation}=await import('../dist/simulation.js');
  const {createBikeTraffic}=await import('../dist/bike-traffic.js');
  const {seeded}=await import('../dist/crowd.js');
  const index=await indexBikeLanes({lines:[['protected',13,0,0,0,2000]],links:[[0,1,0,0]]});
  const displaced=[],traffic=createBikeTraffic({index,heightAt:()=>0,capacity:1,random:seeded(7),
    appearance:()=>({height:1.7}),onDisplaced:r=>displaced.push(r)});
  const sim=new Simulation({bounds:{minX:-200,minZ:-200,maxX:200,maxZ:260},roads:[],buildings:[],spawn:{x:25,z:80,angle:0}});
  sim.cars=[];sim.bikeTraffic=traffic;traffic.update(sim.player,0,{visible:true});
  const [bike]=traffic.bicycles,p=sim.player;
  Object.assign(p,{x:bike.x+.68,y:0,z:bike.z,grounded:true});
  assert.equal(sim.witnesses(bike.x,bike.z,3,0),1);
  assert.equal(sim.witnesses(bike.x,bike.z,3,8),0);
  assert.equal(sim._contact(bike.x,bike.z,.38,false,0,p).kind,'bicycle');
  assert.equal(sim._contact(bike.x,bike.z,.38,false,4,p),null);
  assert.ok(sim.interact());assert.equal(p.mode,'bike');assert.equal(sim.bike.personal,bike.personal);
  assert.equal(traffic.riders.length,0);assert.equal(traffic.bicycles.length,0);
  assert.deepEqual(displaced,[bike.owner]);assert.equal(traffic.take(bike),false);
  assert.ok(sim.interact());assert.equal(p.mode,'walk');assert.ok(sim.interact());assert.equal(p.mode,'bike');
  assert.equal(displaced.length,1);
});

test('a cyclist rings for a lingering walker in the lane and gives them time to move',async()=>{
  const {createBikeTraffic}=await import('../dist/bike-traffic.js');
  const {seeded}=await import('../dist/crowd.js');
  const index=await indexBikeLanes({lines:[['protected',13,0,0,0,2000]],links:[[0,1,0,0]]});
  const bells=[],focus={x:25,z:80},ctx={visible:true};
  const traffic=createBikeTraffic({index,heightAt:()=>0,capacity:1,random:seeded(7),
    appearance:()=>({}),onBell:r=>bells.push(r.id)});
  traffic.update(focus,0,ctx);
  const r=traffic.riders[0];
  const advance=n=>{for(let i=0;i<n;i++)traffic.update(focus,.1,ctx);};
  Object.assign(r,{d:45,x:0,z:45,heading:0,speed:2});
  ctx.player={x:0,z:49,y:7,mode:'walk'};advance(20);
  assert.deepEqual(bells,[]);
  ctx.player={x:0,z:r.z+3,y:0,mode:'walk'};advance(6);
  assert.deepEqual(bells,[]);
  advance(35);assert.deepEqual(bells,[r.id]);
  ctx.player.x+=4;advance(90);assert.deepEqual(bells,[r.id]);
});
