import test from 'node:test';
import assert from 'node:assert/strict';
import { createCarSmoke,tireSmoke } from '../dist/car-smoke.js';
import { shared } from '../dist/gfx-common.js';

const mesh={visible:true,userData:{wheels:[{position:{x:-.84,z:-1.59}}],detail:{
  height:1.86,width:.94,bounds:{max:{z:2.75}},hood:{position:{z:1.62}}
}}};
const sample=()=>({id:'A',x:24,y:7,z:13,angle:Math.PI/2,speed:0});
const tick=(smoke,car,dt)=>{
  const sources=[];
  smoke.collect(car,mesh,12,sources);
  smoke.update(dt,sources,800,car);
  return smoke.points.geometry;
};

test('the plume originates over the modelled hood and draws in depth order',()=>{
  const smoke=createCarSmoke(),car=sample();
  const g=tick(smoke,car,1/30);
  assert.equal(g.drawRange.count,0);
  car.damage=.827;
  tick(smoke,car,.16);
  assert.equal(g.drawRange.count,4);
  const a=g.attributes,position=a.position;
  let last=Infinity;
  for(let i=0;i<g.drawRange.count;i++){
    const x=position.getX(i)-car.x,y=position.getY(i)-car.y,z=position.getZ(i)-car.z;
    const distance=Math.hypot(x,y,z);
    assert.ok(x>1.88 && x<2.81 && Math.abs(z)<.95 && y>.94 && y<1.8,'engine and height follow the car');
    assert.ok(distance<last+.00001);
    assert.ok(a.aRoll.getX(i)!==0 && a.aLife.getZ(i)>.7);
    last=distance;
  }
  car.damage=0;
  for(let i=0;i<300;i++)tick(smoke,car,1/60);
  assert.equal(g.drawRange.count,0);
  smoke.dispose();
});

test('rear tire slip draws two low trails at the real track width, without turning on the engine light',()=>{
  const car=sample(),smoke=createCarSmoke();
  car._handbrakeBlend=1;
  assert.equal(tireSmoke(car),0);
  car.speed=13;car._handbrakeBlend=0;car.tireScrub=.31;
  assert.equal(tireSmoke(car),0);
  car.tireScrub=.96;
  const g=tick(smoke,car,.06),pos=g.attributes.position;
  assert.equal(g.drawRange.count,2);
  assert.ok(Math.abs(pos.getZ(0)-pos.getZ(1))>1.58);
  for(let i=0;i<2;i++){
    assert.ok(pos.getX(i)<car.x-1.3 && pos.getY(i)<car.y+.41);
    assert.equal(g.attributes.aHeat.getX(i),0);
  }
  assert.equal(shared.uNycFire.value.w,0);
  car.parked=true;assert.equal(tireSmoke(car),0);
  car.parked=false;car.grounded=false;assert.equal(tireSmoke(car),0);
  smoke.dispose();
});

test('street steam, light, tyre spray and several engine plumes share a bounded pool',()=>{
  const smoke=createCarSmoke(),sources=[];
  for(let i=0;i<18;i++)smoke.collect({...sample(),id:i,x:i*8,burningSince:2,damage:1},mesh,5,sources);
  for(let i=0;i<125;i++){
    smoke.steam(0,0,0,1/30,'steam');
    smoke.update(1/30,sources,800,sources[0]);
  }
  const g=smoke.points.geometry;
  // Short-lived flame slots can expire before the ring wraps.
  assert.equal(g.attributes.position.count,560);
  assert.ok(g.drawRange.count>240 && g.drawRange.count<=g.attributes.position.count);
  assert.ok(shared.uNycFire.value.w>0 && shared.uNycFire.value.x<3);
  for(const attribute of Object.values(g.attributes))assert.ok(attribute.array.every(Number.isFinite));
  smoke.dispose();
  assert.equal(shared.uNycFire.value.w,0);
});

test('a sliding front axle throws spray only from supported wheels at their contact heights',()=>{
  const car={...sample(),angle:0,speed:1,velocityX:14,velocityZ:1,frontScrub:1,rearScrub:0,
    wheelHeights:[10,11,12,13],wheelSupported:[true,false,true,true]};
  const model={visible:true,userData:{...mesh.userData,
    wheels:[mesh.userData.wheels[0],{position:{x:-.84,z:1.61}}]}};
  const smoke=createCarSmoke(),sources=[];
  smoke.collect(car,model,0,sources);
  assert.ok(tireSmoke(car)>.9);
  smoke.update(.045,sources,600,car);
  const g=smoke.points.geometry;
  assert.equal(g.drawRange.count,1);
  const p=g.attributes.position;
  assert.ok(p.getZ(0)>car.z+1.4 && p.getY(0)>13 && p.getY(0)<13.35);
  car.frontScrub=0;car._handbrakeBlend=1;
  sources.length=0;smoke.collect(car,model,.05,sources);
  assert.equal(sources[0].rearSkid,1);
  assert.equal(sources[0].frontSkid,0);
  smoke.dispose();
});
