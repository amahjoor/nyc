import test from 'node:test';
import assert from 'node:assert/strict';
import {TrafficNeighbours} from '../dist/traffic-neighbours.js';

function check(field,cars,i,reach){
  const car=cars[i];
  const matches=o=>o!==car && Math.abs(o.x-car.x)<=reach && Math.abs(o.z-car.z)<=reach;
  const actual=field.around(i,reach).filter(matches);
  assert.deepEqual(actual,cars.filter(matches));
}

test('buffered driver lists retain fleet order on approach, rollback, teleport and replacement',()=>{
  const cars=Array.from({length:144},(_,i)=>({id:i,x:i%12*13,z:Math.floor(i/12)*21}));
  const field=new TrafficNeighbours();
  for(let step=0;step<110;step++){
    field.prepare(cars);
    for(let i=0;i<cars.length;i++){
      if(i%3===0)continue;
      const c=cars[i];
      const x=c.x,z=c.z;
      c.x+=Math.sin(i*.248)*.26;c.z+=Math.cos(i*.248)*.26;
      if(step===26 && i===13){c.x=87;c.z=83;}
      field.moved(i,c);
      if((i+step)%7===0)for(const reach of [5.1,14,20,26,32,52,70])check(field,cars,i,reach);
      if((step===26 || step===54) && i===13){
        c.x=x;c.z=z;
        field.moved(i,c);
      }
    }
    if(step===10)cars.push({id:144,x:-4,z:-2});
    if(step===20)cars.splice(21,10);
    if(step===50)cars.reverse();
    if(step===90)cars.splice(2,1,{id:444,x:82,z:27});
  }
});

test('two approaching cars can both cross most of the buffer without missing contact',()=>{
  const cars=[{x:-6,z:-6},{x:6,z:6},{x:14,z:20}];
  const field=new TrafficNeighbours().prepare(cars);
  check(field,cars,0,5);
  for(const [i,car] of cars.entries()){
    car.x-=Math.sign(car.x)*3.55;car.z-=Math.sign(car.z)*3.55;field.moved(i,car);
  }
  check(field,cars,0,5);
  assert.ok(field.around(0,5).includes(cars[1]));
});

test('a queue scans fewer cars without missing a faster approach on the same tick',()=>{
  const cars=Array.from({length:13},(_,id)=>({id,x:0,z:id*5}));
  const field=new TrafficNeighbours().prepare(cars);
  const sizes=[5,14,29,46].map(reach=>field.around(0,reach).length);
  assert.deepEqual(sizes,[2,5,7,11]);
  for(const r of [20,20.1,32,32.1,52,52.1])check(field,cars,0,r);
});

test('driver crossing candidates cover walkers and bicycles at both ends of the movement buffer',()=>{
  const field=new TrafficNeighbours();
  const cars=[{x:-6,z:3},{x:90,z:80}];
  let walkers=Array.from({length:45},(_,i)=>({x:i*6-80,z:Math.cos(i*.9)*70,pedal:i%2?0:undefined}));
  const checkAll=()=>{
    field.prepare(cars,walkers.slice());
    for(const [i,c] of cars.entries())for(const range of [12,31.99,32,32.01,53,60]){
      const here=w=>Math.abs(w.x-c.x)<=range && Math.abs(w.z-c.z)<=range;
      const candidates=field.crosswalk(i,range)??walkers;
      assert.deepEqual(candidates.filter(here),walkers.filter(here));
    }
  };
  checkAll();
  assert.ok(field.crosswalk(0,32).length<field.crosswalk(0,53).length);
  assert.equal(field.crosswalk(0,54),null);
  for(let t=0;t<130;t++){
    for(const c of cars)c.x+=.39;
    for(const [i,w] of walkers.entries()){
      w.x-=.26;
      w.z+=Math.sin(i+t*.015)*.3;
    }
    if(t===25)walkers.reverse();
    if(t===33)walkers.splice(1,8);
    if(t===45)walkers[1]={x:cars[1].x,z:cars[1].z};
    if(t===61)cars[0].x=-90;
    if(t===77)walkers=[];
    if(t===80)walkers.push({x:cars[0].x+39,z:cars[0].z});
    checkAll();
  }
  field.prepare(cars);
  assert.equal(field.crosswalk(0,32),null,'standalone actors are read live');
});
