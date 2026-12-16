import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {populateShop} from '../dist/shop-life.js';
import {roomLocal} from '../dist/room.js';
import {tableware} from '../dist/tableware.js';
import {beginCounterShades,lightCounter,bindCounterShades,counterShade,tablePhoneShade} from '../dist/counter-shade.js';
import {leavePhoneOut} from '../dist/cafe-desk.js';

test('a phone has its own clear patch beside a drink, including skewed rooms and high window seats',()=>{
  const names=['AOKO MATCHA','COFFEE ROASTERS','ESPRESSO','BRUNCH','VIVI BUBBLE TEA','DAILY PRESS','FEATHER & RYE','FIGO IL GELATO ITALIANO'];
  const seats=new Set(),houses=new Set();
  let guests=0;
  for(const name of names)for(let i=0;i<60;i++){
    const kind=names.indexOf(name)>=6?'bakery':name==='DAILY PRESS'?'juice':'coffee';
    const x=i*371.123-41,z=i%4*83.3,tx=i%2?1:-1,skew=.3*Math.sin(1.61*i),width=[4,5.2,6.68,7.32,8.7][i%5];
    const plan=planRoom({place:{kind,name,id:'test/'+name+i,x,z},width,x,z,tx,tz:0,nx:0,nz:1,skew},(_,v)=>v>=z-13);
    const view={plan,actors:[],floor:3.7,occupied:new Set()};
    populateShop(view);
    const [actor,...others]=view.actors.filter(p=>p.tablePhone);
    assert.equal(others.length,0);
    assert.equal(leavePhoneOut(view),actor);
    if(!actor)continue;
    const {tablePhone:phone,tableGlass:cup,diningTable:table}=actor;
    guests++;
    seats.add(actor.seat.seatKind);
    houses.add(plan.finish.cafe||'bakery');
    assert.ok(!actor.laptop && !actor.reading && actor.sitting);
    assert.equal(cup.y,phone.y);
    const gap=Math.hypot(phone.x-cup.x,phone.z-cup.z);
    assert.ok(gap>=.18);
    const c=Math.cos(phone.heading),s=Math.sin(phone.heading);
    const marks=tableware(plan,table,[]);
    for(const u of [-.038,0,.038])for(const v of [-.077,0,.077]){
      const {a,b}=roomLocal(plan,phone.x+c*u+s*v,phone.z-s*u+c*v);
      assert.ok(Math.abs(table.a-a)<table.w/2 && Math.abs(table.b-b)<table.d/2);
      for(const p of marks)assert.ok(Math.hypot(a-p.a+skew*(b-p.b),b-p.b)>p.radius);
    }
  }
  assert.ok(guests>100 && guests<240);
  assert.equal(houses.size,7);
  assert.deepEqual(seats,new Set(['chair','stool','booth']));
});

test('a rotated phone keeps its contact at a busy counter and clears it on departure',()=>{
  const room={x:121,z:12,tx:-1,tz:0,nx:0,nz:1,skew:.12};
  const other={...room,tx:1};
  const first={uniforms:{}},second={uniforms:{}};
  bindCounterShades(first,room);
  bindCounterShades(second,other);
  beginCounterShades();
  lightCounter(room,4);
  lightCounter(other,4);
  const spot={x:117,y:4.75,z:7,heading:.37};
  for(let i=0;i<20;i++)counterShade(0,spot,.06);
  tablePhoneShade(0,spot);
  const {a,b}=roomLocal(room,spot.x,spot.z);
  assert.deepEqual(first.uniforms.phoneRest.value.toArray(),[a+b*room.skew,b,-Math.sin(.37),-Math.cos(.37)]);
  assert.equal(first.uniforms.phoneTop.value,.75);
  assert.equal(second.uniforms.phoneTop.value,0);
  beginCounterShades();
  assert.equal(first.uniforms.phoneTop.value,0);
});
