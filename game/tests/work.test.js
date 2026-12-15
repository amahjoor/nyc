import { reactionKind } from '../dist/street-reactions.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { interactWithTrip,courierBag } from '../dist/driver-work.js';
import { hasKitchen,kitchenTicket } from '../dist/kitchen-shift.js';
import { deskTicket } from '../dist/service-desk.js';
import { Simulation } from '../dist/simulation.js';
import { createCafeQuestions } from '../dist/cafe-questions.js';
import { Work, EMPLOYERS } from '../dist/work.js';
import { archiveForMember, OFFICERS } from '../dist/human-cast.js';
import { UNIT } from '../dist/police-units.js';

function fixture() {
  const sim = new Simulation({
    bounds: { minX: -3000, minZ: -3000, maxX: 3000, maxZ: 3000 }, roads: [], buildings: [],
    spawn: { ...EMPLOYERS.kitchen, angle: 0 }, missionPoints: [{ name: 'Prince St', x: 170, z: 80 }],
  });
  const person = { state: 'walk' }, shop = { id: 'corner', name: 'Corner Deli', kind: 'bodega' };
  let screen, guided, now = 10000, atCounter = true;
  const called = [];
  const phone = { openList(title, rows, pick, { message }) { screen = { title, rows, pick, message }; }, setOpen() { screen = null; } };
  const work = new Work({ sim, phone: () => phone, meet: (title,message,rows,available,view) => { screen = {title,message,rows,available,view,pick: row => row.choose(), inPerson: true}; }, pedestrian: () => person, counter: () => atCounter ? shop : null,
    fronts: () => [{place:{id:'slice',name:'Corner Slice',group:'food',kind:'pizza'},x:136,z:-100,nx:1,nz:0}], hours: () => 13, save: () => called.push(structuredClone(work.record)), random: () => .75,
    now: () => now, guide: site => { guided = site; } });
  const choose = name => {
    const row = screen.rows.find(row => row.name === name);
    assert.ok(row, `Missing ${name} on ${screen.title}`);screen.pick(row);
  };
  return { work, sim, person, shop, choose, called, screen: () => screen, guided: () => guided,
    leaveCounter() { atCounter = false; }, restock() { now += 600001; } };
}

test('asking posted staff about their duty uses the assignment and rechecks availability',()=>{
  const f=fixture(), spoken=[];
  f.person.post={unit:UNIT.scene,caseId:'scene-4'};
  f.work.speak=(person,line)=>spoken.push(line);
  f.work.street();
  assert.equal(f.screen().title,'Crime Scene Unit');
  assert.deepEqual(f.screen().rows.map(r=>r.name),['Say hello','What are you working on?']);
  f.choose('What are you working on?');
  assert.match(f.screen().message,/evidence/);
  assert.equal(spoken[0],f.screen().message);
  f.work.canTalk=()=>false;
  f.choose('Say hello');
  assert.equal(spoken.length,1);
});

for(const job of ['kitchen','pizza','barista','bakery'])test(job+' cooks, portions and hands over four saved customer orders',()=>{
  const f=fixture(),site=EMPLOYERS[job];
  Object.assign(f.sim.player,{x:site.x,z:site.z});f.work.job(job,true);
  for(let i=0;i<4;i++){
    const t=kitchenTicket(f.work.record.shift),m=t.menu;
    assert.ok(!f.screen().rows.some(r=>r.name.startsWith('Hand tray')));
    if(t.wantsMain){
      f.choose(m.station);f.choose('Take '+m.mains[t.main]);f.choose(m.prep);
      f.choose(m.turn);assert.equal(f.work.record.shift.kitchen.main,2);
    }
    if(t.wantsSide){f.choose(m.sideStation);f.choose(m.lower+' '+t.sideName);}
    f.screen().view.advance(3.25);
    f.work.restore(structuredClone(f.work.record));f.work.job(job);
    if(t.wantsMain){f.choose(m.station);f.choose(m.turn);}
    f.screen().view.advance(1);
    if(t.wantsSide){f.choose(m.sideStation);f.choose(m.drain+' '+t.sideName);}
    f.screen().view.advance(2.3);
    if(t.wantsMain){
      if(t.wantsSide)f.choose(m.station);
      f.choose(m.lift);f.choose(m.dress+' '+t.garnish);
    }
    if(t.wantsDrink){
      f.choose('Drink fountain');f.choose('Fill cup with '+t.drinkName);
      f.screen().view.advance(2.1);f.choose('Release tap and lid cup');
    }
    const hand=f.screen().rows.find(r=>r.name==='Hand tray to '+t.customer);
    assert.ok(hand);assert.equal(f.sim.cash,0);hand.choose();hand.choose();
  }
  assert.equal(f.sim.cash,site.wage+site.bonus*4);assert.equal(f.work.record.shift,null);
});

test('finance associate posts the reconciled client balances',()=>{
  const f=fixture(),site=EMPLOYERS.finance;
  Object.assign(f.sim.player,{x:site.x,z:site.z});f.work.job('finance',true);
  for(let i=0;i<4;i++){
    f.choose('Open client ledger');
    const amounts=f.screen().message.match(/\$[\d,]+/g).map(s=>Number(s.slice(1).replaceAll(',','')));
    f.choose('$'+(amounts[0]+amounts[1]-amounts[2]).toLocaleString('en-US'));
  }
  assert.equal(f.sim.cash,site.wage+4*site.bonus);
});

test('declining changes the offer and entering either marker cannot complete a food handoff',()=>{
  const f=fixture();f.work.food();const old=f.screen().message;
  const stale=f.screen().rows[0];f.choose('Decline order');assert.notEqual(f.screen().message,old);
  stale.choose();assert.notEqual(f.sim.mission.phase,'active');f.choose('Accept order');
  const m=f.sim.mission;assert.equal(m.stage,'pickup');assert.equal(m.pickup.name,'Corner Slice');
  Object.assign(f.sim.player,m.dropoff);assert.equal(interactWithTrip(f.sim),false);
  Object.assign(f.sim.player,m.target);f.sim._updateMission(1);assert.equal(m.stage,'pickup');
  f.sim.player.mode='drive';assert.equal(interactWithTrip(f.sim),false);
  f.sim.player.mode='walk';assert.ok(interactWithTrip(f.sim));assert.equal(courierBag(m),'takeout');
  Object.assign(f.sim.player,m.target);f.sim._updateMission(1);assert.equal(f.sim.cash,0);
  assert.ok(interactWithTrip(f.sim));assert.equal(courierBag(m),null);
  assert.equal(interactWithTrip(f.sim),false);assert.equal(f.sim.cash,m.payout);
});

test('D Ride drivers stop for boarding and alighting in the accepted car and receive one fare',()=>{
  const f=fixture(),s=f.sim;
  s.city.missionPoints=[{name:'Prince',x:70,z:0},{name:'Spring',x:293,z:250}];
  f.work.driving('driver');f.choose('Accept ride');assert.equal(s.mission.phase,'idle');
  const car={id:'own',type:'sedan',speed:0};s.cars.push(car);
  Object.assign(s.player,{mode:'drive',vehicleId:car.id});f.choose('Accept ride');
  const m=s.mission;Object.assign(s.player,m.pickup);assert.ok(interactWithTrip(s));
  car.speed=2;s._updateMission(.1);assert.equal(m.stage,'pickup');assert.ok(interactWithTrip(s));assert.equal(m.stage,'pickup');
  car.speed=0;assert.ok(interactWithTrip(s));s._updateMission(2);assert.equal(m.stage,'dropoff');
  Object.assign(s.player,m.dropoff);assert.ok(interactWithTrip(s));assert.equal(s.cash,0);
  s._updateMission(2);s._updateMission(2);assert.equal(s.cash,m.reward);assert.equal(s.deliveries,0);
  f.work.driving('driver');f.choose('Accept ride');s.player.mode='walk';s._updateMission(.1);
  assert.equal(s.mission.phase,'failed');assert.equal(s.cash,m.reward);
});

test('sales calls preserve objections through reload and log a single commission or a lost lead',()=>{
  const f=fixture(),sales=()=>{f.work.board();f.choose('Business sales rep');};
  sales();f.choose('Dial Harbor Florals');f.choose('Introduce yourself and ask about their day');
  f.choose('Offer Online order form');f.work.restore(structuredClone(f.work.record));sales();
  f.choose('Offer to embed it on their site');const book=f.screen().rows[0];book.choose();book.choose();
  assert.equal(f.sim.cash,32);f.choose('Dial Mercer Coffee');f.choose('Introduce yourself and ask about their day');
  f.choose('Offer Online order form');f.choose('Log declined lead');assert.equal(f.sim.cash,32);
  assert.equal(f.work.record.calls,2);assert.equal(f.work.record.lastCall,'Mercer Coffee · Declined');
});

test('coffee uses working capital and inventory, with one sale per pedestrian', () => {
  const f = fixture();
  f.work.coffee();f.choose('Open a coffee cart');assert.equal(f.work.record.cart, false);
  f.sim.cash = 60;f.work.coffee();f.choose('Open a coffee cart');assert.equal(f.sim.cash, 0);
  f.work.restore(JSON.parse(JSON.stringify(f.work.record)));assert.equal(f.work.record.cups, 6);
  f.work.street();f.choose('Sell a coffee');f.choose('Pour hot coffee');f.choose('Add a splash of milk');
  const handOver = f.screen().rows[0].choose;
  assert.equal(f.sim.cash,0);f.choose('Lid and hand over coffee');assert.equal(f.sim.cash, 5);assert.equal(f.work.record.cups, 5);
  handOver();assert.equal(f.sim.cash,5);assert.equal(f.work.record.cups,5);
  f.work.street();
  assert.equal(f.screen().rows.find(row=>row.name==='Sell a coffee').disabled,true);
  assert.equal(f.screen().rows.find(row=>row.name==='Steal wallet').disabled,false);
  f.sim.cash = 12;f.work.coffee();f.choose('Buy six cups');assert.equal(f.work.record.cups, 11);assert.equal(f.sim.cash, 0);
});

test('asking for change leaves the other actions available with the same passerby', () => {
  const f = fixture();
  f.work.restore({cart:true,cups:6});
  f.work.street();f.choose('Ask for spare change');
  assert.equal(f.sim.cash,4);
  f.work.street();
  const row = name => f.screen().rows.find(option=>option.name===name);
  assert.equal(row('Ask for spare change').disabled,true);
  assert.equal(row('Sell a coffee').disabled,false);
  assert.equal(row('Steal wallet').disabled,false);
  row('Ask for spare change').choose();
  assert.equal(f.sim.cash,4);
  const steal = row('Steal wallet').choose;
  steal();
  assert.equal(f.person.state,'flee');
  assert.ok(f.sim.cash>4);
  const cash = f.sim.cash;
  steal();
  assert.equal(f.sim.cash,cash);
});

test('a seated pedestrian declines in their own words and stays in their seat',()=>{
  const f=fixture(),seat={x:3,z:4},spoken=[];
  Object.assign(f.person,{state:'rest',sitting:true,seat,x:3,z:4});
  f.work.random=()=>0;
  f.work.speak=(actor,line)=>{assert.equal(actor,f.person);spoken.push(line);};
  f.work.street();f.choose('Ask for spare change');
  assert.equal(spoken.length,1);
  assert.equal(reactionKind(spoken[0]),'decline');
  assert.equal(f.sim.notice,'“'+spoken[0]+'”');
  assert.deepEqual([f.person.state,f.person.sitting,f.person.seat,f.person.x,f.person.z],['rest',true,seat,3,4]);
  assert.equal(f.sim.cash,0);
});

test('street donations, wallet theft and till theft have different consequences', () => {
  const f = fixture();f.work.street();assert.equal(f.screen().inPerson, true);f.choose('Ask for spare change');assert.equal(f.sim.cash, 4);assert.equal(f.sim.heat, 0);
  const g=fixture();g.sim.police._random=()=>.9;
  g.work.street();g.choose('Steal wallet');assert.equal(g.sim.stars,0);assert.equal(g.sim.police.calls.length,0);assert.equal(g.person.state,'flee');
  const called=fixture();called.sim.police._random=()=>0;
  called.work.street();called.choose('Steal wallet');assert.equal(called.sim.stars,0);assert.equal(called.sim.police.calls.length,1);
  called.sim.elapsed+=5;called.sim.police.update(.1);assert.equal(called.sim.stars,1);
  g.work.rob(g.shop);assert.equal(g.sim.stars,1);assert.equal(g.sim.police.known,null);const balance=g.sim.cash;
  g.work.restore(JSON.parse(JSON.stringify(g.work.record)));g.work.rob(g.shop);assert.equal(g.sim.cash, balance);
  g.restock();g.work.rob(g.shop);assert.ok(g.sim.cash > balance);
  const h = fixture();h.work.street();h.leaveCounter();h.work.rob(h.shop);assert.equal(h.sim.cash, 0);
});

test('wallets vary within each look and the outfit being worn shifts the payout odds', () => {
  const member=Array.from({length:OFFICERS[0]},(_,id)=>id).find(id=>archiveForMember(id));
  assert.ok(Number.isInteger(member));
  const sample=look=>Array.from({length:48},(_,i)=>{
    const f=fixture(), rolls=[(i+.5)/48,((i*17)%48+.5)/48];
    f.person.look=look;f.work.random=()=>rolls.shift();
    f.work.street();f.choose('Steal wallet');
    if(!f.sim.cash)assert.match(f.sim.notice,/wallet had no cash/i);
    const cash=f.sim.cash;
    f.work.street();f.choose('Steal wallet');
    assert.equal(f.sim.cash,cash);
    return cash;
  });
  const casual=sample({outfit:'casual',member,variant:1});
  const archive=sample({outfit:'casual',member,variant:0});
  const suit=sample({outfit:'suit',member,variant:1});
  const total=values=>values.reduce((sum,cash)=>sum+cash,0);
  for(const payouts of [casual,archive,suit]){
    assert.ok(payouts.includes(0) && payouts.some(cash=>cash>0 && cash<6));
    assert.ok(payouts.some(cash=>cash>=65));
  }
  assert.ok(total(archive)>total(casual)*1.4);
  assert.ok(total(suit)>total(casual)*1.4);
});

test('a greeting opens an in-person reply and leaves the other conversation options available', () => {
  const f=fixture();
  f.work.street();f.choose('Say hello');
  assert.equal(reactionKind(f.screen().message),'greet');
  f.person.resident={id:0};
  f.person.state='rest';
  f.work.street();f.choose('Say hello');
  assert.equal(f.screen().inPerson,true);
  assert.equal(reactionKind(f.screen().message),'greet');
  assert.equal(f.sim.cash,0);
  f.choose('Ask for spare change');assert.equal(f.sim.cash,4);
});

test('tills use the shop category and its own completed sales, including after reload', () => {
  const payout=(kind,sales=[])=>{
    const f=fixture();f.shop.kind=kind;
    for(const price of sales)f.work.sale(f.shop,price);
    f.work.sale({id:'elsewhere'},500);
    f.work.restore(structuredClone(f.work.record));
    f.work.rob(f.shop);return f.sim.cash;
  };
  assert.ok(payout('jewelry')>payout('clothes'));assert.ok(payout('clothes')>payout('pizza'));
  assert.ok(payout('bank')>payout('bodega') && payout('bodega')>payout('pizza'));
  assert.equal(payout('pizza',[4,8]),payout('pizza')+12);
  const f=fixture();f.work.rob(f.shop);const before=f.sim.cash;
  assert.ok(f.work.isClosed(f.shop));assert.equal(f.work.isClosed({id:'elsewhere'}),false);
  f.work.sale(f.shop,3.5);f.work.rob(f.shop);assert.equal(f.sim.cash,before);
  const {closures,...olderSave}=f.work.record;f.work.restore(olderSave);assert.ok(f.work.isClosed(f.shop));
  f.restock();assert.equal(f.work.isClosed(f.shop),false);f.work.sale(f.shop,3.5);
  assert.equal(f.work.balance(f.shop),before+3.5);
});

test('taking a shift saves it to My work until released or completed',()=>{
  const f=fixture();
  f.work.board();f.choose('Finance associate');f.choose('Take shift');
  f.work.restore(JSON.parse(JSON.stringify(f.work.record)));
  f.work.board();assert.equal(f.screen().rows.find(row=>row.active).name,'Finance associate');
  f.choose('Fast-food crew');assert.ok(!f.screen().rows.some(row=>row.name==='Take shift'));
  f.work.board();f.choose('Finance associate');f.choose('Release shift');
  assert.ok(!f.screen().rows.some(row=>row.active));
});

test('every service desk issues four distinct work slips, requires the site and pays its advertised maximum',()=>{
  for(const [job,site] of Object.entries(EMPLOYERS).filter(([job])=>!hasKitchen(job)&&job!=='finance')){
    const f=fixture();f.work.board();f.choose(site.role);f.choose('Take shift');
    Object.assign(f.sim.player,{x:site.x+200,z:site.z});f.choose('Clock in');assert.equal(f.work.record.shift,null);
    Object.assign(f.sim.player,{x:site.x,z:site.z});f.work.job(job,true);
    const slips=new Set();
    for(let i=0;i<4;i++){
      const task=deskTicket(f.work.record.shift);slips.add(task.item);f.choose(task.open);
      f.work.restore(structuredClone(f.work.record));f.work.job(job);
      if(job==='cashier'){
        let due=Math.round(Number(task.result.slice(1))*100);
        for(const [cents,label] of [[1000,'$10'],[500,'$5'],[100,'$1'],[25,'$0.25']]){
          while(due>=cents){f.choose('Count out '+label);due-=cents;}
        }
        f.choose('Hand change to customer');
      }else f.choose(task.actions.find(a=>a.match).name);
      f.choose(task.complete);
    }
    assert.equal(slips.size,4);assert.equal(f.sim.cash,site.wage+4*site.bonus);
  }
});

test('a newspaper carrier makes distinct local drops and collects one paycheck on the last block',()=>{
  const f=fixture();
  f.sim.city.missionPoints=Array.from({length:5},(_,i)=>({name:'Stop '+i,x:f.sim.player.x+65*(i+1),z:f.sim.player.z}));
  f.work.board();f.choose('Newspaper carrier');f.choose('Start paper round');
  const mission=f.sim.mission;
  assert.equal(new Set(mission.stops).size,3);
  assert.equal(f.work.jobs().filter(row=>row.active).map(row=>row.name).join(),'Newspaper carrier');
  for(const stop of mission.stops){
    assert.equal(f.sim.cash,0);
    Object.assign(f.sim.player,stop);f.sim._updateMission(1);assert.equal(f.sim.cash,0);assert.ok(f.sim.dropPaper());
  }
  assert.equal(mission.phase,'complete');assert.ok(f.sim.cash>=54 && f.sim.cash<=66);
  const balance=f.sim.cash;f.sim._updateMission(1);assert.equal(f.sim.cash,balance);
});

test('daily cash uses local turnover, payment tender and the previous seven game days',()=>{
  const f=fixture(),w=f.work, bank={id:'counter',kind:'bank',name:'Neighborhood Bank'},
    bodega={...bank,kind:'bodega',name:'Neighborhood Deli'},
    clothing={...bank,kind:'clothes',name:'Neighborhood Clothing'},
    lunch={...bank,kind:'chinese',name:'Neighborhood Kitchen'};
  w.advanceShopClock(0,9);
  assert.ok(w.balance(bank)>w.balance(bodega) && w.balance(bodega)>w.balance(clothing) && w.balance(clothing)>w.balance(lunch));
  const open=w.balance(lunch);w.advanceShopClock(0,17);
  const current=w.balance(lunch);assert.ok(current>open);
  w.sale(lunch,1600,'card');assert.equal(w.balance(lunch),current);
  w.sale(lunch,4.53,'cash');assert.equal(w.balance(lunch),current+4.53);
  const saved=structuredClone(w.record);w.restore(saved);w.advanceShopClock(0,17);assert.equal(w.balance(lunch),current+4.53);
  const quiet=fixture().work;quiet.advanceShopClock(0,17);
  const other={...lunch,id:'other'},daily=new Set([current]);
  for(let d=1;d<=8;d++){
    w.advanceShopClock(d%7,17);quiet.advanceShopClock(d%7,17);
    assert.equal(w.record.sales[lunch.id],undefined);
    const baseline=quiet.balance(lunch);daily.add(baseline);
    if(d<=7)assert.ok(w.balance(lunch)>baseline);
    else assert.equal(w.balance(lunch),baseline);
    assert.equal(w.balance(other),quiet.balance(other));
  }
  assert.ok(daily.size>1,'unvisited branches have busier and quieter days');
  w.restore({sales:{counter:14.36}});w.advanceShopClock(0,17);assert.equal(w.balance(lunch),current+14.36);
});

test('register balances vary across similar branches and days while remaining stable across reloads',()=>{
  const w=fixture().work;
  w.advanceShopClock(0,19);
  const branches=Array.from({length:32},(_,i)=>({id:`deli-${i}`,kind:'bodega',name:'Corner Deli',area:900}));
  const balances=branches.map(shop=>w.balance(shop));
  assert.ok(Math.max(...balances)>2*Math.min(...balances));
  const branch=branches[0], daily=[balances[0]];
  for(let day=1;day<=7;day++){
    w.advanceShopClock(day%7,19);
    daily.push(w.balance(branch));
  }
  assert.ok(Math.max(...daily)>1.2*Math.min(...daily));
  const before=w.balance(branch);
  w.sale(branch,12.75,'cash');w.sale(branch,50,'card');
  w.restore(structuredClone(w.record));
  assert.equal(w.balance({...branch}),before+12.75);
});

test('a patio topic shares the street menu with greetings and stays with the chosen guest',()=>{
  const {work,person,screen,choose}=fixture(),spoken=[];
  work.tableTopic=createCafeQuestions().tableTopic;
  work.speak=(who,line)=>spoken.push([who,line]);
  Object.assign(person,{sitting:true,state:'rest',seat:{},tableGlass:{patio:true},
    carry:'drink-cappuccino',look:{height:1.76,member:20}});
  work.street();
  const first='How’s the cappuccino?',second='Do you come here often?';
  assert.equal(screen().rows[0].name,first);
  choose(first);
  assert.match(screen().message,/foam/);
  assert.deepEqual(spoken[0],[person,screen().message]);
  assert.equal(screen().rows[0].name,second);
  choose(second);
  assert.deepEqual(spoken[1],[person,screen().message]);
  assert.notEqual(spoken[0][1],spoken[1][1]);
  assert.equal(screen().rows[0].name,'Say hello');
  assert.equal(person.carry,'drink-cappuccino');
});

test('the street menu keeps a question in view until the seated speaker is ready',()=>{
  const {work,person,screen,choose}=fixture();
  let display;
  work.tableTopic=createCafeQuestions().tableTopic;
  work.speak=()=>({whenReady:show=>display=show});
  Object.assign(person,{sitting:true,state:'rest',seat:{},tableGlass:{patio:true},
    carry:'drink-lassi',look:{height:1.76,member:20}});
  work.street();
  const question='How’s the mango lassi?';
  choose(question);
  assert.equal(screen().rows.length,0);
  assert.equal(screen().message,question);
  display();
  assert.match(screen().message,/cardamom|curry/);
  assert.equal(screen().rows[0].name,'Do you come here often?');
});
