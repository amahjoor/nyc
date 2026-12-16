import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {roomPoint,ShopDoor} from '../dist/room.js';
import {populateShop,inviteCustomer} from '../dist/shop-life.js';
import {seatedCheck} from '../dist/seated-phone.js';
import {plateUp,clearPlate,passOf} from '../dist/kitchen-line.js';
import {pedestrianRadius} from '../dist/pedestrian-motion.js';
import {takeawayServing} from '../dist/food-catalog.js';

function shop(kind,name,width,depth,skew=0,hand=1,x=13,z=-11){
  const plan=planRoom({x,z,width,tx:hand,tz:0,nx:0,nz:1,skew,
    place:{kind,name,x,z,id:name}},(_,b)=>b<z && b>z-depth-.02);
  const view={plan,group:{userData:{}},floor:2,door:new ShopDoor(),actors:[],occupied:new Set()};
  populateShop(view);
  return view;
}

function customers(view,n,step=1/20,look=i=>({pace:1.5,member:23+i,height:1.74})){
  const guests=Array.from({length:n},(_,i)=>({
    state:'walk',run:{},age:5,look:look(i),x:view.plan.x+(i-1.5)*.49- (view.plan.skew||0)*(1.94+i*.51)*view.plan.tx,z:view.plan.z+1.94+i*.51,y:view.floor,phase:0
  }));
  const sales=[],admitted=new Set(),regulars=view.occupied.size;
  function tick(time){
    view.door.step(step);
    inviteCustomer(view,guests.filter(p=>!admitted.has(p)),time,(_,price)=>sales.push(price));
    for(const guest of guests)if(guest.visit){
      admitted.add(guest);
      guest.visit.step(guest,step,time);
    }
  }
  return {guests,sales,admitted,tick,regulars,step};
}

test('walk-ins pay the baker, take one order off the case and leave or sit for coffee',()=>{
  const runs=[
    ['icecream','Gelato',7.36,12,.003],
    ['icecream','Swirl',4.69,9.71,.38],
    ['icecream','Soda Fountain',8,10,-.32,-1],
    ['bakery','Maison Pâtisserie',5.44,12,.348,-1,23.29,-12.43],
    ['bakery','Pasticceria',7.42,11.66,.015,1,27.32,-37.03],
    ['bakery','Bread Co',5.66,6,.42,-1],
    ['bakery','Cookies',4,5,-.33],
    ['bagels','Black Seed',9,11.4,.42],
    ['bagels','Lox & Bagels',7.32,10.72,.14,1,24.82,-25.9],
    ['bagels','Kettle Bagels',4.8,7,-.27],
    ['donuts','Dunkin',7,8,.12],['donuts','Glaze',5,8.6,.31],
    ['donuts','Donut Pub',7,10,-.41,-1],
  ];
  const steps=new Set(),menus=new Set();
  let coffeeBreaks=0;
  for(const [i,params] of runs.entries()){
    const view=shop(...params),label=view.plan.name;
    const {guests,tick,admitted,sales,regulars,step}=customers(view,3,1/[12,20,30][i%3]);
    const hands=new Map();
    const orders=new Map(),placed=new Map(),taken=new Map(),sitting=new Set();
    for(let j=0;j<175/step;j++){
      const time=20+j*step;
      tick(time);
      if(admitted.size===guests.length && !view.visitors.size && !view.cleanups.length)break;
      if(view.route)assert.ok(view.queue.length<=view.route.queue.length,label);
      for(const p of view.visitors){
        const v=p.visit,task=v.task;
        assert.ok(!v.bailed,label+' '+v.phase);
        assert.equal(v.mode,'cafe');
        if(v.paid)orders.set(p,v.item);
        if(v.employee?.preparation)steps.add(v.employee.preparation.station);
        const target=task?.glass||task?.delivery;
        if(target){
          const actor=task.actor,clerk=view.clerk;
          assert.equal(clerk.serviceOwner,v);
          assert.equal(passOf(view).slots[v.portion.index],v.portion);
          assert.equal(target.y,view.floor+(task.glass?v.pickupSpot.y:v.pickupSpot.h));
          if(target.exchange){
            assert.equal(target.exchange,'plate-togo-cone');
            assert.ok(target.y>view.floor+view.pass.top+.06);
          }
          assert.ok(Math.hypot(actor.x-target.x,actor.z-target.z)<.9,label);
          if(target.collect){
            assert.equal(actor,p);
            assert.ok(!clerk.carry);
            const before=placed.get(p);
            assert.deepEqual([p.carry,target.x,target.z,target.heading],before);
            taken.set(p,p.carry);
            hands.set(p,v.cupRight);
          }else{
            assert.equal(actor,clerk);
            assert.ok(!p.carry && clerk.carry);
            placed.set(p,[clerk.carry,target.x,target.z,target.heading]);
          }
        }
        if(v.phase==='at the café'){
          assert.ok(p.sitting && v.table.cafeSet && view.claims.get(v.table)===v);
          assert.equal(p.carry,taken.get(p)+'@1');
          assert.ok(!v.employee && p.tableGlass);
          const {x,z}=p.tableGlass,{heading}=v.seat;
          assert.equal(hands.get(p),(x-p.x)*Math.cos(heading)-(z-p.z)*Math.sin(heading)<0);
          for(const [a,b,r] of [[.172,.084,.082],[.045,.041,.031],[.045,.127,.031]]){
            const [cx,cz]=roomPoint(view.plan,v.table.a+a,v.table.b+b);
            assert.ok(Math.hypot(cx-x,cz-z)>r+.062,label+' cup against dispenser');
          }
          if(seatedCheck(p,p.look,time) && !sitting.has(p)){coffeeBreaks++;sitting.add(p);}
        }
        for(const other of view.visitors){
          if(p===other||p.seat||other.seat)continue;
          const radius=pedestrianRadius(p)+pedestrianRadius(other);
          assert.ok(Math.hypot(p.x-other.x,p.z-other.z)>=radius,label+' '+v.phase);
        }
      }
    }
    assert.equal(taken.size,guests.length,label);
    assert.deepEqual(sales,[...orders.values()].map(i=>i.price));
    menus.add(view.plan.finish.bakery);
    assert.equal(guests[1].carry,takeawayServing(orders.get(guests[1])));
    assert.equal(view.occupied.size,regulars);
    assert.equal(view.queue.length+view.claims.size+view.visitors.size+view.cleanups.length,0,label);
    assert.ok(view.pass.slots.every(Number.isInteger));
  }
  assert.equal(menus.size,13);
  assert.ok(steps.has('gelatoWell') && steps.has('espresso'));
  assert.ok(coffeeBreaks>=3);
});

test('pickup honours occupied places, releases on interruption and gives up before payment if full',()=>{
  for(const mode of ['collect','closed','busy']){
    const view=shop('icecream','Gelato',7.36,12,.003);
    const pass=passOf(view),first=plateUp({view},{name:'Cone'});
    assert.equal(pass.slots.length,2);
    const other=mode==='busy' && plateUp({view},{name:'Espresso'},true);
    const {guests:[p],admitted,tick,sales,step,regulars}=customers(view,1);
    const draws=[];
    view.group.userData.mealAt=view.group.userData.drinkAt=spot=>draws.push(spot);
    let interrupted=false;
    for(let j=0;j<90/step;j++){
      tick(20+j*step);
      const v=p.visit;
      if(!v && admitted.size)break;
      if(v?.portion)assert.equal(v.portion.index,1);
      if(mode==='closed' && v?.paid && v.employee?.preparation || mode==='collect' && v?.task?.glass?.collect){
        interrupted=true;
        v.detach();
        break;
      }
    }
    assert.equal(interrupted,mode!=='busy');
    assert.equal(sales.length,mode==='busy'?0:1);
    assert.equal(pass.slots[0],first);
    assert.equal(pass.slots[1],other||1);
    assert.ok(!p.carry && !view.clerk.carry && !view.clerk.serviceOwner && !view.clerk.preparation);
    assert.equal(view.queue.length+view.claims.size+view.visitors.size,0);
    assert.equal(view.occupied.size,regulars);
    assert.ok(!draws.some(spot=>spot?.handed));
    clearPlate({view},first);
    if(other)clearPlate({view},other);
    assert.deepEqual(pass.slots,[0,1]);
  }
});

test('coffee windows keep a clear pickup, including a stool beside a skew rear wall',()=>{
  for(const [i,params] of [
    ['coffee','Porter Coffee',4,4,.42,-1],
    ['coffee','Coffee',4,4,.42,-1],
    ['coffee','Bubble Tea',4.32,7,-.42,1],
    ['coffee','Matcha House',4,6,.098,-1],
    ['juice','Daily Juice',6.8,9.5,.42,1],
    ['coffee','East Coffee',9,13,-.42,-1],
  ].entries()){
    const view=shop(...params),label=view.plan.name;
    const {guests,tick,admitted,sales,step,regulars}=customers(view,3,1/[12,24,30][i%3]);
    const orders=new Map(),collected=new Set();
    for(let j=0;j<160/step;j++){
      tick(20+j*step);
      if(admitted.size===guests.length && !view.visitors.size && !view.cleanups.length)break;
      for(const p of view.visitors){
        const v=p.visit,t=v.task;
        assert.ok(!v.bailed,label+' '+v.phase);
        if(!t?.glass)continue;
        const {x,y,z,collect}=t.glass;
        const spot=view.coffeePickup.spot;
        assert.equal(view.floor+spot.y,y);
        assert.deepEqual([x,z],roomPoint(view.plan,spot.a,spot.b));
        assert.ok(Math.hypot(t.actor.x-x,t.actor.z-z)<.89,label);
        if(!collect){
          assert.ok(!p.carry && t.actor.carry);
          orders.set(p,t.actor.carry);
        }else{
          assert.ok(!v.employee.carry && p.carry);
          assert.equal(p.carry,orders.get(p));
          collected.add(p);
        }
      }
    }
    assert.equal(collected.size,guests.length,label);
    assert.equal(sales.length,guests.length);
    assert.equal(view.occupied.size,regulars);
    assert.equal(view.queue.length+view.claims.size+view.visitors.size+view.cleanups.length,0,label);
  }
});

test('a bakery guest returns the bitten pastry to the same plate before checking a phone',()=>{
  for(const [number,member,style,phone] of [[1,23,'butter-roll',true],[3,24,'bw-cookie',false],[7,25,'croissant',true]]){
    const view=shop('bakery','Maison Pâtisserie',7.5,10,-.42);
    view.visitNumber=number;
    const {guests:[p],tick,sales,step,regulars,admitted}=customers(view,1,.05,()=>({member,height:1.74,pace:1.5}));
    const events=[],bites=new Set();
    let spot,plate,checked=false,cleared=false;
    view.group.userData.mealAt=(table,show,item,level,setting)=>{
      assert.equal(table,spot);
      if(!show){events.push('clear');return;}
      assert.equal(item,p.visit.item);
      assert.equal(setting.surface,table.h+.001);
      assert.deepEqual(roomPoint(view.plan,setting.a,setting.b),[plate.x,plate.z]);
      events.push(level);
    };
    for(let i=0;i<110/step;i++){
      const now=20+i*step;
      tick(now);
      if(view.cleanups.length){
        assert.equal(view.cleanups[0].emptyCarry,'plate-'+style+'@0');
        cleared=true;
      }
      const v=p.visit;
      if(!v){
        if(admitted.size && !view.cleanups.length)break;
        continue;
      }
      assert.ok(!v.bailed);
      if(v.task?.delivery?.seated){
        assert.ok(p.sitting && !v.employee && v.seat.weight===1);
        assert.equal(p.carry,'plate-'+style);
        spot=v.table;
        plate=v.task.delivery;
      }
      const check=seatedCheck(p,p.look,now);
      if(check){
        assert.equal(v.phase,'between bites');
        assert.ok(check.atTable && !p.carry);
        checked=true;
      }
      if(v.phase==='between bites'){
        assert.ok(!p.carry && !v.task?.meal);
        assert.equal(view.claims.get(spot),v);
        assert.deepEqual(events,[0,1]);
      }
      if(v.task?.meal){
        const m=v.task.meal;
        assert.equal(m.pastry,'plate-hand-'+style);
        assert.equal(p.carry,m.pastry+(m.level===1?'@1':''));
        assert.ok(!check && !v.phoneBreak && p.sitting);
        assert.equal(m.x,plate.x);
        assert.equal(m.z,plate.z);
        assert.ok(Math.abs(Math.sin(m.heading-p.heading)-1)<1e-5);
        bites.add(m.level);
      }
    }
    assert.deepEqual([...bites],[2,1]);
    assert.equal(checked,phone);
    assert.deepEqual(events,[0,1,0,'clear']);
    assert.ok(cleared && !p.carry && !p.sitting && !p.visit);
    assert.equal(sales.length,1);
    assert.equal(view.occupied.size,regulars);
    assert.equal(view.claims.size+view.cleanups.length+view.visitors.size,0);
  }
});

test('an interrupted snack releases the table, the food in hand and any phone break',()=>{
  for(const phase of ['walking to seat','setting down pastry','eating pastry','between bites']){
    const view=shop('bakery','Maison Pâtisserie',7.5,10,-.42);
    view.visitNumber=1;
    const {guests:[p],tick,sales,step,regulars}=customers(view,1);
    let interrupted=false,shown=false;
    view.group.userData.mealAt=(_,show)=>{shown=show;};
    for(let i=0;i<100/step;i++){
      tick(20+i*step);
      const v=p.visit;
      if(!v && interrupted)break;
      if(!interrupted && v?.phase===phase){
        assert.ok(v.table && v.pastry && (p.carry || v.phoneBreak));
        view.closed=true;
        interrupted=true;
      }else if(interrupted){
        assert.ok(!v.phoneBreak && !p.carry && !shown);
      }
    }
    assert.ok(interrupted && !p.carry && !p.visit && !shown,phase);
    assert.equal(sales.length,1);
    assert.equal(view.occupied.size,regulars);
    assert.ok(passOf(view).slots.every(Number.isInteger));
    assert.equal(view.claims.size+view.visitors.size+view.queue.length,0);
  }
});
