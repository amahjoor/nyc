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
