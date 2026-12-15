import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {roomPoint,roomLocal,ShopDoor} from '../dist/room.js';
import {populateShop,inviteCustomer} from '../dist/shop-life.js';

function visit(kind,n=0){
  const id=301+n,place={name:'Broadway',kind,x:id,z:0,id:'demo/'+kind+'/'+id};
  const plan=planRoom({x:id,z:0,nx:0,nz:1,tx:1,tz:0,width:7,skew:.27,place},(x,z)=>z>=-12);
  const view={plan,floor:1,actors:[],occupied:new Set(),door:new ShopDoor()};
  populateShop(view);
  view.visitNumber=n;
  const [x,z]=roomPoint(plan,0,-2),sales=[];
  const person={state:'walk',age:2,look:{pace:1.4},heading:0,run:{},x,z,y:view.floor};
  inviteCustomer(view,[person],20,(store,price)=>sales.push([store,price]));
  const {browse,item}=person.visit;
  assert.ok(browse?.stops.length,kind);
  const stops=browse.stops.slice(),seen=new Set();
  function walk(onFrame=()=>{}){
    const dt=1/30;
    for(let frame=0;frame<1800 && person.visit;frame++){
      const {x,z}=person;
      view.door.step(dt);
      person.visit.step(person,dt,20+frame*dt);
      assert.ok(Math.hypot(x-person.x,z-person.z)<=(person.visit?.scared?3.6:person.look.pace)*dt+.0002 ||
        person.state==='flee',kind+' exceeded walking speed');
      const stop=browse.inspection;
      if(stop){
        const dx=stop.x-person.x,dz=stop.z-person.z;
        assert.ok(dx*Math.sin(person.heading)+dz*Math.cos(person.heading)>.45);
        assert.ok(stop.spot.b>1.2);
        seen.add(stop);
      }
      onFrame(frame,stop);
    }
    assert.equal(person.visit,null);
    assert.equal(view.visitor,null);
    assert.ok(roomLocal(plan,person.x,person.z).b<-.8);
  }
  return {view,walk,person,item,stops,sales,seen};
}

test('a passerby visits the stacks or watches a moving display without a cash transaction',()=>{
  for(const kind of ['library','toys','pets','cosmetics']){
    const {walk,person,item,stops,sales,seen}=visit(kind);
    assert.equal(item,null);
    walk();
    assert.equal(person.state,'walk');
    assert.deepEqual([...seen],stops);
    assert.deepEqual(sales,[]);
    assert.ok(!person.carry);
    if(kind==='toys'||kind==='pets'){
      assert.ok(stops.some(s=>s.watch && ['tank','trainSet'].includes(s.shape)));
    }
  }
});

test('a shopper can browse before a purchase, or decide to leave without buying',()=>{
  for(const [kind,n,till] of [['books',1,true],['hardware',0,true],['hardware',3,false]]){
    const {view,walk,item,sales,seen}=visit(kind,n);
    walk();
    assert.ok(seen.size);
    assert.deepEqual(sales,till?[[view.plan.place,item.price]]:[]);
  }
});

test('a player reaching the display first gets space, the visitor can still exit',()=>{
  const {view,walk,stops,seen}=visit('pets');
  const [first]=stops,[x,z]=roomPoint(view.plan,first.spot.a,first.spot.b);
  view.player={mode:'walk',x,y:view.floor,z};
  walk(frame=>{if(frame>450)view.player=null;});
  assert.equal(seen.has(first),false);
});

test('an interrupted inspection heads straight back to the exit without checking out',()=>{
  const {walk,person,sales,seen}=visit('hardware');
  walk((_,stop)=>{if(stop && stop.time>.53)person.visit.scared=true;});
  assert.equal(seen.size,1);
  assert.equal(person.state,'flee');
  assert.deepEqual(sales,[]);
});
