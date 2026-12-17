import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {roomPoint,roomLocal,roomHasSight,ShopDoor,walkRoom} from '../dist/room.js';
import {populateShop} from '../dist/shop-life.js';
import {stepServiceJobs} from '../dist/facility-visits.js';
import {serviceTable,plateSeat} from '../dist/dining-place.js';
import {swingGate} from '../dist/kitchen-door.js';
import {shutIn} from '../dist/service-way.js';

function plan(kind,width=8,d=12,skew=0,tx=-1){
  return planRoom({x:0,z:0,nx:0,nz:1,tx,tz:0,skew,width,place:{kind,name:'Irving',x:0,z:0}},(_,z)=>z>=-d);
}

test('large dining rooms keep a working pass and clear kitchen entrance, compact bars and counter shops stay open',()=>{
  for(const kind of ['steakhouse','italian','bar','pub']){
    const r=plan(kind),gate=r.kitchen.gate;
    assert.ok(gate && gate.drop && gate.w>=1.14,kind);
    assert.deepEqual(shutIn(r),[]);
    assert.ok(r.staff.some(s=>s.role==='cook' && s.b>gate.b));
    assert.ok(r.things.some(t=>t.shape==='kitchenWall'&&t.solid));
    const start=gate.b-.54;
    let a=gate.a,b=start;
    for(let n=0;n<23;n++)({a,b}=walkRoom(r,a,b,0,.05));
    assert.ok(b>gate.b+.51);
  }
  for(const kind of ['bar','steakhouse','pub'])assert.ok(!plan(kind,5,7).kitchen?.gate);
  for(const kind of ['coffee','american','pizza','bodega'])assert.ok(!plan(kind).kitchen?.gate);
});

test('both leaves open away from the approach, hold through a crossing and close with working sight ports',()=>{
  for(const tx of [-1,1]){
    const r=plan('steakhouse',8,12,.29*tx,tx),gate=r.kitchen.gate,group=buildRoom(r,4);
    try{
      const v={plan:r,group,floor:4,actors:[]};
      const point=(offset,z)=>{
        const [x,b]=roomPoint(r,gate.a+offset-r.skew*z,gate.b+z);
        return {x,z:b,y:4};
      };
      const see=(x,h)=>roomHasSight(v,point(x,-.48),point(x,.48),h,h);
      const panels=group.userData.kitchenPanels;
      assert.equal(panels.length,2);
      assert.ok(!see(.14,1.32) && see(gate.w/4,1.498));
      assert.ok(!see(0,2.55));
      for(const side of [1,-1]){
        for(let i=0;i<20;i++)group.userData.swingKitchen(v,.03,point(0,-side*.72));
        assert.ok(gate.angle*side>1.43 && see(.14,1.32));
        for(const panel of panels){
          const vertices=panel.geometry.attributes.position;
          let far=0;
          for(let i=0;i<vertices.count;i++)far=Math.max(far,(-vertices.getZ(i)-gate.b)*side);
          assert.ok(far>.57 && far<.68,'each panel opens in the direction of travel');
        }
        group.userData.swingKitchen(v,.03,point(0,side*.34));
        assert.ok(gate.angle*side>1.43);
        for(let i=0;i<66;i++)group.userData.swingKitchen(v,.03,null);
        assert.equal(gate.angle,0);
      }
    }finally{group.userData.dispose();}
  }
});

test('the server carries used dishes through the passage and walks back to the original station',()=>{
  for(const kind of ['steakhouse','bar','french']){
    const r=plan(kind,7.5),gate=r.kitchen.gate;
    const view={plan:r,group:{userData:{}},actors:[],floor:0,occupied:new Set(),door:new ShopDoor()};
    populateShop(view);
    const seat=r.seats.find(t=>serviceTable(r,t) && !t.counterPlace && !view.occupied.has(t));
    const table=serviceTable(r,seat),setting=plateSeat(r,table,seat);
    const job={setting,seat,table,emptyCarry:'plate-pancakes@0',left:1.4};
    view.cleanups.push(job);
    view.claims.set(table,{});
    let crossed=false,delivered=false,home=false;
    for(let i=0;i<900;i++){
      stepServiceJobs(view,i*.05);
      swingGate(view,.05);
      const a=job.server;
      if(!a)continue;
      const p=roomLocal(r,a.x,a.z);
      if(job.trip && !job.finished){
        assert.ok(!job.trip.missed);
        if(Math.abs(p.b-gate.b)<.075 && Math.abs(p.a-gate.a)<gate.w/2){
          assert.ok(Math.abs(gate.angle)>1 && a.carry);
          crossed=true;
        }
        if(Math.hypot(p.a-gate.drop.a,p.b-gate.drop.b)<.26)delivered=true;
      }
      if(job.finished && !a.returning){
        home=Math.hypot(p.a-a.spot.a,p.b-a.spot.b)<.2 && !a.carry;
        break;
      }
    }
    assert.ok(crossed && delivered && home,kind+' '+[crossed,delivered,home]);
  }
});
