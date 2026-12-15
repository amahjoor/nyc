import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {ShopDoor} from '../dist/room.js';
import {populateShop,inviteCustomer} from '../dist/shop-life.js';

test('a customer changes course when the line advances before they reach their old place',()=>{
  const place={kind:'bar',name:'place bar',x:12,z:0,id:'test12'};
  const plan=planRoom({place,x:0,z:0,tx:-1,tz:0,nx:0,nz:1,skew:-.18,width:9},(_,z)=>z>=-10);
  const view={plan,floor:2,door:new ShopDoor(),actors:[],occupied:new Set()};
  populateShop(view);
  const people=Array.from({length:4},(_,i)=>({state:'walk',run:{},age:5,look:{pace:1.46+i*.083,height:1.57+i*.08},
    x:-.53+i*.32,z:2+i*.26,y:2,phase:0}));
  let sales=0,waiting=0,changed=false;
  const arrived=new Set(),dt=.06667;
  for(let time=20;time<150;time+=dt){
    view.door.step(dt);
    inviteCustomer(view,people.filter(p=>p.visit||!arrived.has(p)),time,()=>sales++);
    for(const p of people){
      const v=p.visit;
      if(!v)continue;
      arrived.add(p);
      const old=v.task;
      const moved=old?.queueIndex>0 && old.queueIndex!==view.queue.indexOf(v);
      v.step(p,dt,time);
      if(moved){changed=true;assert.notEqual(v.task,old);}
    }
    waiting=Math.max(waiting,view.queue.length);
    if(arrived.size===4 && !view.visitors.size && !view.cleanups.length)break;
  }
  assert.ok(waiting>=3);
  assert.ok(changed);
  assert.equal(sales,people.length);
  assert.equal(view.queue.length,0);
  assert.equal(view.visitors.size,0);
  assert.ok(people.every(p=>p.state==='walk' && !p.visit));
});
