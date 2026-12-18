import test from 'node:test';
import { Reputation } from '../dist/reputation.js';
import assert from 'node:assert/strict';
import { planRoom,buildRoom } from '../dist/interiors.js';
import { populateShop } from '../dist/shop-life.js';
import { startCounterOrder,stepCounterOrder,stepServiceJobs } from '../dist/facility-visits.js';
import { browseShop } from '../dist/shop-preview.js';
import { menuFor } from '../dist/menu.js';
import {openFoodCounter} from '../dist/food-counter.js';
import { Shopping,diningTable,pantryItem } from '../dist/shopping.js';
import { roomPoint,ShopDoor } from '../dist/room.js';
import { groceries } from '../dist/grocery-stock.js';
import { fittingStock,purchaseStock } from '../dist/shop-stock.js';
import { portionKey } from '../dist/food-catalog.js';

function store(kind,width=6,deep=9,name=kind){
  const place={id:kind+'-'+width,name,kind,x:0,z:0};
  const front={place,x:0,z:0,tx:1,tz:0,nx:0,nz:1,width};
  const room=planRoom(front,(x,z)=>z<=0 && z>=-deep),group=buildRoom(room);
  const view={plan:room,group,actors:[],floor:0,occupied:new Set(),door:new ShopDoor()};
  populateShop(view);const sales=[],calls=[];
  const sim={room:{...room},player:{mode:'walk',x:0,z:-.4,y:0},doorway:view,cash:100,elapsed:0,_say(s){this.notice=s;},_random:()=>0,offence:(...args)=>calls.push(args)};
  sim.shopping=new Shopping(sim);
  function go(a,b){sim.room.a=a;sim.room.b=b;[sim.player.x,sim.player.z]=roomPoint(room,a,b);}
  function tick(seconds,until=()=>false){
    for(let i=0;i<seconds*20;i++){sim.elapsed+=.05;sim.shopping.tick();stepCounterOrder(sim,view,.05);stepServiceJobs(view,sim.elapsed);if(until())return;}
  }
  function atShelf(id){
    const slot=room.grocerySlots.find(s=>s.id===id && !sim.shopping.missing(place.id,s.index));
    go(slot.a+slot.da*.62,slot.b+slot.db*.62);return slot;
  }
  function checkout(){const r=room.register;go(r.a-r.da*.91,r.b-r.db*.91);}
  function placeOrder(item,basket=false){return startCounterOrder(sim,view,{item,basket,sale:(_p,n)=>sales.push(n)});}
  return {view,sim,bag:sim.shopping,room,go,tick,atShelf,checkout,placeOrder,sales,calls};
}

test('walking by the cooler leaves it closed, browsing opens a panel and leaving lets it settle shut',()=>{
  const {view,sim,atShelf}=store('grocery',7,13);
  try{
    const milk=atShelf('grocery-milk');
    const pos=view.group.getObjectByName('Stemware').geometry.attributes.position;
    const shut=pos.array.slice(),idle={actors:[]};
    const step=(browse,n=12)=>{for(let i=0;i<n;i++)view.group.userData.slideCooler(idle,browse,.05);};
    step(sim.room);
    assert.deepEqual(pos.array,shut);
    let focus;
    const interaction={openList(title,rows,choose,options){
      assert.equal(title,'Shop the shelf');
      focus=options;
      focus.onFocus(rows.find(row=>row.product?.id===milk.id));
    }};
    assert.ok(openFoodCounter({sim,interaction}));
    assert.equal(focus.browse.slot.id,milk.id);
    step(focus.browse);
    assert.ok(pos.array.some((v,i)=>Math.abs(v-shut[i])>.35));
    step(null,24);
    assert.deepEqual(pos.array,shut);
    step({room:{...sim.room,a:sim.room.a+5},slot:milk});
    assert.deepEqual(pos.array,shut);
  }finally{view.group.userData.dispose();}
});

test('packaged stock can be handled, returned, scanned once and used from a saved inventory',()=>{
  for(const [kind,w] of [['bodega',4],['grocery',6],['supermarket',9]]){
    const {view,sim,bag,room,atShelf,checkout,tick,placeOrder,sales}=store(kind,w);
    try{
      assert.equal(new Set(room.grocerySlots.map(s=>s.id)).size,Object.keys(groceries).length);
      const water=atShelf('grocery-water');assert.ok(bag.take(sim.room,water));assert.equal(bag.take(sim.room,water),false);
      assert.ok(bag.putBack(sim.room,water.id));assert.equal(bag.missing(room.place.id,water.index),false);
      assert.ok(bag.take(sim.room,water));const chips=atShelf('grocery-chips');assert.ok(bag.take(sim.room,chips));
      view.group.userData.syncGroceries(bag);checkout();assert.ok(placeOrder(null,true));
      const order=bag.order;tick(35,()=>order.ready);assert.ok(order.ready,kind+' '+order.phase);assert.equal(order.employee.carry,'takeout');
      assert.equal(sim.cash,100);assert.ok(bag.accept(order));assert.equal(bag.accept(order),false);
      assert.equal(sales.length,1);assert.equal(sim.cash,100-sales[0]);assert.ok(bag.missing(room.place.id,chips.index));
      const saved=new Shopping(sim);saved.restore(JSON.parse(JSON.stringify(bag.record())));
      assert.equal(saved.inventory[water.id],1);assert.equal(saved.inventory[chips.id],1);
      assert.equal(saved.consume(water.id),true);assert.equal(saved.inventory[water.id],undefined);assert.equal(sim.player.carry,water.id);
    }finally{view.group.userData.dispose();}
  }
});

test('the fruit at a corner market window can be picked up and returned to its crate',()=>{
  const {bag,sim,room,view,go}=store('bodega',6,9,'Avenue Grocery Market');
  try{
    const slot=room.grocerySlots.find(s=>s.fixture && s.id==='grocery-orange');
    assert.ok(slot);go(slot.fixture.a+slot.da*(slot.fixture.w/2+.40),slot.b);
    assert.ok(bag.take(sim.room,slot));assert.ok(bag.putBack(sim.room,slot.id));assert.equal(bag.basket,null);
  }finally{view.group.userData.dispose();}
});

test('ordering a bottle fetches that physical facing and hands over the labeled bottle',()=>{
  for(const width of [4,7,9]){
    const {sim,room,bag,view,tick,checkout,placeOrder}=store('bodega',width);
    try{
      checkout();const item=menuFor(room.place).find(i=>i.product==='grocery-water');assert.ok(placeOrder(item));
      const o=bag.order;const states=new Set(),index=o.slot.index;
      tick(60,()=>{states.add(o.phase);return o.task?.shelf;});
      assert.ok(o.task?.shelf);
      assert.ok(bag.missing(o.shop,index));
      assert.ok(!bag.missing(o.shop,index,true));
      assert.ok(!o.employee.carry);
      const reach=o.task;
      tick(3,()=>reach.shelf.held);
      assert.ok(reach.time/reach.shelf.duration<=.54 && reach.time/reach.shelf.duration>.49);
      assert.ok(bag.missing(o.shop,index,true));
      assert.equal(o.employee.carry,item.product);
      tick(55,()=>o.ready);
      assert.ok(states.has('Taking item from shelf'));assert.ok(o.ready,o.phase);assert.equal(o.employee.carry,item.product);
      assert.ok(bag.accept(o));assert.equal(sim.player.carry,item.product);assert.equal(bag.inventory[item.product],1);
      assert.ok(!o.employee);assert.ok(view.actors.every(a=>!a.serviceOwner));
    }finally{view.group.userData.dispose();}
  }
});

test('an interrupted grocery pickup returns its exact package and releases the clerk',()=>{
  const {room,bag,view,tick,checkout,placeOrder,sales}=store('grocery',6.3);
  try{
    checkout();
    assert.ok(placeOrder(menuFor(room.place).find(i=>i.product==='grocery-beans')));
    const order=bag.order;
    tick(60,()=>order.collected);
    assert.ok(order.collected);
    assert.ok(bag.missing(room.place.id,order.slot.index,true));
    const worker=order.employee;
    bag.cancelOrder();
    assert.ok(!worker.carry && !worker.serviceOwner);
    assert.ok(!bag.missing(room.place.id,order.slot.index));
    assert.equal(sales.length,0);
  }finally{view.group.userData.dispose();}
});

test('unpaid exits can go unnoticed, prompt a return, or generate exactly one witness report',()=>{
  for(const outcome of ['unnoticed','warning','reported']){
    const {sim,bag,view,atShelf,calls}=store('bodega');
    try{
      sim.reputation=new Reputation();
      const slot=atShelf('grocery-chips');bag.take(sim.room,slot);let i=0;
      sim._random=()=>outcome==='unnoticed'?1:outcome==='warning'?0:[0,1][i++%2];
      bag.leave(view);sim.room=null;
      if(outcome==='warning'){assert.ok(bag.basket?.until);sim.room={...view.plan};bag.tick();assert.ok(!bag.basket.until);atShelf('grocery-chips');assert.ok(bag.putBack(sim.room,slot.id));}
      else assert.equal(bag.inventory[slot.id],1);
      sim.elapsed+=20;bag.tick();assert.equal(calls.length,outcome==='reported'?1:0);
      if(calls.length)assert.ok(calls[0][1].witnessReport);
      else assert.equal(sim.reputation.score,outcome==='unnoticed'?4:0);
    }finally{view.group.userData.dispose();}
  }
});

test('restaurant staff prepare the player’s dish and deliver it at the counter or to the occupied table',()=>{
  for(const [kind,width,seated] of [['american',6,false],['italian',8,true],['pizza',4,true],['coffee',5,false]]){
    const {sim,bag,view,room,go,tick,checkout,placeOrder,sales}=store(kind,width);
    try{
      checkout();const menu=menuFor(room.place),item=kind==='coffee'?menu[0]:menu.find(i=>i.effect==='meal');
      if(seated){
        const spot=room.seats.find(s=>{go(s.a,s.b);sim.seat={x:sim.player.x,z:sim.player.z};return diningTable(sim,view);});assert.ok(spot);
      }
      assert.ok(placeOrder(item));const order=bag.order;let chef,server;
      tick(90,()=>{
        if(order.phase.startsWith('Chef · '))chef=order.employee;
        if(order.phase==='Collecting your order')server=order.employee;
        return order.ready;
      });
      assert.ok(order.ready,kind+' '+order.phase);assert.ok(!seated || order.table===diningTable(sim,view));
      if(kind!=='coffee'){assert.equal(chef?.spot.role,'cook');assert.equal(server?.spot.role,'server');assert.notEqual(chef,server);}
      if(kind==='coffee'){
        assert.ok(order.counterCup);
        assert.equal(order.employee.carry,null);
        assert.equal(view.group.getObjectByName('Drink at pickup').userData.servingKey,'cup');
      }else if(!seated)assert.equal(order.employee.carry,'plate-eggs');
      assert.ok(bag.accept(order));assert.equal(sales[0],item.price);
      assert.ok(bag.consume(order.food.id,view));tick(1);assert.ok(sim.pep>0);tick(5);assert.equal(bag.eating,null);
      if(seated){
        tick(50,()=>!view.cleanups.length);
        assert.equal(view.claims.size,0);assert.equal(view.cleanups.length,0);
      }
    }finally{view.group.userData.dispose();}
  }
});

test('canceling an order while staff hold the bottle returns that facing without charging',()=>{
  const {bag,sim,room,view,checkout,placeOrder,tick,sales}=store('bodega');
  try{
    checkout();placeOrder(menuFor(room.place).find(i=>i.product==='grocery-water'));
    const o=bag.order;tick(70,()=>o.ready);assert.ok(o.ready && bag.missing(room.place.id,o.slot.index,true));
    bag.cancelOrder();assert.equal(sim.cash,100);assert.equal(sales.length,0);assert.ok(!bag.missing(room.place.id,o.slot.index));
    assert.ok(view.actors.every(a=>!a.serviceOwner));
  }finally{view.group.userData.dispose();}
});

test('a guest who sits after the coffee is ready gets table delivery and the mug goes back with staff',()=>{
  const {bag,sim,room,view,checkout,placeOrder,go,tick}=store('coffee',7);
  try{
    checkout();placeOrder(menuFor(room.place)[0]);const o=bag.order;
    tick(60,()=>o.ready);assert.ok(o.ready && !o.table);
    const seat=room.seats.find(s=>{
      go(s.a,s.b);sim.seat={x:sim.player.x,z:sim.player.z};return !view.occupied.has(s) && diningTable(sim,view);
    });assert.ok(seat);
    tick(60,()=>o.ready && o.table);assert.ok(o.ready && o.table);
    assert.ok(bag.accept(o));assert.ok(bag.consume(o.food.id,view));assert.equal(sim.player.carry,'mug');
    tick(30,()=>view.cleanups.some(job=>job.mug && job.cleared));assert.ok(view.actors.some(a=>a.carry==='mug@0'));
    tick(30,()=>!view.cleanups.length);assert.equal(view.claims.size,0);
  }finally{view.group.userData.dispose();}
});

test('a requested takeaway is packed by the server and opens as the same dish from inventory',()=>{
  const {bag,sim,room,view,checkout,placeOrder,tick}=store('italian',6);
  try{
    checkout();placeOrder(menuFor(room.place).find(i=>i.name==='Spaghetti pomodoro'));
    const o=bag.order;tick(90,()=>o.ready);o.pack();assert.equal(o.ready,false);tick(4,()=>o.ready);
    assert.equal(o.employee.carry,'plate-togo-pasta');assert.ok(bag.accept(o));
    const packed=bag.held;assert.equal(sim.player.carry,'plate-togo-pasta');
    bag.receive(o.food.id);bag.setHand(packed);
    const saved=sim.shopping=new Shopping(sim);saved.restore(JSON.parse(JSON.stringify(bag.record())));
    assert.equal(saved.held,packed);assert.equal(sim.player.carry,'plate-togo-pasta');
    assert.ok(saved.consume(packed,view,false));tick(2);
    assert.equal(saved.held,'partial-2-'+packed);assert.equal(sim.player.carry,portionKey('plate-togo-pasta',4/3));
    assert.ok(saved.consume(saved.held,view));tick(4);
    assert.match(saved.heldEmpty().name,/takeout container/);
    assert.equal(saved.tossEmpty(),'plate-togo-pasta@0');
    saved.setHand(o.food.id);assert.equal(sim.player.carry,'plate-pasta');
  }finally{view.group.userData.dispose();}
});

test('spring rolls keep the current portion across save and reload',()=>{
  const {bag,sim,room,view,checkout,placeOrder,tick}=store('chinese',7);
  try{
    checkout();const rolls=menuFor(room.place).find(i=>i.name==='Spring rolls');
    assert.ok(placeOrder(rolls));const ticket=bag.order;tick(90,()=>ticket.ready);
    assert.equal(ticket.employee.carry,'plate-spring-rolls');assert.ok(bag.accept(ticket));
    assert.ok(bag.consume(ticket.food.id));assert.equal(sim.player.carry,'plate-spring-rolls');
    const twoBites=portionKey('plate-spring-rolls',4/3);
    tick(1.5);assert.equal(sim.player.carry,twoBites);
    assert.equal(bag.setHand(null),false);bag.leave(view);assert.equal(sim.player.carry,twoBites);
    const save=JSON.parse(JSON.stringify(bag.record()));sim.elapsed=0;
    const loaded=sim.shopping=new Shopping(sim);loaded.restore(save);assert.equal(sim.player.carry,twoBites);
    tick(.8);assert.equal(sim.player.carry,portionKey('plate-spring-rolls',2/3));
    tick(1.4);assert.equal(sim.player.carry,'plate-spring-rolls@0');tick(1);
    const empty='empty-'+ticket.food.id;assert.equal(loaded.held,empty);assert.equal(loaded.inventory[empty],1);
    assert.equal(loaded.consume(empty),false);assert.ok(loaded.discard(empty));assert.equal(sim.player.carry,null);
    assert.equal(loaded.discard(empty),false);assert.equal(sim.cash,100-rolls.price);
  }finally{view.group.userData.dispose();}
});

test('a seated meal changes on the actual table when eaten and stays empty when cleared',()=>{
  const {bag,sim,room,view,placeOrder,tick,go}=store('italian',7);
  try{
    assert.ok(room.seats.find(s=>{go(s.a,s.b);sim.seat={x:sim.player.x,z:sim.player.z};return diningTable(sim,view);}));
    const item=menuFor(room.place).find(i=>i.name==='Spaghetti pomodoro');
    assert.ok(placeOrder(item));const ticket=bag.order;tick(90,()=>ticket.ready);
    assert.ok(bag.accept(ticket));assert.ok(bag.consume(ticket.food.id,view));assert.equal(sim.player.carry,'fork');
    const plate=()=>view.group.children.find(c=>c.name==='Served plate' && c.visible);
    const served=plate(),full=served.geometry;
    assert.ok(bag.eating.utensil);
    const indices=view.group.getObjectByName('Stemware').parent.geometry.index.array,before=indices.slice();
    bag.eating.utensil.hold(true);assert.ok(!indices.every((i,n)=>i===before[n]));
    assert.equal(plate().userData.level,2);tick(1.5);assert.equal(plate().userData.level,4/3);
    assert.equal(plate(),served);assert.notEqual(served.geometry,full);
    tick(.8);assert.equal(plate().userData.level,2/3);
    tick(1.4);assert.equal(plate().userData.level,0);tick(1);assert.equal(sim.player.carry,null);
    assert.deepEqual(indices,before);
    assert.equal(bag.inventory['empty-'+ticket.food.id],undefined);
    tick(40,()=>view.cleanups.some(j=>j.cleared));
    assert.ok(view.actors.some(a=>a.carry==='plate-pasta@0'));assert.equal(plate(),undefined);
  }finally{view.group.userData.dispose();}
});

test('the player can ask for a lid and keep the same takeaway cup across a sip and reload',()=>{
  for(const [name,id] of [['Iced coffee','iced-coffee'],['Coffee','coffee']]){
    const {bag,sim,room,view,checkout,placeOrder,tick,sales}=store('coffee');
    try{
      checkout();
      const item=menuFor(room.place).find(i=>i.name===name);
      placeOrder(item);
      const order=bag.order,cup='drink-togo-'+id;
      tick(90,()=>order.ready);
      const choose=label=>{
        let row;
        const interaction={openList(title,choices){row=choices.find(r=>r.name===label);}};
        assert.ok(openFoodCounter({sim,interaction,save(){}}));
        assert.ok(row,label);row.run();
      };
      choose('Make it to go');
      assert.ok(!order.ready && !order.packed);
      tick(.5);
      assert.equal(order.employee.preparation?.lid.id,id);
      assert.equal(view.group.getObjectByName('Drink at pickup').userData.servingKey,id==='coffee'?'cup':'drink-iced-coffee');
      tick(2,()=>order.packed);
      assert.ok(order.packed && !order.ready);
      assert.equal(view.group.getObjectByName('Drink at pickup').userData.servingKey,cup);
      tick(2,()=>order.ready);
      assert.ok(order.ready && !order.employee.preparation);
      assert.equal(order.employee.carry,null);
      assert.ok(order.counterCup);
      const atCounter=()=>view.group.children.filter(o=>o.name==='Drink at pickup' && o.visible);
      assert.deepEqual(atCounter().map(c=>c.userData.servingKey),[cup]);
      assert.ok(order.packed);
      choose('Pay and collect');
      assert.equal(atCounter().length,0);
      const packed=bag.held;
      assert.equal(packed,'togo-'+order.food.id);
      assert.equal(sim.player.carry,cup);
      assert.deepEqual(sales,[item.price]);
      assert.ok(bag.consume(packed,view,false));tick(2);
      const saved=sim.shopping=new Shopping(sim);
      saved.restore(JSON.parse(JSON.stringify(bag.record())));
      assert.equal(sim.player.carry,cup+'@1.5');
      assert.equal(saved.held,'partial-3-'+packed);
      assert.ok(saved.consume(saved.held,view));tick(5);
      assert.equal(saved.tossEmpty(),cup+'@0');
      assert.equal(sim.cash,100-item.price);
    }finally{view.group.userData.dispose();}
  }
});

test('an opened drink stays partial across saves and finishing makes an empty container',()=>{
  const {bag,sim,view,tick}=store('bodega');
  try{
    const id='grocery-water',partial='partial-3-'+id;
    bag.receive(id);
    assert.ok(bag.consume(id,null,false));
    assert.equal(sim.pep,undefined);
    tick(2);
    assert.equal(bag.eating,null);
    assert.equal(bag.inventory[partial],1);
    const saved=JSON.parse(JSON.stringify(bag.record()));
    const loaded=sim.shopping=new Shopping(sim);loaded.restore(saved);
    assert.equal(sim.player.carry,id+'@1.5');
    assert.ok(loaded.consume(partial,null,true));
    tick(.8);loaded.clearEating();
    assert.equal(loaded.inventory['partial-2-'+id],1);
    assert.equal(sim.player.carry,id+'@1');
    assert.ok(loaded.consume('partial-2-'+id));
    tick(3);
    assert.equal(loaded.inventory['empty-'+id],1);
    assert.equal(loaded.inventory[partial],undefined);
  }finally{view.group.userData.dispose();}
});

test('opening a grocery before checkout keeps the remaining food and charges for that slot once',()=>{
  const {bag,sim,room,view,atShelf,checkout,placeOrder,tick,sales}=store('bodega');
  try{
    const chips=atShelf('grocery-chips');assert.ok(bag.take(sim.room,chips));
    const recordSale=(_shop,price)=>sales.push(price);
    assert.ok(bag.eatFromBasket(chips.id,view,false,recordSale));
    tick(2);assert.equal(bag.inventory['partial-2-'+chips.id],1);
    assert.ok(bag.missing(room.place.id,chips.index));
    const chipsPrice=bag.charges(room.place);
    const water=atShelf('grocery-water');assert.ok(bag.take(sim.room,water));
    checkout();assert.ok(placeOrder(null,true));const order=bag.order;
    tick(70,()=>order.ready);assert.ok(bag.accept(order));
    assert.equal(sim.cash,100-order.price);
    assert.deepEqual(sales,[chipsPrice,order.price-chipsPrice]);
    assert.equal(bag.basket,null);
  }finally{view.group.userData.dispose();}
});

test('collecting counter food with no cash can cause a single reported walkout',()=>{
  const {bag,sim,room,view,checkout,placeOrder,tick,calls,sales}=store('pizza',5);
  try{
    sim.cash=0;
    checkout();assert.ok(placeOrder(menuFor(room.place).find(item=>item.effect==='meal')));
    const order=bag.order;tick(90,()=>order.ready);assert.ok(order.ready,order.phase);
    assert.equal(bag.accept(order),false);
    assert.ok(bag.accept(order,true,true));assert.equal(bag.inventory['togo-'+order.food.id],1);
    assert.equal(bag.charges(room.place),order.price);assert.equal(sales.length,0);
    bag.witness=()=>true;
    bag.leave(view);sim.room=null;tick(12);bag.leave(view);
    assert.equal(calls.length,1);assert.equal(sim.cash,0);
  }finally{view.group.userData.dispose();}
});

test('clothing and haircut services can be taken before checkout',()=>{
  for(const kind of ['clothes','barber']){
    const {sim,bag,room,view,sales,checkout}=store(kind);
    try{
      const item=fittingStock(room.place)[0];sim.cash=0;
      const sale=(_place,price)=>sales.push(price);
      assert.ok(purchaseStock(sim,room.place,item,{unpaid:true,sale}));
      assert.equal(sim.cash,0);assert.equal(bag.charges(room.place),item.price);
      if(kind==='clothes'){
        assert.equal(sim.purchases[item.sku],1);
        purchaseStock(sim,room.place,item,{unpaid:true,sale});
        assert.equal(bag.charges(room.place),item.price);
      }
      sim.cash=item.price;
      if(kind==='clothes'){
        assert.equal(bag.payCharges(room.place),false);
        checkout();
      }
      assert.ok(bag.payCharges(room.place));assert.equal(bag.payCharges(room.place),false);
      assert.equal(sim.cash,0);assert.deepEqual(sales,[item.price]);
    }finally{view.group.userData.dispose();}
  }
});

test('the bill takes priority over nearby clothing, even when short of cash',()=>{
  const {sim,bag,room,view,go,checkout,sales}=store('clothes',7,12,'UNIQLO');
  try{
    const item=fittingStock(room.place).find(t=>t.sku==='cotton-sky');
    const saved=[];
    let pick,rows;
    const interaction={openList(title,next,choose){rows=next;pick=choose;}};
    const open=()=>browseShop({sim,interaction,title:room.name,menu:menuFor(room.place),
      start:item.sku,available:()=>true,getLook:()=>({}),applyLook:()=>{},sale:(_shop,n)=>sales.push(n),save:()=>saved.push(sim.cash)});
    go(2.1,1.98);
    open();
    pick(rows.find(row=>row.item?.sku===item.sku));
    assert.deepEqual(rows.map(row=>row.name),['Wear it and pay at checkout','Back to selection']);
    pick(rows[0]);assert.equal(sim.cash,100);assert.equal(bag.charges(room.place),22);
    assert.ok(rows.find(row=>row.checkout).disabled);
    checkout();
    sim.cash=20;open();
    assert.equal(rows[0].name,'Pay outstanding bill');
    assert.equal(rows[0].disabled,false);assert.match(rows[0].note,/Short \$2\.00/);
    pick(rows[0]);
    assert.equal(sim.cash,20);assert.equal(bag.charges(room.place),22);
    // Deposits and job pay can land with the list still open.
    sim.cash=100;
    assert.equal(rows[0].name,'Pay outstanding bill');
    assert.equal(rows[0].disabled,false);pick(rows[0]);
    assert.equal(sim.cash,78);assert.equal(bag.basket,null);
    assert.deepEqual(saved,[100,78]);assert.deepEqual(sales,[22]);
    assert.equal(sim.purchases[item.sku],1);
  }finally{view.group.userData.dispose();}
});

test('a cupcake handoff uses one prompt and requires walking back to the counter',()=>{
  const {bag,sim,view,room,placeOrder,tick,checkout,go}=store('bakery',7,4,'Baked by Melissa');
  try{
    const item=menuFor(room.place).find(t=>t.name==='Red velvet mini');
    checkout();
    assert.ok(placeOrder(item));
    const o=bag.order;
    tick(60,()=>o.ready);
    assert.ok(o.ready,o.phase);
    assert.equal(o.hint,'G · Red velvet mini · Ready for pickup');
    assert.notEqual(sim.notice,o.phase+'.');
    go(-3,.54);tick(.32);
    assert.equal(o.hint,'Red velvet mini · Collect at the counter');
    assert.equal(bag.accept(o),false);
    checkout();tick(.32);assert.match(o.hint,/^G · /);
    assert.ok(bag.accept(o));assert.equal(sim.cash,98.25);
    assert.equal(sim.player.carry,'plate-mini-velvet');
    assert.equal(bag.inventory['meal-bakery-red-velvet-mini'],1);
  }finally{view.group.userData.dispose();}
});

test('a doughnut is handed over in paper and eaten in the hand even at a dining table',()=>{
  const {bag,sim,room,view,tick,go,placeOrder,checkout}=store('donuts',7);
  try{
    checkout();
    const item=menuFor(room.place).find(i=>i.name==='Glazed doughnut');
    assert.ok(placeOrder(item));const order=bag.order;tick(90,()=>order.ready);
    order.pack();tick(10,()=>order.ready);
    assert.equal(order.employee.carry,'plate-togo-doughnut');
    assert.ok(bag.accept(order));assert.equal(sim.player.carry,'plate-togo-doughnut');
    const id=bag.held;
    assert.ok(room.seats.find(s=>{go(s.a,s.b);sim.seat={x:sim.player.x,z:sim.player.z};return diningTable(sim,view);}));
    assert.ok(bag.consume(id,view,false));assert.equal(bag.eating.table,null);
    assert.equal(sim.player.carry,'plate-togo-doughnut');tick(2);
    assert.equal(bag.held,'partial-2-'+id);
    assert.ok(bag.consume(bag.held,view));tick(4);
    assert.equal(sim.player.carry,'plate-togo-doughnut@0');
    assert.match(pantryItem(bag.held).name,/paper wrapper/);
    assert.equal(view.cleanups.length,0);
  }finally{view.group.userData.dispose();}
});

test('dine-in doughnuts lift off the plate and leave it on the table for staff',()=>{
  const {bag,sim,room,view,tick,go}=store('donuts',7);
  try{
    assert.ok(room.seats.find(s=>{go(s.a,s.b);sim.seat={x:sim.player.x,z:sim.player.z};return diningTable(sim,view);}));
    const id='meal-donuts-glazed-doughnut';
    bag.receive(id);assert.equal(sim.player.carry,'plate-doughnut');
    assert.ok(bag.consume(id,view));assert.equal(sim.player.carry,'plate-hand-doughnut');
    const plate=view.group.children.find(c=>c.visible && c.name==='Served plate');
    assert.equal(plate.userData.level,0);tick(4.4);
    assert.equal(bag.held,null);assert.equal(view.cleanups[0].emptyCarry,'plate-doughnut@0');
  }finally{view.group.userData.dispose();}
});

test('legacy bagged meals migrate one packed unit and retain the rest of the stack',()=>{
  const sim={player:{},elapsed:0},bag=new Shopping(sim),id='meal-italian-spaghetti-pomodoro';
  bag.restore({inventory:{[id]:2,'empty-meal-donuts-glazed-doughnut':1},held:id,wrapped:true});
  assert.equal(bag.inventory[id],1);assert.equal(bag.inventory['togo-'+id],1);
  assert.equal(sim.player.carry,'plate-togo-pasta');
  bag.setHand('empty-togo-meal-donuts-glazed-doughnut');assert.equal(bag.tossEmpty(),'plate-togo-doughnut@0');
});

test('an uncollected café cup follows a guest to their seat and clears on cancel',()=>{
  for(const change of ['walk away','seat','cancel while packing']){
    const {sim,room,bag,view,placeOrder,tick,go}=store('coffee',7.43);
    const cups=()=>view.group.children.filter(m=>m.visible && m.name==='Drink at pickup');
    const r=room.register;
    try{
      go(r.a-r.da,r.b-r.db);
      assert.ok(placeOrder(menuFor(room.place).find(f=>f.name==='Iced coffee')));
      const o=bag.order;
      tick(90,()=>o.ready);
      assert.ok(o.ready && o.counterCup);
      const first=cups()[0];
      assert.ok(first && first.userData.servingKey==='drink-iced-coffee');
      if(change==='seat'){
        const chair=room.seats.find(s=>{
          go(s.a,s.b);sim.seat={x:sim.player.x,z:sim.player.z};return diningTable(sim,view);
        });
        assert.ok(chair);
        tick(.1);
        assert.ok(o.table && !o.ready && o.task.glass.collect);
        assert.equal(o.employee.carry,'drink-iced-coffee');
        assert.equal(first.parent,null);
        tick(40,()=>o.ready);
        assert.ok(o.table && o.ready && !o.employee);
        assert.deepEqual(cups().map(c=>c.userData.servingKey),['drink-iced-coffee']);
        assert.ok(bag.accept(o,true));
      }else if(change==='walk away'){
        go(r.a+3.6,r.b+2.2);tick(47);
      }else{
        o.pack();tick(.7);bag.cancelOrder();
      }
      assert.equal(bag.order,null);
      assert.ok(!cups().length && !view.actors.some(a=>a.serviceOwner || a.preparation));
      if(change!=='seat')assert.equal(sim.cash,100);
    }finally{view.group.userData.dispose();}
  }
});

test('a customer can carry two sleeves, put one back and pay only for the other',()=>{
  const {sim,bag,view,checkout}=store('music',7,11,'Downtown Records');
  try{
    const place=view.plan.place,[one,two]=fittingStock(place),sales=[];
    const options={unpaid:true,sale:(_shop,n)=>sales.push(n)};
    assert.ok(purchaseStock(sim,place,one,options));
    assert.equal(sim.player.carry,one.sku);
    assert.ok(purchaseStock(sim,place,two,options));
    assert.equal(sim.player.carry,two.sku);
    assert.equal(bag.charges(place),one.price+two.price);
    assert.equal(sim.purchases?.[two.sku],undefined);
    assert.equal(bag.returnStock(place,two),true);
    assert.equal(sim.player.carry,one.sku);
    assert.equal(bag.returnStock(place,two),false);
    assert.equal(bag.charges(place),one.price);
    assert.equal(bag.payCharges(place),false);
    checkout();
    assert.equal(bag.payCharges(place),true);
    assert.equal(bag.payCharges(place),false);
    assert.equal(sim.player.carry,'parcel-wide-'+one.tile);
    assert.ok(bag.payment && bag.stockInHand.wrapped);
    assert.equal(sim.purchases[one.sku],1);
    assert.equal(bag.stockInHand.unpaid,false);
    assert.deepEqual(sales,[one.price]);
    assert.equal(bag.returnStock(place,one),false);
    bag.setHand(null);
    assert.equal(sim.player.carry,null);
  }finally{view.group.userData.dispose();}
});

test('an unpaid souvenir stays reserved during a warning and changes hands once at a walkout',()=>{
  const {sim,view,bag,tick,calls}=store('gifts',8,12,'NYC souvenirs');
  try{
    const place=view.plan.place,mug=fittingStock(place).find(i=>i.form==='mug');
    assert.ok(purchaseStock(sim,place,mug,{unpaid:true}));
    assert.equal(sim.player.carry,mug.sku);
    bag.witness=()=>true;
    bag.leave(view);sim.room=null;
    assert.ok(bag.basket.until && !sim.purchases);
    tick(12);bag.closeUnpaid();
    assert.equal(sim.purchases[mug.sku],1);
    assert.equal(bag.stockInHand.unpaid,false);
    assert.equal(calls.length,1);
    assert.equal(sim.cash,100);
  }finally{view.group.userData.dispose();}
});

test('a guest can beat the server to their plate, then hand it back only at the till',()=>{
  const {bag,sim,room,view,placeOrder,tick,go,checkout}=store('italian',7);
  try{
    assert.ok(room.seats.find(s=>{go(s.a,s.b);sim.seat={x:sim.player.x,z:sim.player.z};return diningTable(sim,view);}));
    const item=menuFor(room.place).find(i=>i.name==='Spaghetti pomodoro');
    assert.ok(placeOrder(item));const ticket=bag.order;tick(90,()=>ticket.ready);
    assert.ok(bag.accept(ticket));assert.ok(bag.consume(ticket.food.id,view));
    tick(8,()=>!bag.eating);
    const job=bag.ownDish(view),id='empty-'+ticket.food.id;
    assert.equal(job.emptyId,id);
    job.server={};assert.ok(!bag.takeDish(view,job));delete job.server;
    const menu=()=>{
      let list;
      openFoodCounter({sim,save(){},$:()=>({}),interaction:{openList(_,rows){list=rows;}}});
      return list;
    };
    const choice=menu().find(row=>row.name==='Pick up empty dish');
    choice.run();choice.run();
    assert.equal(sim.player.carry,'plate-pasta@0');assert.equal(bag.inventory[id],1);
    assert.equal(view.cleanups.length,0);assert.ok(!view.claims.has(job.table));
    assert.ok(!view.group.children.some(c=>c.name==='Served plate' && c.visible));
    sim.seat=null;go(room.register.a+3,room.register.b);
    assert.equal(bag.returnDish(id),false);
    checkout();
    const give=menu().find(row=>row.name==='Return empty dish');
    const cash=sim.cash;give.run();give.run();
    assert.equal(sim.cash,cash);assert.equal(sim.player.carry,null);
    assert.ok(!bag.inventory[id]);assert.equal(bag.tossEmpty(),null);
  }finally{view.group.userData.dispose();}
});

test('a thrown mug costs a single collectible and never comes back on the receipt',()=>{
  const {sim,view,bag,checkout,tick}=store('gifts',8,12,'NYC souvenirs');
  try{
    const place=view.plan.place,item=fittingStock(place).find(i=>i.form==='mug'),{sku}=item;
    assert.ok(purchaseStock(sim,place,item));
    checkout();
    assert.ok(bag.payCharges(place));
    assert.equal(bag.heldEmpty(),null,'a wrapped mug cannot be thrown through the bag');
    tick(1);
    assert.equal(bag.heldEmpty(),null);
    assert.ok(bag.presentStock(item,false));
    assert.equal(bag.heldEmpty(),item);
    assert.equal(bag.tossEmpty(()=>1),null);
    sim.favoriteGift=sku;assert.equal(bag.tossEmpty(),null);
    sim.favoriteGift=undefined;assert.equal(bag.tossEmpty(),sku);
    assert.ok(!sim.purchases[sku]);assert.equal(bag.tossEmpty(),null);
    assert.ok(purchaseStock(sim,place,item,{unpaid:true}));
    assert.equal(bag.tossEmpty(),sku);
    assert.equal(bag.returnStock(place,item),false);
    assert.equal(bag.charges(place),item.price);
    assert.ok(bag.payCharges(place));
    assert.ok(!sim.purchases[sku]);assert.equal(sim.player.carry,null);
    assert.equal(sim.cash,100-2*item.price);
  }finally{view.group.userData.dispose();}
});

test('a bagel lifts free of the plate for both a table order and a wrapped order',()=>{
  const {sim,room,view,bag,go,tick}=store('bagels',8,11);
  try{
    assert.ok(room.seats.find(s=>{go(s.a,s.b);sim.seat={x:sim.player.x,z:sim.player.z};return diningTable(sim,view);}));
    for(const prefix of ['','togo-']){
      const id=prefix+'meal-bagels-bagel-with-cream-cheese';
      if(prefix)sim.seat=null;
      bag.receive(id);assert.ok(bag.consume(id,view));
      assert.equal(sim.player.carry,'plate-hand-bagel');assert.ok(bag.eating.handheld);
      assert.ok(!bag.eating.utensil);
      tick(1.45);assert.equal(sim.player.carry,portionKey('plate-hand-bagel',4/3));
      tick(3);
      if(!prefix)assert.equal(view.cleanups[0].emptyCarry,'plate-bagel@0');
      else assert.equal(bag.held,'empty-'+id);
    }
  }finally{view.group.userData.dispose();}
});

test('a packaged print passes from the clerk once and walking off frees the clerk without reversing payment',()=>{
  const {sim,room,view,bag,checkout,tick}=store('art',7.4,12,'Gallery');
  try{
    const place=room.place,item=fittingStock(place).find(t=>t.form==='frame');
    assert.ok(item && purchaseStock(sim,place,item));
    assert.equal(sim.player.carry,item.sku);
    assert.ok(!bag.payCharges(place));
    checkout();
    sim.player.angle=Math.PI;
    assert.ok(bag.payCharges(place));
    assert.ok(bag.handover);
    assert.equal(sim.purchases[item.sku],1);
    assert.equal(sim.player.carry,'parcel-tall-'+item.tile);
    tick(.6);
    const desk=view.clerk.stockSale;
    assert.ok(desk?.parcel.height>.55);
    assert.equal(desk,bag.handover.task);
    sim.player.x+=.48;
    tick(.15);
    assert.ok(!bag.handover && !view.clerk.stockSale);
    assert.ok(!bag.payCharges(place));
    assert.equal(sim.purchases[item.sku],1);
    assert.equal(sim.cash,100-item.price);
    assert.ok(bag.presentStock(item,false));
    assert.equal(sim.player.carry,item.sku);
  }finally{view.group.userData.dispose();}
});
