import test from 'node:test';
import {receiveImpulse} from '../dist/character-physics.js';
import { Reputation } from '../dist/reputation.js';
import assert from 'node:assert/strict';
import { planRoom,buildRoom,roomKind } from '../dist/interiors.js';
import { populateShop } from '../dist/shop-life.js';
import { startCounterOrder,stepCounterOrder,stepServiceJobs } from '../dist/facility-visits.js';
import { callServer,openTableService,promptTableService,tableMenu,waitsTables } from '../dist/table-service.js';
import { stationOf } from '../dist/kitchen-line.js';
import { recipeFor } from '../dist/recipes.js';
import { shutIn } from '../dist/service-way.js';
import { menuFor } from '../dist/menu.js';
import { Shopping,diningTable } from '../dist/shopping.js';
import {clearingLoad} from '../dist/clearing.js';
import {serviceTable,tabletop,plateSeat} from '../dist/dining-place.js';
import {formalSetting} from '../dist/place-setting.js';
import {floorAt} from '../dist/room-walk.js';
import { roomPoint,ShopDoor } from '../dist/room.js';
import { KIND } from '../dist/places.js';

const EATING=Object.keys(KIND).filter(kind=>roomKind({kind})==='eat');
function store(kind,width=7,deep=10,name='Test '+kind){
  const place={id:kind+'-'+width+'-'+deep,name,kind,x:0,z:0};
  const front={place,x:0,z:0,tx:1,tz:0,nx:0,nz:1,width};
  const room=planRoom(front,(x,z)=>z<=0 && z>=-deep),group=buildRoom(room);
  const view={plan:room,group,actors:[],floor:0,occupied:new Set(),door:new ShopDoor()};
  populateShop(view);
  const sales=[],calls=[],said=[];
  const sim={room:{...room},player:{mode:'walk',x:0,z:-.4,y:0},doorway:view,cash:500,elapsed:0,_say(s){this.notice=s;said.push(s);},_random:()=>0,offence:(...args)=>calls.push(args)};
  sim.shopping=new Shopping(sim);
  // The choices as the player sees them: the last list opened, and a way to pick from it.
  const ui={open:false,last:null,
    openList(title,rows,onPick,opts={}){if(opts.available && !opts.available())return;this.last?.opts.onClose?.();this.last={title,rows,onPick,opts};this.open=true;},
    pick(test){
      const {rows,onPick,opts}=this.last,row=rows.find(r=>!r.disabled && (typeof test==='string'?r.name.startsWith(test):test(r)));
      assert.ok(row,'no choice '+test+' among '+rows.map(r=>r.name).join(' | '));
      this.open=false;this.last=null;opts.onClose?.();onPick(row);return row;
    }};
  const ctx={$:()=>({hidden:true,textContent:''}),sim,interaction:ui,sale:(_p,n)=>sales.push(n),save(){}};
  function sitAt(spot){sim.room.a=spot.a;sim.room.b=spot.b;[sim.player.x,sim.player.z]=roomPoint(room,spot.a,spot.b);sim.seat={x:sim.player.x,z:sim.player.z};return diningTable(sim,view);}
  const phases=[];
  function tick(seconds,until=()=>false){
    for(let i=0;i<seconds*20;i++){
      sim.elapsed+=.05;sim.shopping.tick();stepCounterOrder(sim,view,.05);stepServiceJobs(view,sim.elapsed);promptTableService(ctx);
      const phase=sim.shopping.order?.phase;if(phase && phase!==phases.at(-1))phases.push(phase);
      if(until())return true;
    }
    return until();
  }
  const seats=()=>room.seats.filter(spot=>sitAt(spot));
  return {view,sim,bag:sim.shopping,room,tick,sitAt,seats,ui,ctx,sales,calls,said,phases};
}

test('nobody on the staff of an eating place is walled in behind its counter',()=>{
  for(const kind of EATING)for(const width of [4,5,6,7.5,9])for(const deep of [5,6.5,9,14]){
    const room=planRoom({place:{id:kind,name:kind,kind,x:0,z:0},x:0,z:0,tx:1,tz:0,nx:0,nz:1,width},(x,z)=>z<=0 && z>=-deep);
    assert.deepEqual(shutIn(room),[],`${kind} ${width} by ${deep}`);
  }
});

test('an order placed from any table is brought, in the narrow rooms that once left guests waiting for good',()=>{
  for(const [kind,width,deep,name] of [['chinese',7,14,'Rice Noodle House'],['chinese',7,6,'Hong Kong Cafe'],['chinese',4,14],['mexican',4,14],['latin',4,14],['mediterranean',4,6],['mediterranean',6,6.5],['coffee',4,14],['burgers',5,9],
    ['italian',4,4,'Trattoria'],['french',7,12,'Brasserie'],['steakhouse',6,10,'Keens'],['seafood',7,12,'Oyster Bar']]){
    const {view,sim,bag,room,tick,seats}=store(kind,width,deep,name);
    try{
      const tables=seats();assert.ok(tables.length,kind+' has a table');
      if(name==='Rice Noodle House')assert.ok(tables.some(spot=>spot.seatKind==='stool'));
      for(const spot of tables){
        sim.room.a=spot.a;sim.room.b=spot.b;[sim.player.x,sim.player.z]=roomPoint(room,spot.a,spot.b);sim.seat={x:sim.player.x,z:sim.player.z};
        const item=menuFor(room.place).find(i=>i.effect==='meal' && !i.product)||menuFor(room.place).find(i=>!i.product);
        assert.ok(startCounterOrder(sim,view,{item,sale(){}}),kind+' '+sim.notice);
        const order=bag.order;
        assert.ok(tick(200,()=>order.ready),`${kind} ${width} by ${deep}: ${order.phase}`);
        bag.cancelOrder();tick(1);
      }
    }finally{view.group.userData.dispose();}
  }
});

test('diner orders use the open edge of the pass and release their plate slot',()=>{
  // In this plan the plates used to send the server into a one-person
  // kitchen aisle, where the cook was already at work on the next dish.
  for(const name of ['Test 8','Test 0']){
    const {view,room,sim,bag,tick,sitAt,seats}=store('american',7,12,name);
    try{
      const pass=room.things.find(t=>t.shape==='passShelf');
      const seat=seats().find(s=>name==='Test 8'?s.seatKind==='booth'&&s.b>4:s.seatKind==='stool');
      assert.ok(pass && seat);
      const table=sitAt(seat);
      const start=()=>{
        const item=menuFor(room.place).find(i=>i.effect==='meal');
        assert.ok(startCounterOrder(sim,view,{item,sale(){}}));
        const order=bag.order;
        assert.ok(tick(100,()=>order.task?.phase==='Collecting your order'));
        assert.equal(view.pass.support,pass);
        assert.ok(view.pass.slots.includes(order.portion));
        assert.ok(order.task.point.b<pass.b);
        return order;
      };
      start();
      bag.cancelOrder();tick(1);
      assert.ok(view.pass.slots.every(Number.isInteger));
      const order=start();
      assert.ok(tick(100,()=>order.ready),order.phase);
      assert.equal(order.table,table);
      assert.ok(view.pass.slots.every(Number.isInteger));
      bag.cancelOrder();
    }finally{view.group.userData.dispose();}
  }
});

test('a sitting: the server is waved over, asks, takes the order, the kitchen cooks it step by step, and the check is paid with a tip',()=>{
  for(const kind of ['italian','american','chinese','pizza','japanese','mediterranean','coffee']){
    const {view,sim,bag,room,tick,sitAt,seats,ui,ctx,sales,said,phases}=store(kind);
    try{
      const spot=seats()[0];assert.ok(spot,kind);sitAt(spot);
      assert.ok(waitsTables(view));
      assert.ok(openTableService(ctx));const ticket=bag.order;assert.ok(ticket?.dineIn);assert.equal(ticket.stage,'hailed');
      assert.ok(tick(90,()=>ui.open),kind+' server arrives: '+ticket.phase);
      // They greet the guest by the name of the place and wait for an answer.
      assert.match(ui.last.opts.message,/Test /);assert.match(ui.last.title,/your server$/);
      ui.pick('What do you recommend');assert.match(ui.last.rows[0].name,/^I will have the /);
      ui.pick('Let me see the menu');
      const menu=tableMenu(room.place), dish=menu.find(d=>!d.drink && recipeFor(d.item,kind).length>=3)||menu.find(d=>!d.drink), drink=menu.find(d=>d.drink);
      ui.pick(dish.item.name);if(ui.open)ui.pick(drink?drink.item.name:'Nothing');
      assert.equal(sim.cash,500,'nothing is paid before the check');
      assert.ok(tick(300,()=>ticket.stage==='dining'),kind+' served: '+ticket.phase);
      assert.deepEqual(ticket.items.map(d=>d.state),ticket.items.map(()=>'table'));
      // Every step of the dish's recipe was worked in the kitchen, in order.
      const steps=recipeFor(dish.item,kind).map(step=>step.say), seen=phases.filter(p=>steps.some(s=>p.endsWith(' · '+s))).map(p=>p.split(' · ').slice(1).join(' · '));
      assert.deepEqual(seen,steps,kind+' '+dish.item.name);
      assert.ok(phases.some(p=>/calls it in: /.test(p)) || !steps.length);
      assert.ok(view.group.children.some(c=>c.name==='Served plate' && c.visible),'the plate is on the table');
      for(const _ of ticket.items){openTableService(ctx);ui.pick(r=>/^(Eat|Drink) the /.test(r.name));assert.ok(bag.eating);tick(10,()=>!bag.eating);tick(.5);}
      assert.ok(ticket.items.every(d=>d.state==='eaten'));assert.ok(sim.pep>0);
      tick(60,()=>!view.cleanups.length);
      openTableService(ctx);ui.pick('Ask for the check');
      assert.ok(tick(120,()=>ui.open),'the check comes: '+ticket.phase);
      assert.match(ticket.hint,/G · Review check/);
      const due=dish.price+(drink?drink.price:0);assert.match(ui.last.opts.message,new RegExp('Total \\$'+due.toFixed(2).replace('.','\\.')));
      const check=ui.last.opts.check;
      const {mesh,spot:mark,target}=ticket.book;
      let removed=0;
      for(const part of [mesh.material,mesh.geometry])part.addEventListener('dispose',()=>removed++);
      assert.equal(mesh.parent,view.group);
      assert.ok(mesh.visible && mesh.position.distanceTo(target)<1e-7);
      assert.ok(Math.abs(mark.a-ticket.table.a)<ticket.table.w/2);
      assert.ok(Math.abs(mark.b-ticket.table.b)<ticket.table.d/2);
      assert.equal(check.total,due);
      assert.equal(ui.last.rows[0].note,'Cash · $'+(due*1.2).toFixed(2));
      assert.match(check.seat,/^Table \d+/);
      assert.equal(check.server,ticket.talk.server.name);
      assert.deepEqual(check.lines.map(l=>l.name),ticket.items.map(d=>d.item.name));
      ui.pick('Not yet');
      tick(1);
      assert.ok(!ui.open && !ticket.employee);
      assert.equal(sim.cash,500);
      assert.ok(openTableService(ctx));
      assert.equal(ui.last.opts.check,check);
      assert.equal(ticket.book.mesh,mesh);
      sim.reputation=new Reputation({score:20});
      ui.pick('Pay with a 20% tip');
      assert.equal(sim.reputation.score,19);assert.equal(sim.reputation.goodTurns,1);
      assert.ok(Math.hypot(bag.payment.x-target.x,bag.payment.z-target.z)<.065);
      assert.equal(ticket.pay(.2),false,'a paid check cannot be paid twice');
      assert.ok(Math.abs(sim.cash-(500-due*1.2))<.011);assert.deepEqual(sales,[due]);
      assert.ok(tick(90,()=>ticket.task?.receipt?.phase==='collect'));
      assert.ok(!bag.payment && mesh.parent && mesh.visible);
      assert.ok(mesh.getObjectByName('Cash on the check').visible);
      assert.ok(tick(90,()=>!bag.order),'the ticket closes: '+ticket.phase);
      assert.equal(mesh.parent,null);assert.equal(removed,2);
      tick(90,()=>!view.cleanups.length && !view.claims.size);
      assert.equal(view.claims.size,0);assert.ok(view.actors.every(a=>!a.serviceOwner));
      assert.ok(said.some(line=>/Thank you so much/.test(line)));
    }finally{view.group.userData.dispose();}
  }
});

test('what is on the heat can be seen at the station while a step is worked, and is gone after',()=>{
  const {view,bag,tick,sitAt,seats,ui,ctx}=store('italian');
  try{
    for(const actor of view.actors)actor.rest=Infinity;
    sitAt(seats()[0]);openTableService(ctx);const ticket=bag.order;tick(90,()=>ui.open);
    ui.pick('I am ready');ui.pick('Spaghetti pomodoro');ui.pick('Nothing');
    const wares=()=>view.group.children.filter(c=>c.name==='Cookware in use');
    let seen=new Set(),cook=null;
    tick(200,()=>{
      if(ticket.phase.startsWith('Chef · ')){cook=ticket.employee;for(const ware of wares())seen.add(ware.userData.ware);}
      return ticket.stage==='dining';
    });
    assert.equal(cook.spot.role,'cook');
    assert.ok(seen.has('pot') && seen.has('pan'),[...seen].join());
    assert.equal(wares().length,0);
    assert.ok(stationOf(view,'range') && stationOf(view,'pass'));
  }finally{view.group.userData.dispose();}
});

test('asking for a few minutes sends the server away until they are called back',()=>{
  const {view,sim,bag,tick,sitAt,seats,ui,ctx}=store('american');
  try{
    sitAt(seats()[0]);openTableService(ctx);const ticket=bag.order;tick(90,()=>ui.open);
    ui.pick('I need a few minutes');assert.ok(tick(30,()=>ticket.stage==='seated'));
    assert.ok(tick(60,()=>view.actors.every(a=>!a.serviceOwner)),'the server is free for other tables');
    openTableService(ctx);ui.pick('Call your server');
    assert.ok(tick(90,()=>ui.open && ticket.talk?.kind==='greeting'));
    ui.pick('I am ready');assert.ok(ui.last.rows.some(r=>r.item));
    // Nothing ordered yet costs nothing to walk away from.
    ui.pick(r=>r.item);if(ui.open)ui.pick('Nothing');tick(3);
    openTableService(ctx);ui.pick('Cancel the order');assert.equal(bag.order,null);assert.equal(sim.cash,500);
    tick(30);assert.equal(view.claims.size,0);assert.ok(view.actors.every(a=>!a.serviceOwner));
  }finally{view.group.userData.dispose();}
});

test('a guest with no cash can order and leave an unfinished serving on the table',()=>{
  const {view,sim,bag,tick,sitAt,seats,ui,ctx}=store('italian');
  try{
    sim.cash=0;
    const table=sitAt(seats()[0]);openTableService(ctx);const ticket=bag.order;
    assert.ok(tick(90,()=>ui.open));
    ui.pick('I am ready to order');
    const dish=tableMenu(ticket.room.place).find(d=>!d.drink);
    ui.pick(dish.item.name);
    if(ui.open)ui.pick('Nothing');
    assert.ok(tick(120,()=>ticket.stage==='dining'));
    const setting=ticket.items[0].setting;
    const fixture=view.plan.things.find(t=>t.shape==='placeSetting' && t.a===table.a && t.b===table.b);
    const {settings}=formalSetting(fixture,view.plan);
    const distance=s=>Math.hypot(s.x-sim.room.a,s.z-sim.room.b);
    const nearest=settings.sort((a,b)=>distance(a)-distance(b))[0];
    assert.deepEqual([setting.a,setting.b,setting.surface],[nearest.x,nearest.z,table.h+.022]);
    const plate=()=>view.group.children.find(p=>p.visible && p.name==='Served plate' && p.userData.setting===setting);
    assert.equal(plate().userData.level,2);
    openTableService(ctx);ui.pick('Take a bite');
    assert.equal(bag.eating.setting,setting);
    const indices=view.group.getObjectByName('Stemware').parent.geometry.index.array;
    const before=indices.slice();
    bag.eating.utensil.hold(true);
    bag.clearEating();
    assert.deepEqual(indices,before);
    assert.equal(ticket.items[0].remaining,3);
    openTableService(ctx);ui.pick('Take a bite');
    assert.ok(tick(5,()=>!bag.eating));
    assert.equal(plate().userData.level,4/3);
    assert.equal(ticket.items[0].state,'table');assert.equal(ticket.items[0].remaining,2);
    assert.equal(view.claims.get(table),ticket);
    assert.equal(ticket.due(),dish.price);
    openTableService(ctx);ui.pick('Eat the');
    assert.ok(tick(5,()=>!bag.eating));
    assert.equal(ticket.items[0].state,'eaten');assert.equal(ticket.due(),dish.price);
    openTableService(ctx);ui.pick('Ask for the check');
    assert.ok(tick(90,()=>ui.open));
    assert.ok(ui.last.rows.filter(r=>r.name.startsWith('Pay')).every(r=>r.disabled));
    assert.equal(ui.last.rows.find(r=>r.name==='Pay, no tip').note,'Insufficient funds');
    ui.pick('Not yet');
    sim.bank={checking:dish.price*100};
    openTableService(ctx);
    const noTip=ui.last.rows.find(r=>r.name==='Pay, no tip');
    assert.ok(!noTip.disabled);
    assert.match(noTip.note,/^Card · /);
    assert.ok(ui.last.rows[0].disabled);
    ui.pick('Not yet');
    const {mesh}=ticket.book;
    bag.cancelOrder();
    assert.equal(mesh.parent,null);
    assert.equal(ticket.book,null);
    assert.equal(bag.charges(view.plan.place),dish.price);
  }finally{view.group.userData.dispose();}
});

test('the use-item control takes a single table bite or finishes the same course, then offers the drink',()=>{
  const {view,sim,bag,tick,sitAt,seats,ui,ctx}=store('italian');
  try{
    sitAt(seats()[0]);openTableService(ctx);const ticket=bag.order;
    assert.equal(bag.usableServing(),null);
    tick(90,()=>ui.open);ui.pick('I am ready');
    const menu=tableMenu(view.plan.place),dish=menu.find(d=>!d.drink),drink=menu.find(d=>d.drink);
    ui.pick(dish.item.name);ui.pick(drink.item.name);
    assert.ok(tick(300,()=>ticket.stage==='dining'));
    const due=ticket.due(),seat=sim.seat;
    sim.seat=null;assert.equal(bag.usableServing(),null);sim.seat=seat;
    assert.equal(bag.usableServing().name,dish.food.name);
    assert.ok(bag.usableServing().start());tick(5,()=>!bag.eating);
    const plate=ticket.items.find(d=>!d.drink);
    assert.equal(plate.state,'table');assert.equal(plate.remaining,2);
    assert.ok(bag.usableServing().start());
    assert.ok(bag.finishServing(bag.eating));tick(5,()=>!bag.eating);
    assert.equal(plate.state,'eaten');assert.equal(bag.usableServing().name,drink.food.name);
    assert.equal(ticket.due(),due);
  }finally{view.group.userData.dispose();}
});

test('packing a partly eaten table order preserves its remaining bites and its check',()=>{
  const {view,bag,tick,sitAt,seats,ui,ctx}=store('italian');
  try{
    sitAt(seats()[0]);openTableService(ctx);const ticket=bag.order;
    tick(90,()=>ui.open);ui.pick('I am ready');ui.pick('Spaghetti pomodoro');if(ui.open)ui.pick('Nothing');
    assert.ok(tick(300,()=>ticket.stage==='dining'));
    const dish=ticket.items.find(d=>!d.drink),due=ticket.due();
    ticket.consume(dish,false);tick(5,()=>!bag.eating);
    openTableService(ctx);ui.pick('Pack spaghetti pomodoro to go');
    assert.equal(bag.held,'partial-2-togo-meal-italian-spaghetti-pomodoro');
    assert.equal(dish.state,'packed');assert.equal(ticket.due(),due);assert.equal(ticket.pack(dish),false);
  }finally{view.group.userData.dispose();}
});

test('walking out on a served meal is reported by staff who see it; standing up before anything arrives only cancels',()=>{
  const fled=store('american');
  try{
    const {view,sim,bag,tick,sitAt,seats,ui,ctx,calls,sales}=fled;
    sitAt(seats()[0]);openTableService(ctx);const ticket=bag.order;tick(90,()=>ui.open);
    ui.pick('I am ready');ui.pick(r=>r.item);if(ui.open)ui.pick('Nothing');
    assert.ok(tick(300,()=>ticket.stage==='dining'));
    bag.leave(view);sim.room=null;
    assert.deepEqual(bag.regulars,[]);
    assert.equal(bag.order,null);assert.equal(calls.length,1);assert.equal(calls[0][0],'theft');assert.ok(calls[0][1].witnessReport);
    assert.equal(sim.cash,500);assert.deepEqual(sales,[]);
  }finally{fled.view.group.userData.dispose();}
  const early=store('american');
  try{
    const {view,sim,bag,tick,sitAt,seats,ui,ctx,calls}=early;
    sitAt(seats()[0]);openTableService(ctx);tick(90,()=>ui.open);
    ui.pick('I am ready');ui.pick(r=>r.item);if(ui.open)ui.pick('Nothing');tick(2);
    sim.seat=null;tick(30,()=>!bag.order);
    assert.equal(bag.order,null);assert.equal(calls.length,0);assert.equal(sim.cash,500);
    tick(60);assert.equal(view.claims.size,0);assert.ok(view.actors.every(a=>!a.serviceOwner));
  }finally{early.view.group.userData.dispose();}
});

test('a cook with no ticket keeps the kitchen going and drops it when an order comes in',()=>{
  const {view,sim,bag,tick,sitAt,seats,ui,ctx}=store('american',9,12);
  try{
    const cook=view.actors.find(a=>a.spot.role==='cook');
    let chore=null;
    assert.ok(tick(60,()=>{chore=cook.chore||chore;return Boolean(chore && !chore.trip);}),'the cook finds something to do');
    assert.ok(chore.phase.length>5);
    sitAt(seats()[0]);openTableService(ctx);const ticket=bag.order;tick(90,()=>ui.open);
    ui.pick('I am ready');ui.pick(r=>r.item?.effect==='meal');if(ui.open)ui.pick('Nothing');
    assert.ok(tick(300,()=>ticket.stage==='dining'),ticket.phase);
    assert.equal(sim.cash,500);
  }finally{view.group.userData.dispose();}
});

test('each bar stool has its own tab, reachable from the staff side of the counter',()=>{
  for(const args of [['bar',7,12],['bar',4.8,6],['club',9,14],['pub',5,6],['pub',7,11]]){
    const {room,view,sitAt,sim,tick,bag,ui,ctx}=store(...args);
    try{
      const stools=room.seats.filter(s=>s.seatKind==='stool');
      const desk=room.things.find(t=>t.shape==='serviceDesk');
      assert.ok(stools.length>1);
      const places=new Set();
      for(const s of stools){
        const table=sitAt(s);
        assert.ok(table?.bar);
        assert.equal(diningTable(sim,view),table);
        assert.ok(!places.has(table));
        places.add(table);
        assert.ok(openTableService(ctx));
        const ticket=bag.order;
        assert.ok(tick(40,()=>ui.open),ticket.phase);
        const at=floorAt(view,ticket.server);
        assert.ok(at.a<desk.a-desk.w/2 && Math.abs(at.b-s.b)<.5);
        ui.pick('I am ready');
        ui.pick(r=>/Just something|See the drinks/.test(r.name));
        ui.pick(r=>Boolean(r.item));
        let placing=false;
        assert.ok(tick(130,()=>{
          if(placing && !ticket.task?.glass)assert.equal(ticket.server.carry,null,'drink snapped back into the hand');
          placing=!!ticket.task?.glass;
          return ticket.items[0]?.state==='table';
        }),ticket.phase);
        const {spot}=ticket.items[0];
        assert.equal(spot.y,desk.h);
        assert.ok(Math.abs(spot.a-desk.a)<desk.w/2-.058);
        const tap=room.things.find(t=>t.shape==='draftTaps');
        assert.ok(Math.abs(spot.b-tap.b)>.36 || spot.a>tap.a+tap.w/2+.066);
        assert.ok(Math.abs(spot.b-desk.b)<desk.d/2-.058);
        assert.ok(Math.abs(spot.b-s.b)<.76);
        assert.ok(floorAt(view,ticket.server).a<desk.a-desk.w/2);
        bag.cancelOrder();
        tick(10,()=>!view.cleanups.length);
      }
    }finally{view.group.userData.dispose();}
  }
});

test('a server finishes the previous ticket before welcoming a new guest, with one request per sitting',()=>{
  for(const kind of ['bar','american','italian']){
    const {room,view,sim,bag,tick,sitAt,seats,ui,ctx,sales}=store(kind,7,12);
    try{
      const employee=view.actors.find(a=>room.staff.includes(a.spot)&&a.spot.role==='server')||view.clerk;
      const previous=employee.serviceOwner={};
      ctx.hours=13;
      const spot=seats()[0];
      sitAt(spot);
      sim.seat.progress=.81;
      tick(4);
      assert.equal(bag.order,null);
      sim.seat.progress=1;
      tick(3);
      const order=bag.order;
      assert.ok(order?.dineIn);
      assert.equal(employee.serviceOwner,previous);
      assert.equal(order.request,employee);
      assert.match(order.phase,/will be with you/);
      assert.ok(!ui.open);
      openTableService(ctx);
      assert.ok(!ui.open,'a second key press does not trap the guest in a wait menu');
      tick(1);
      assert.deepEqual(employee.requests,[order]);
      employee.serviceOwner=null;
      assert.ok(tick(50,()=>ui.open));
      assert.equal(order.talk.server,employee);
      assert.ok(!order.items.length && !order.due());
      assert.deepEqual(sales,[]);
      if(kind==='bar')assert.match(ui.last.title,/bartender/);
      if(room.style==='fine')assert.match(ui.last.opts.message,/Good afternoon/);
      assert.match(order.hint,/G · Order with/);
      ui.pick('I need a few minutes');
      tick(4);
      assert.ok(!ui.open);
      assert.equal(order.stage,'seated');
      assert.match(order.hint,/G · Call/);
      openTableService(ctx);
      ui.pick('Never mind');
      tick(10);
      assert.ok(!ui.open && !bag.order);
      assert.equal(sim.cash,500);
      sitAt(spot);
      assert.ok(tick(40,()=>ui.open),'a fresh sitting gets a new greeting');
    }finally{view.group.userData.dispose();}
  }
});

test('leaving during the wait or the approach frees both staff and counter immediately',()=>{
  for(const busy of [true,false]){
    const {view,sim,bag,tick,sitAt,seats,ui,ctx,sales}=store('pub',7,12);
    try{
      const employee=view.clerk,previous=busy?{}:null;
      employee.serviceOwner=previous;
      sitAt(seats()[0]);
      assert.ok(tick(6,()=>bag.order?.request || bag.order?.employee));
      const order=bag.order;
      assert.ok(view.claims.has(order.table));
      sim.seat.leaving=true;
      tick(.1);
      assert.ok(!bag.order && !ui.open);
      assert.ok(!view.claims.has(order.table));
      assert.ok(!employee.requests.length);
      assert.equal(employee.serviceOwner,previous);
      assert.deepEqual(sales,[]);
      assert.equal(sim.cash,500);
    }finally{view.group.userData.dispose();}
  }
});

function requestWine(store,bar=false){
  const {tick,sitAt,seats,bag,ui}=store;
  const spot=seats().find(s=>!!s.counterPlace===bar);
  const table=sitAt(spot);
  assert.ok(tick(90,()=>ui.open));
  ui.pick('I am ready');
  ui.pick(r=>/Just something|See the drinks/.test(r.name));
  ui.pick(r=>/wine/.test(r.name));
  const o=bag.order;
  assert.ok(tick(100,()=>o.task?.wine?.phase==='pour' && o.task.time<2.15));
  return {order:o,drink:o.items[0],table};
}

test('wine is poured at the correct setting, billed only after delivery and put back after a sip',()=>{
  for(const kind of ['seafood','french','steakhouse','italian','bar']){
    const shop=store(kind,7,13,kind==='bar'?'French Wine Bar':'North');
    const {view,sim,tick,bag,ctx}=shop;
    const contents=()=>view.group.getObjectByName('Wine in glass');
    try{
      const {order,drink,table}=requestWine(shop,kind==='bar');
      assert.equal(Boolean(drink.spot.stem),kind!=='bar');
      assert.equal(drink.spot.wine,kind==='seafood'?'white-wine':'red-wine');
      assert.equal(order.due(),0);
      const server=floorAt(view,order.server),spot=drink.spot;
      assert.ok(Math.hypot(spot.a-server.a,spot.b-server.b)<.797);
      const node=contents();
      assert.ok(node);
      assert.ok(tick(90,()=>order.stage==='dining'));
      assert.equal(contents(),node);
      assert.equal(order.due(),drink.price);
      assert.equal(sim.cash,500);
      assert.ok(order.consume(drink,false));
      assert.equal(contents(),undefined);
      assert.equal(bag.eating.drinkSpot,spot);
      assert.ok(tick(6,()=>!bag.eating));
      assert.ok(contents());
      assert.equal(drink.remaining,3);
      order.consume(drink);
      assert.ok(tick(10,()=>!bag.eating));
      assert.equal(contents(),undefined);
      assert.ok(view.cleanups.some(job=>job.table===table && job.mug===spot));
      assert.equal(order.due(),drink.price);
      assert.ok(openTableService(ctx));
    }finally{view.group.userData.dispose();}
  }
});

test('leaving halfway through a pour releases the server, glass and claim without a charge',()=>{
  for(const kind of ['bar','italian']){
    const shop=store(kind,7,13,kind==='bar'?'Wine Bar':'North');
    const {view,sim,tick,bag,sales}=shop;
    try{
      const {order,table}=requestWine(shop,kind==='bar');
      assert.ok(view.group.getObjectByName('Wine in glass'));
      sim.seat.leaving=true;
      tick(.1);
      assert.equal(view.group.getObjectByName('Wine in glass'),undefined);
      assert.equal(order.pouring,null);
      assert.ok(!bag.order && !order.server.serviceOwner && !order.server.carry);
      assert.ok(!view.claims.has(table));
      assert.deepEqual(sales,[]);
      assert.equal(sim.cash,500);
      assert.equal(bag.charges(view.plan.place),0);
    }finally{view.group.userData.dispose();}
  }
});

test('a second round uses a free place without replacing a half-finished serving',()=>{
  const {view,ui,ctx,bag,sitAt,seats,tick,sim}=store('italian');
  try{
    sitAt(seats()[0]);
    assert.ok(tick(35,()=>ui.open));
    const order=bag.order;
    ui.pick('I am ready');ui.pick('Just something');ui.pick('Glass of red');
    assert.ok(tick(130,()=>order.stage==='dining'),order.phase);
    const [glass]=order.items;
    assert.match(order.hint,/G · .*check/);
    openTableService(ctx);ui.pick('Take a sip');
    assert.match(order.hint,/G · Stop drinking/);
    assert.ok(tick(6,()=>!bag.eating));
    const left=glass.remaining;
    openTableService(ctx);ui.pick('Order something else');
    assert.ok(tick(60,()=>ui.open));
    ui.pick('I am ready');
    assert.ok(ui.last.rows.every(r=>r.item),'no second glass while the first is in use');
    ui.pick('Spaghetti pomodoro');
    assert.equal(ui.open,false);
    assert.ok(tick(180,()=>order.stage==='dining'),order.phase);
    const [,plate]=order.items;
    assert.equal(glass.state,'table');
    assert.equal(glass.remaining,left);
    assert.equal(order.due(),glass.price+plate.price);
    openTableService(ctx);
    assert.ok(!ui.last.rows.some(r=>r.name.startsWith('Order something')));
    ui.pick('Drink the ');
    assert.ok(tick(9,()=>!bag.eating));
    const cleanup=view.cleanups.find(job=>job.mug===glass.spot);
    assert.ok(cleanup && !cleanup.cleared);
    openTableService(ctx);ui.pick('Order something else');
    let lifted=false;
    assert.ok(tick(80,()=>{
      assert.equal(view.claims.get(order.table),order);
      if(cleanup.task?.glass?.collect){
        assert.equal(cleanup.server.carry,cleanup.emptyCarry);
        assert.ok(cleanup.mug.lifted);
        lifted=true;
      }
      return ui.open;
    }),order.phase);
    assert.ok(lifted && cleanup.cleared && !cleanup.mug.lifted);
    ui.pick('I am ready');
    assert.ok(!ui.last.rows.some(r=>r.item?.name===plate.item.name));
    ui.pick('Glass of red');
    assert.ok(tick(120,()=>order.stage==='dining'),order.phase);
    const refill=order.items[2];
    assert.equal(refill.spot.stem,glass.spot.stem);
    assert.equal(plate.state,'table');
    assert.equal(glass.state,'eaten');
    assert.equal(refill.state,'table');
    assert.equal(order.due(),2*glass.price+plate.price);
    assert.equal(sim.cash,500);
  }finally{view.group.userData.dispose();}
});

test('one bartender clears the empty before taking another round on the same tab',()=>{
  const {view,room,ui,ctx,bag,sitAt,tick}=store('bar',7,13);
  try{
    sitAt(room.seats.find(s=>s.counterPlace));
    assert.ok(tick(45,()=>ui.open));
    const order=bag.order;
    for(const a of view.actors)if(a!==order.server)a.gone=true;
    ui.pick('I am ready');ui.pick('Just something');ui.pick('Beer');
    assert.ok(tick(120,()=>order.stage==='dining'),order.phase);
    openTableService(ctx);ui.pick('Drink the ');
    assert.ok(tick(12,()=>!bag.eating));
    assert.ok(view.cleanups.length);
    openTableService(ctx);ui.pick('Order something else');
    assert.ok(tick(90,()=>ui.open),order.phase);
    assert.ok(!view.cleanups.some(j=>!j.cleared));
    ui.pick('Another beer');
    assert.ok(tick(90,()=>order.stage==='dining'),order.phase);
    assert.deepEqual(order.items.map(d=>d.item.name),['Beer','Beer']);
    assert.deepEqual(order.items.map(d=>d.state),['eaten','table']);
    assert.equal(order.due(),2*order.items[0].price);
    openTableService(ctx);ui.pick('Ask for the check');
    assert.ok(tick(90,()=>ui.open));
    ui.pick('Pay, no tip');
    assert.deepEqual(bag.regulars[0].items,[order.items[0].food.id]);
  }finally{view.group.userData.dispose();}
});

test('a bartender takes a debit card with the tab and brings it back before clearing the folio',()=>{
  const {view,room,sim,ui,ctx,bag,sales,sitAt,tick}=store('bar',7,13);
  const entries=[];
  sim.bank={checking:50000,preferredPayment:'card',sync(){},addEntry:(label,amount)=>entries.push({label,amount})};
  try{
    sitAt(room.seats.find(s=>s.counterPlace));
    assert.ok(tick(60,()=>ui.open));
    ui.pick('I am ready');ui.pick(r=>/Just something|See the drinks/.test(r.name));
    ui.pick(r=>Boolean(r.item));
    const o=bag.order;
    assert.ok(tick(140,()=>o.stage==='dining'));
    openTableService(ctx);ui.pick('Ask for the check');
    assert.ok(tick(90,()=>ui.open));
    assert.match(ui.last.rows[0].note,/^Card · /);
    ui.pick('Pay with a 20% tip');
    const due=o.due(),total=Math.round(due*120);
    assert.equal(sim.bank.checking,50000-total);
    assert.equal(sim.cash,500);
    const {mesh}=o.book;
    const card=mesh.getObjectByName('Debit card');
    assert.ok(card && !card.visible);
    const payment=bag.payment;
    payment.follow(payment,sim.elapsed+.35);
    assert.ok(card.visible);
    assert.ok(tick(90,()=>o.task?.receipt?.phase==='collect'));
    assert.ok(card.visible && !bag.payment);
    assert.ok(tick(90,()=>bag.payment?.tender==='card'));
    assert.ok(card.visible && payment!==bag.payment);
    assert.ok(tick(30,()=>!card.visible));
    assert.ok(tick(60,()=>!bag.order));
    assert.equal(mesh.parent,null);
    assert.deepEqual(entries,[{label:room.place.name,amount:-total}]);
    assert.deepEqual(sales,[due]);
  }finally{view.group.userData.dispose();}
});

test('window ledges in a café, juice shop and narrow pub serve each stool separately',()=>{
  for(const kind of ['coffee','juice','pub']){
    const {view,room,bag,ui,sitAt,tick,ctx}=store(kind,4,7);
    try{
      const seats=room.seats.filter(s=>s.seatKind==='stool' && s.da===1);
      assert.ok(seats.length>=(kind==='pub'?1:2));
      const places=new Set();
      for(const seat of seats){
        const table=sitAt(seat);
        assert.ok(table?.shelf && !table.bar);
        assert.ok(!places.has(table));
        places.add(table);
        const ledge=room.things.find(t=>t.shape==='barShelf'||t.ledge);
        assert.equal(table.b,seat.b);assert.equal(table.a,ledge.a);
        assert.equal(table.h,ledge.y+ledge.h);
        assert.ok(Math.abs(table.b-ledge.b)+table.d/2<=ledge.d/2+.0001);
        assert.ok(tick(45,()=>ui.open),kind);
        ui.pick('I am ready');ui.pick(r=>/Just something|See the drinks/.test(r.name));
        ui.pick(r=>!!r.item);
        const order=bag.order;
        assert.ok(tick(130,()=>order.stage==='dining'),order.phase);
        const {spot}=order.items[0];
        assert.ok(Math.abs(spot.a-table.a)<table.w/2-.055);
        assert.ok(Math.abs(spot.b-table.b)<table.d/2-.055);
        assert.equal(spot.y,table.h);
        openTableService(ctx);ui.pick('Ask for the check');
        assert.ok(tick(90,()=>ui.open),order.phase);
        assert.equal(order.check.seat,'Counter '+String(places.size).padStart(2,'0'));
        const {a,b}=order.book.spot;
        assert.ok(Math.hypot(a-spot.a,b-spot.b)>.152);
        assert.ok(Math.abs(a-table.a)+order.book.spot.d/2<table.w/2);
        assert.ok(Math.abs(b-table.b)+order.book.spot.w/2<table.d/2);
        ui.pick('Pay, no tip');
        assert.ok(tick(90,()=>!bag.order));
        tick(35,()=>!view.cleanups.length);
      }
    }finally{view.group.userData.dispose();}
  }
});

test('the last dish frees a table and a server returning to the pass cannot clear the next party',()=>{
  const {room,view}=store('italian');
  try{
    const table=room.things.find(t=>t.shape==='table');
    const server=view.actors.find(a=>a.spot.role==='server');
    const party={};
    const job={table,server,left:0,returnTo:server.spot};
    server.serviceOwner=job;
    const helper=view.actors.find(a=>a!==server && room.staff.includes(a.spot));
    const mug={table,server:helper,left:.08,mug:{...table,y:table.h},returnTo:helper.spot};
    helper.serviceOwner=mug;
    view.claims.set(table,party);
    view.cleanups.push(job,mug);
    view.lastServiceTime=0;
    stepServiceJobs(view,.05);
    assert.ok(job.cleared && !mug.cleared);
    assert.equal(view.claims.get(table),party);
    // Finish the second pickup before the first worker arrives at the pass.
    job.trip={actor:server,phase:'returning dishes',point:{a:0,b:.5},at:0};
    stepServiceJobs(view,.1);
    assert.ok(mug.cleared && !view.claims.has(table));
    const next={};
    view.claims.set(table,next);
    view.closed=true;
    stepServiceJobs(view,.15);
    assert.equal(view.claims.get(table),next);
    assert.equal(view.cleanups.length,0);
  }finally{view.group.userData.dispose();}
});

test('seated greetings, replies and the drink offer use the assigned voice and cancel stale lines',()=>{
  for(const automatic of [false,true]){
    const {sim,view,bag,ctx,ui,seats,sitAt,tick}=store('italian');
    try{
      const spoken=[];
      ctx.work={speak:(actor,text,phones,signal)=>spoken.push({actor,text,signal})};
      sitAt(seats()[0]);
      if(!automatic)assert.ok(openTableService(ctx));
      assert.ok(tick(90,()=>ui.open));
      const ticket=bag.order,server=ticket.talk.server;
      const newest=()=>{
        const current=spoken.at(-1);
        assert.equal(current.actor,server);
        assert.equal(current.signal.aborted,false);
        assert.ok(spoken.slice(0,-1).every(line=>line.signal.aborted));
        if(ui.open)assert.equal(current.text,ui.last.opts.message);
      };
      newest();
      assert.equal(spoken.length,1);
      tick(1);
      assert.equal(spoken.length,1);
      ui.pick('What do you recommend');
      newest();
      ui.pick('I will have the');
      newest();
      assert.equal(spoken.length,3);
      ui.pick('Nothing to drink');
      assert.ok(spoken.at(-1).signal.aborted);
      assert.ok(tick(2,()=>spoken.length===4));
      newest();
      sim.seat=null;
      tick(.25);
      assert.ok(spoken.at(-1).signal.aborted);
      assert.equal(bag.order,null);
    }finally{view.group.userData.dispose();}
  }
});

test('returning guests can repeat a paid first round after a reload, or just look at the menu',()=>{
  for(const kind of ['bar','coffee','italian']){
    let saved,ids,price;
    for(let visit=0;visit<3;visit++){
      const {view,room,ui,ctx,bag,sitAt,seats,tick,sim,sales}=store(kind);
      try{
        if(saved)bag.restore(saved);
        const spoken=[];
        ctx.work={speak:(actor,text)=>spoken.push(text)};
        const place=kind==='bar'?room.seats.find(s=>s.counterPlace?.bar):seats()[0];
        sitAt(place);
        if(visit===1)assert.ok(openTableService(ctx));
        assert.ok(tick(75,()=>ui.open));
        const ticket=bag.order;
        assert.equal(spoken[0],ui.last.opts.message);
        if(!visit){
          assert.ok(!ui.last.rows.some(r=>r.name.includes('last time')));
          ui.pick('I am ready');
          if(kind==='italian'){
            ui.pick('Spaghetti pomodoro');ui.pick('Glass of red wine');
          }else{
            ui.pick(r=>/Just something|See the drinks/.test(r.name));ui.pick(r=>!!r.item);
          }
        }else{
          assert.match(spoken[0],visit===1?/again|you’re back/i:/usual/i);
          assert.equal(ticket.items.length,0);
          assert.equal(sim.cash,500);
          assert.equal(ui.last.rows[0].name,'I am ready to order');
          const option=ui.last.rows.find(r=>r.name.startsWith(visit===1?'Same as last time':'My usual'));
          assert.equal(option.note,'$'+price.toFixed(2));
          if(visit===2){
            ui.pick('I am ready');
            assert.ok(ui.last.rows.length);
            assert.equal(ticket.items.length,0);
            break;
          }
          ui.pick(option.name);
        }
        assert.ok(tick(180,()=>ticket.stage==='dining'),ticket.phase);
        if(!visit){
          ids=ticket.items.map(d=>d.food.id);
          price=ticket.due();
          assert.equal(ids.length,kind==='italian'?2:1);
          assert.deepEqual(bag.record().regulars,[]);
        }else{
          assert.deepEqual(ticket.items.map(d=>d.food.id),ids);
          assert.equal(ticket.due(),price);
        }
        openTableService(ctx);ui.pick('Ask for the check');
        assert.ok(tick(90,()=>ui.open));
        sim.cash=0;
        assert.equal(ticket.pay(0),false);
        assert.equal(bag.regulars.length,visit);
        sim.cash=500;
        ui.pick('Pay, no tip');
        assert.equal(ticket.pay(0),false);
        assert.equal(sim.cash,500-price);
        assert.deepEqual(sales,[price]);
        saved=JSON.parse(JSON.stringify(bag.record()));
        assert.deepEqual(saved.regulars[0].items,ids);
        assert.equal(saved.regulars[0].repeats,visit+1);
      }finally{view.group.userData.dispose();}
    }
  }
});

test('opposite guests can keep separate orders and plate meshes on one diner table',()=>{
  const {view,room,seats,sitAt}=store('american',9);
  try{
    const spots=seats();
    const other=spots.find(s=>serviceTable(room,s).sharedTop);
    assert.ok(other);
    const second=serviceTable(room,other);
    const first=spots.find(s=>serviceTable(room,s)===tabletop(second));
    const one=sitAt(first);
    view.claims.set(one,{});
    assert.equal(sitAt(other),second);
    assert.ok(!view.claims.has(second));
    for(const [seat,name] of [[first,'Burger'],[other,'Pancakes']]){
      const table=serviceTable(room,seat),place=plateSeat(room,table,seat);
      view.group.userData.mealAt(table,true,{name},2,place);
    }
    const visible=()=>view.group.children.filter(c=>c.name==='Served plate' && c.visible);
    assert.equal(visible().length,2);
    view.group.userData.mealAt(one,false);
    assert.deepEqual(visible().map(c=>c.userData.order),['Pancakes']);
  }finally{view.group.userData.dispose();}
});

test('a server clears two guests, two glasses and stacked china without a trip between settings',()=>{
  const {view,seats,room}=store('american',9);
  try{
    const spots=seats(),far=spots.find(s=>serviceTable(room,s).sharedTop);
    const near=spots.find(s=>serviceTable(room,s)===tabletop(serviceTable(room,far)));
    const leave=(seat,key,drink=false)=>{
      const table=serviceTable(room,seat),setting=plateSeat(room,table,seat);
      const mug=drink?{...setting,b:setting.b+.12,y:table.h,temporary:true}:null;
      const j={setting,seat,table,mug,emptyCarry:key+'@0',left:1.4};
      view.cleanups.push(j);
      view.claims.set(table,{});
      return j;
    };
    const cup=leave(far,'mug',true),bowl=leave(far,'plate-ramen');
    const plate=leave(near,'plate-pancakes'),wine=leave(near,'drink-red-wine',true);
    const occupied={};view.claims.set(occupied,{});
    const picked=[],waiters=new Set(),returning=new Set(),keys=new Set();
    for(let i=0;i<1200 && view.cleanups.length;i++){
      stepServiceJobs(view,i/20);
      for(const j of view.cleanups){
        if(!j.server)continue;
        waiters.add(j.server);
        if(j.trip)returning.add(j);
        if(j.task && !keys.has(j)){
          assert.ok(j.task.delivery?.collect || j.task.glass?.collect);
          assert.equal(j.server.serviceOwner,j);
          keys.add(j);picked.push(j.emptyCarry);
        }
      }
    }
    assert.deepEqual(picked,[plate,bowl,cup,wine].map(j=>j.emptyCarry));
    assert.equal(waiters.size,1);assert.equal(returning.size,1);
    assert.deepEqual([...view.claims.keys()],[occupied]);
    assert.equal(view.cleanups.length,0);
    assert.ok(view.actors.every(a=>!a.serviceOwner && !a.carry));
  }finally{view.group.userData.dispose();}
});

test('only like tapered cups nest and excess settings wait for another trip',()=>{
  const table={},empty=(key,drink=false)=>({table,emptyCarry:key+'@0',mug:drink?{}:null});
  const cups=[empty('drink-beer',true),empty('drink-beer',true),empty('drink-red-wine',true)];
  const crowded=[empty('plate-miso'),...Array.from({length:7},()=>empty('plate-steak')),...cups];
  const first=clearingLoad(crowded,crowded[0],0);
  assert.equal(first.entries.length,9);
  assert.ok(first.entries[7].nested && first.entries[8].right);
  assert.ok(!first.entries.some(p=>p.bowl));
  for(const e of first.entries)e.job.cleared=true;
  const second=clearingLoad(crowded,crowded[0],5);
  assert.deepEqual(second.entries.map(e=>e.base),['plate-steak','plate-miso']);
  for(const key of ['mug','drink-red-wine','drink-water','drink-soda']){
    const drinks=Array.from({length:3},()=>empty(key,true));
    assert.equal(clearingLoad(drinks,drinks[0],0).entries[1].nested,false);
  }
});

test('an interrupted stack leaves dishes that are still on the table for another server',()=>{
  const {view,seats,sitAt}=store('american',9);
  try{
    const seat=seats()[0],table=sitAt(seat),setting=plateSeat(view.plan,table,seat);
    const first={seat,table,setting,emptyCarry:'plate-miso@0',left:1},
      next={seat,table,mug:{...setting,y:table.h},emptyCarry:'mug@0',left:1};
    view.cleanups.push(first,next);
    let i=0;
    while(!first.lifted && i<350)stepServiceJobs(view,++i/20);
    assert.ok(first.lifted && first.batch);
    const a=first.server;
    a.reaction={fall:true};
    stepServiceJobs(view,++i/20);
    assert.ok(!a.serviceOwner && !a.carry);
    assert.deepEqual(view.spills[0].items.map(i=>i.key),['plate-miso@0']);
    assert.ok(!next.lifted && !next.cleared && next.server!==a);
    assert.ok(!next.batch);
    a.reaction=null;
    while(view.cleanups.length && i<1000)stepServiceJobs(view,++i/20);
    assert.ok(first.cleared && next.cleared && !view.cleanups.length);
  }finally{view.group.userData.dispose();}
});

test('a determined server can collect on the sidewalk, turn back or call after losing the customer',()=>{
  for(const outcome of ['pay','return','unpaid','no witness']){
    const {sim,view,bag,room,tick,calls,sales}=store('american');
    try{
      const server=view.clerk;
      server.bold=true;view.player=sim.player;
      assert.ok(bag.charge(room.place,17.25,(_place,amount)=>sales.push(amount)));
      if(outcome==='no witness')server.dead=true;
      bag.leave(view);sim.room=null;
      Object.assign(sim.player,{x:4.4,z:1.6});
      if(outcome==='no witness'){
        tick(20);assert.equal(calls.length,0);assert.ok(!bag.collection);
        continue;
      }
      assert.equal(bag.collection.actor,server);
      assert.equal(bag.payOutside(),false,'out of reach');
      assert.ok(tick(12,()=>bag.outsideCheck()>0));
      assert.ok(server.z>0 && server.x>1);
      assert.equal(calls.length,0);
      if(outcome==='pay'){
        assert.equal(bag.payOutside(),true);
        assert.equal(bag.payOutside(),false);
        assert.equal(sim.cash,482.75);assert.deepEqual(sales,[17.25]);
      }else if(outcome==='return'){
        sim.room={...room};sim.player.z=-1;
        tick(.1);
        assert.equal(bag.charges(room.place),17.25);
        assert.ok(bag.payCharges(room.place));
      }else{
        sim.player.z=30;
        tick(1);
        assert.equal(calls[0][1].reporter,server);
        assert.equal(sim.cash,500);
      }
      tick(32);
      assert.equal(calls.length,Number(outcome==='unpaid'));
      assert.equal(view.collection,null);
      assert.ok(server.z<0 && !server.serviceOwner);
    }finally{view.group.userData.dispose();}
  }
});

function knockOver(shop,server){
  const {tick,view}=shop;
  receiveImpulse(server,1.84,1.6,{fall:true,lift:.55,rest:.5});
  tick(.6);
  assert.equal(view.spills.length,1);
  assert.equal(server.carry,null);
  const spill=view.spills[0],stages=new Set();
  server.reaction=null;
  assert.ok(tick(16,()=>{
    stages.add(spill.stage);
    return spill.complete;
  }),'cleanup completed from '+spill.stage);
  assert.ok(stages.has('kneel') && stages.has('sweep') && stages.has('rise'));
  assert.equal(stages.has('wipe'),spill.wet);
  assert.equal(spill.worker,null);
  assert.ok(!server.cleaning);
  assert.equal(view.spills.length,0);
  return spill;
}

test('the kitchen remakes only the lost course and charges the original ticket once',()=>{
  const shop=store('american',9);
  const {view,tick,sitAt,seats,ui,room,bag,sim}=shop;
  try{
    sitAt(seats()[0]);assert.ok(tick(90,()=>ui.open));
    ui.pick('I am ready');
    const menu=tableMenu(room.place),dish=menu.find(d=>!d.drink && d.item.effect==='meal'),drink=menu.find(d=>d.drink);
    ui.pick(dish.item.name);ui.pick(drink.item.name);
    const order=bag.order;
    const serving=()=>order.load?.key?.startsWith('plate-') && order.task?.point;
    assert.ok(tick(160,serving));
    const meal=order.items.find(d=>!d.drink),liquid=order.items.find(d=>d.drink);
    assert.equal(liquid.state,'table');
    const key=order.load.key,server=order.server;
    assert.equal(order.due(),liquid.price);
    const spill=knockOver(shop,server);
    assert.equal(spill.items[0].key,key);
    assert.equal(spill.items[0].material,'ceramic');
    assert.equal(order.due(),liquid.price);
    assert.equal(view.group.getObjectByName('Served plate')?.visible??false,false);
    assert.ok(tick(85,()=>meal.state==='cooking'));
    assert.ok(tick(160,serving));
    assert.equal(order.load.key,key);
    assert.ok(tick(80,()=>order.stage==='dining'));
    assert.equal(meal.state,'table');
    assert.equal(liquid.state,'table');
    assert.equal(order.items.length,2);
    assert.equal(order.due(),dish.price+drink.price);
    assert.equal(sim.cash,500);
  }finally{view.group.userData.dispose();}
});

test('spilling a bottle halfway through the pour does not serve the half glass or take a second order',()=>{
  const shop=store('italian',7,13,'North');
  const {view,tick}=shop;
  try{
    const {order,drink}=requestWine(shop);
    const spill=knockOver(shop,order.employee);
    assert.ok(spill.shards && spill.wet);
    assert.equal(spill.items[0].key,'prepClaret');
    assert.equal(order.due(),0);
    assert.ok(tick(90,()=>order.stage==='dining'),order.phase);
    assert.equal(drink.state,'table');
    assert.equal(order.due(),drink.price);
  }finally{view.group.userData.dispose();}
});

test('a dropped counter drink is made again before pickup can become available',()=>{
  const shop=store('coffee',7,11);
  const {view,tick,sim,bag,room}=shop;
  try{
    const item=menuFor(room.place).find(i=>i.name==='Coffee');
    assert.ok(startCounterOrder(sim,view,{item}));
    const order=bag.order;
    assert.ok(tick(110,()=>order.load?.key));
    const spill=knockOver(shop,order.employee);
    assert.ok(spill.wet);
    assert.equal(spill.items[0].key,'cup');
    assert.ok(!spill.shards && !order.ready);
    assert.ok(tick(110,()=>order.ready),order.phase);
    assert.equal(bag.order,order);
    assert.equal(sim.cash,500);
  }finally{view.group.userData.dispose();}
});

test('a café guest puts a partially eaten bagel back on its own plate without ordering or paying twice',()=>{
  const {view,sim,bag,tick,sitAt,seats,ui,ctx}=store('coffee',7,12,'Starborks');
  try{
    const spot=seats().find(z=>!z.counterPlace);
    const table=sitAt(spot);
    openTableService(ctx);
    const ticket=bag.order;
    assert.ok(tick(90,()=>ui.open));
    ui.pick('I am ready to order');
    ui.pick('Bagel with cream cheese');
    if(ui.open)ui.pick('Nothing');
    assert.ok(tick(120,()=>ticket.stage==='dining'),ticket.phase);
    const serving=ticket.items[0],due=ticket.due();
    const current=()=>view.group.children.find(p=>p.name==='Served plate' && p.visible);
    assert.equal(current().userData.level,2);
    assert.ok(!serving.setting.flatware && !serving.setting.utensil);
    assert.equal(serving.setting.style,'pastry');
    assert.ok(ticket.consume(serving,false));
    assert.equal(current().userData.level,0);
    assert.equal(sim.player.carry,'plate-hand-bagel');
    assert.ok(tick(5,()=>!bag.eating));
    assert.equal(sim.player.carry,null);
    assert.equal(ticket.due(),due);
    assert.equal(current().userData.level,4/3);
    assert.equal(view.claims.get(table),ticket);
    assert.ok(ticket.consume(serving,true));
    assert.ok(tick(6,()=>!bag.eating));
    assert.equal(ticket.due(),due);
    assert.equal(serving.state,'eaten');
    assert.equal(view.cleanups.find(j=>j.table===table)?.emptyCarry,'plate-bagel@0');
    assert.equal(current().userData.level,0);
  }finally{view.group.userData.dispose();}
});

test('staff refuse new orders after a fight and return to work without locking the door',()=>{
  const {view,sim,bag,sitAt,seats}=store('american');
  sitAt(seats()[0]);
  view.serviceSuspendedUntil=60;
  assert.equal(callServer(sim,view,{automatic:true}),false);
  assert.equal(sim.notice,undefined);
  assert.equal(callServer(sim,view),false);
  assert.match(sim.notice,/fight/);
  assert.ok(!view.closed && !bag.order);
  sim.elapsed=61;
  assert.equal(callServer(sim,view),true);
  const order=bag.order;
  view.serviceSuspendedUntil=95;
  assert.equal(callServer(sim,view),false);
  assert.equal(order,bag.order);
});
