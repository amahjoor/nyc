import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {menuFor} from '../dist/menu.js';
import {workSteps,clearWare} from '../dist/kitchen-line.js';
import {roomPoint} from '../dist/room.js';
import {shopAisle} from '../dist/room-walk.js';
import {counterPath} from '../dist/shop-life.js';
import {wallPhotos} from '../dist/shop-prints.js';
import {shutIn} from '../dist/service-way.js';
import {servingFor} from '../dist/food-catalog.js';

const shops=["Ray's Pizza","JOHN'S OF BLEECKER","LUCIA PIZZA OF SOHO","FAMOUS BEN'S PIZZA OF SOHO",'DOLLAR PIZZA','SQUARE'];
function orderRoom(name,width=7,depth=14,hand=1,skew=.263){
  return planRoom({place:{id:'ticket',kind:'pizza',name,x:1,z:0},width,skew,x:11,z:0,tx:hand,tz:0,nx:0,nz:1,
    returns:[{side:1,length:2.7}]},(_,z)=>z>=-depth);
}

test('parlors, square pies and stand-up slice counters fit small and corner rooms',()=>{
  const types=new Set();
  for(const name of shops)for(const hand of [-1,1])for(const [w,d] of [[4,4],[4,6],[5.6,10],[7,12],[9,14]]){
    const r=orderRoom(name,w,d,hand),aisle=shopAisle({plan:r});
    types.add(r.finish.pizza);
    assert.ok(r.seats.length && r.register && counterPath(r) && !shutIn(r).length);
    assert.ok(r.things.some(t=>t.shape==='oven'));
    const counter=r.things.find(t=>t.sliceCounter);
    assert.ok(counter);
    assert.ok(r.things.filter(t=>t.shape==='pizza').every(t=>
      t.a===counter.a && t.y===counter.h && Math.abs(t.b-counter.b)+t.d/2<=counter.d/2));
    for(const p of wallPhotos(r).prints)assert.ok(p.b-p.h/2>=2.7 && p.b+p.h/2<=r.depth);
    for(const person of r.staff)assert.ok(aisle.route(person,{a:0,b:.5}));
  }
  assert.equal(types.size,6);
});

test('the player menu, display, cook and serving all use the same house specialty',()=>{
  for(const [name,order,style] of [[shops[2],'Vodka slice','pizza-vodka'],[shops[3],'Palermo slice','pizza-palermo']]){
    const room=orderRoom(name,7,14,-1),menu=menuFor(room.place);
    const item=menu.find(row=>row.name===order);
    assert.equal(servingFor(item),'plate-'+style);
    assert.equal(menuFor({id:1,name:shops[0],kind:'pizza'}).some(t=>t.name===order),false);
    const group=buildRoom(room);
    try{
      group.position.y=6.237;
      const view={plan:room,group,floor:group.position.y},v={room,view};
      const data=group.getObjectByName('Joinery, furniture and merchandise').geometry.attributes.position.array;
      const before=data.slice();
      const changed=()=>data.reduce((count,x,i)=>count+Number(x!==before[i]),0);
      const spot=room.staff.find(s=>s.role==='cook'),[x,z]=roomPoint(room,spot.a,spot.b);
      const actor={x,z,y:view.floor,spot,time:1,look:{height:1.7}};
      for(const interrupt of [true,false]){
        let portion;
        const phases=new Set();
        for(const task of workSteps(v,actor,item)){
          if(task.point)[actor.x,actor.z]=roomPoint(room,task.point.a,task.point.b);
          if(actor.preparation?.stage){
            phases.add(actor.preparation.stage);
            portion=v.pie.slice;
            assert.equal(portion.tray.more.order,order);
          }
          if(task.point && actor.peel){
            phases.add('walking');
            assert.equal(actor.peel.slice,portion);
            portion.lift({x:actor.x,y:1.1+view.floor,z:actor.z});
            assert.ok(changed()>50 && changed()<1600);
            for(let j=1;j<data.length;j+=3)if(data[j]!==before[j]){
              assert.ok(Math.abs(data[j]-1.1)<.081,'peel and slice at different elevations');
            }
            if(interrupt){clearWare(v);break;}
          }
        }
        assert.ok(!actor.peel && !v.pie);
        assert.ok(phases.has('walking') && phases.has('case'));
        if(interrupt){
          assert.equal(changed(),0);
          assert.equal(portion.status,'ready');
        }else{
          assert.ok(phases.has('oven') && changed()>0);
          assert.equal(portion.status,'sold');
        }
      }
      // Exhausting a pan refills it. Never assign one piece twice.
      for(let i=0;i<24;i++){
        const a=group.userData.sliceOrder(order);
        assert.ok(a);
        const b=group.userData.sliceOrder(order);
        assert.notEqual(a,b);
        a.serve();b?.serve();
      }
      assert.ok(data.every(Number.isFinite));
    }finally{group.userData.dispose();}
  }
});
