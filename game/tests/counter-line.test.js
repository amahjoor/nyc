import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {shopAisle} from '../dist/room-walk.js';
import {ShopDoor,roomLocal} from '../dist/room.js';
import {pedestrianRadius} from '../dist/pedestrian-motion.js';
import {populateShop,inviteCustomer} from '../dist/shop-life.js';

function rush(kind,x,width,depth,skew,dt){
  const place={kind,name:'place '+kind,x,z:0,id:'test'+x};
  const plan=planRoom({place,x:0,z:0,tx:x%2?1:-1,tz:0,nx:0,nz:1,skew,width},(_,z)=>z>=-depth);
  const view={plan,floor:2,door:new ShopDoor(),actors:[],occupied:new Set()};
  populateShop(view);
  const people=Array.from({length:4},(_,i)=>({state:'walk',run:{},age:5,look:{pace:1.46+i*.083,height:1.57+i*.08},
    x:-.53+i*.32,z:2+i*.26,y:2,phase:0}));
  let sales=0,waiting=0,changed=false,longestExit=0;
  const retries=new Set(),cleared=new Set();
  const arrived=new Set();
  for(let time=20;time<420;time+=dt){
    view.door.step(dt);
    inviteCustomer(view,people.filter(p=>p.visit||!arrived.has(p)),time,()=>sales++);
    for(const p of people){
      const v=p.visit;
      if(!v)continue;
      arrived.add(p);
      const old=v.task;
      const moved=old?.queueIndex>0 && old.queueIndex!==view.queue.indexOf(v);
      v.step(p,dt,time);
      if(old?.phase==='leaving')longestExit=Math.max(longestExit,old.spent||0);
      if(v.bailed)retries.add(p);
      if(moved){changed=true;assert.notEqual(v.task,old);}
    }
    for(const job of view.cleanups){
      if(!job.task)continue;
      assert.equal(job.server.serviceOwner,job);
      assert.equal(job.server.carry,job.emptyCarry);
      const target=job.mug?job.task.glass:job.task.delivery;
      assert.ok(job.lifted && target.collect);
      assert.ok(Math.hypot(job.server.x-target.x,job.server.z-target.z)<.955);
      if(job.table.bar){
        assert.ok(roomLocal(plan,job.server.x,job.server.z).a<job.table.a);
      }
      cleared.add(job);
    }
    for(const a of view.visitors)for(const b of view.visitors)if(a!==b){
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=pedestrianRadius(a)+pedestrianRadius(b)-.001);
    }
    waiting=Math.max(waiting,view.queue.length);
    if(arrived.size===4 && !view.visitors.size && !view.cleanups.length)break;
  }
  assert.equal(sales,people.length);
  assert.equal(view.queue.length,0);
  assert.equal(view.visitors.size,0);
  assert.ok(people.every(p=>p.state==='walk' && !p.visit));
  assert.equal(view.cleanups.length,0);
  assert.equal(view.claims.size,0);
  assert.ok(view.actors.every(a=>!a.serviceOwner && !a.requests?.length));
  return {waiting,changed,longestExit,retries:retries.size,cleared:cleared.size};
}

test('a customer changes course when the line advances before they reach their old place',()=>{
  const {waiting,changed}=rush('bar',12,9,10,-.18,.06667);
  assert.ok(waiting>=3);
  assert.ok(changed);
});

test('staff make room for a paying guest to leave the only open side of a chair',()=>{
  rush('italian',5,4,4.5,-.23,.05);
  rush('italian',6,5.43,9,.41,.05);
});

test('a café waits for clear pavement before admitting another customer',()=>{
  rush('coffee',1,4.33,6,-.62,.05);
});

test('an escort leaves an open lane into wall seats and narrow booths',()=>{
  rush('italian',1,6.1,9.2,0,.05);
  rush('italian',4,5,8,-.59,.05);
  rush('italian',1,7,12,.62,.05);
});

test('takeaway guests clear the opening before the next customer steps up',()=>{
  assert.equal(rush('italian',1,4,4,0,.05).retries,0);
  assert.equal(rush('chinese',2,4,4.5,-.23,.05).retries,0);
  assert.equal(rush('chinese',4,4.1,5.5,.48,.05).retries,0);
});

test('two departing guests can rejoin the same patch of pavement without waiting each other out',()=>{
  assert.equal(rush('coffee',1,4.33,6,-.62,.05).retries,0);
});

test('a departing party rounds an occupied booth before dishes travel the other way',()=>{
  for(const x of [1,4])assert.equal(rush('italian',x,5,8,-.59,.05).retries,0);
  assert.equal(rush('chinese',4,6.1,9.2,0,.05).retries,0);
  assert.equal(rush('coffee',2,4,4,0,.05).retries,0);
});

test('a departing guest chooses the connected side of a booth before standing',()=>{
  for(const [x,skew,dt] of [[1,-.59,1/60],[4,.59,1/15],[1,.59,1/60],[4,-.59,1/15]]){
    const result=rush('italian',x,5,8,skew,dt);
    assert.equal(result.cleared,4);
    assert.equal(result.retries,0);
    assert.ok(result.longestExit<10,'the party avoids the pocket between the booth and wine cabinet');
  }
});

test('the cook can cross between two stations without returning to the front of the restaurant',()=>{
  const place={id:'latin',name:'latin',kind:'latin',x:0,z:0};
  const plan=planRoom({place,x:0,z:0,width:7,tx:1,tz:0,nx:0,nz:1},(_,z)=>z<0 && z>-12);
  const aisle=shopAisle({plan}),stove={a:-2.93,b:9.5},pass={a:.75,b:9.75};
  for(const [start,end] of [[stove,pass],[pass,stove]]){
    const path=aisle.route(start,end);
    assert.equal(path.at(-1),end);
    let distance=0,at=start;
    for(const p of path){
      assert.ok(aisle.clear(at,p));
      distance+=Math.hypot(p.a-at.a,p.b-at.b);
      at=p;
    }
    assert.ok(distance<4.3,'length '+distance);
  }
});

test('a guest can reach the last stool or a booth after a detour around a second party',()=>{
  assert.equal(rush('coffee',2,7,12,.62,.05).retries,0);
  assert.equal(rush('italian',2,9,10,-.18,.05).retries,0);
});

test('servers lift the actual empty setting, including between occupied stools',()=>{
  assert.equal(rush('coffee',2,9,12,0,.05).cleared,2);
  assert.equal(rush('italian',2,9,10,-.18,.05).cleared,4);
  assert.ok(rush('bar',3,9,12,0,.05).cleared>0);
});
