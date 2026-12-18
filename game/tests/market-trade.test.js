import test from 'node:test';
import assert from 'node:assert/strict';
import {Shopping} from '../dist/shopping.js';
import {Simulation} from '../dist/simulation.js';
import {marketTrade} from '../dist/market-trade.js';
import {mainCarts,canalMarket,pugBooth} from '../dist/street-market.js';
import {stepGroundStride,WALK_SPEED} from '../dist/character-physics.js';

function at(place){
  const stand={x:0,z:0,nx:0,nz:-1,tx:1,tz:0,place,kind:place.kind};
  const p={mode:'walk',x:-.8,z:1.71,angle:0,velocityX:0,velocityZ:0};
  const sim={cash:99,elapsed:0,player:p,buy:Simulation.prototype.buy,_say:Simulation.prototype._say};
  sim.shopping=new Shopping(sim);
  const events={cash:[],dressed:[],photos:[],near:true};
  let list;
  const trade=marketTrade({sim,interaction:{openList(title,rows,pick,options){list={title,rows,pick,options};}},
    standing:()=>events.near?stand:null,save:()=>events.cash.push(sim.cash),wear:item=>events.dressed.push(item.sku),
    photo:(s,n)=>events.failed?null:()=>events.photos.push(n)});
  function open(){list=null;trade.open(stand);return list;}
  function choose(name){
    const choice=list.rows.find(row=>row.name.includes(name));
    assert.ok(choice,list.rows.map(r=>r.name).join(', ')+' missing '+name);
    const prior=list;list=null;
    prior.pick(choice);return list;
  }
  function tick(n,input={}){
    for(let i=0;i<n;i++){
      const controls={...input};
      trade.guide(controls,.025,false);
      stepGroundStride(p,(controls.moveX||0)*WALK_SPEED,(controls.moveZ||0)*WALK_SPEED,.025,controls.aimYaw);
      p.x+=p.velocityX*.025;p.z+=p.velocityZ*.025;
      sim.elapsed+=.025;
      trade.shutter();
    }
  }
  return {open,choose,tick,events,trade,sim,p};
}
test('rice orders take time, charge once at collection, and preserve sauce in the held food',()=>{
  const {open,choose,tick,events,trade,sim}=at(mainCarts[0]);
  open();choose('combo');choose('Green');
  assert.ok(trade.cooking(mainCarts[0]));
  assert.match(trade.hint({place:mainCarts[0]}),/grill/);
  assert.equal(sim.cash,99);
  events.near=false;tick(229);
  assert.equal(sim.cash,99);
  events.near=true;tick(1);
  assert.match(sim.notice,/Order up/);
  const stale=open();
  sim.cash=0;choose('Pay and pick up');
  assert.equal(events.cash.length,0);assert.ok(trade.ready);
  sim.cash=99;open();choose('Pay and pick up');
  stale.pick(stale.rows[0]);
  assert.deepEqual(events.cash,[86]);
  assert.equal(sim.shopping.held,'togo-meal-cart-mix-green');
  assert.equal(trade.ready,null);
});
test('an abandoned lunch costs nothing, drinks are immediate, and a stale menu cannot buy remotely',()=>{
  const {open,choose,tick,events,trade,sim,p}=at(mainCarts[2]);
  open();choose('gyro');tick(27);p.x=55;events.near=false;tick(17);
  assert.equal(trade.ready,null);assert.equal(sim.cash,99);
  p.x=1;events.near=true;
  open();events.near=false;choose('Soda');assert.equal(sim.cash,99);
  events.near=true;open();choose('Soda');
  assert.equal(sim.shopping.held,'togo-meal-cart-soda');
  assert.deepEqual(events.cash,[97]);
});
test('a Canal seller remembers the counteroffer and wearing a purchase again is free',()=>{
  const {open,choose,sim,events}=at(canalMarket[0]);
  open();choose('monogram');choose('Start low');
  open();choose('monogram');
  choose('One more');choose('Buy');
  assert.ok(sim.cash>61 && sim.cash<99);
  open();choose('monogram');
  assert.equal(events.cash.length,1);
  assert.deepEqual(events.dressed,['canal-0','canal-0']);
});
test('one numbered visit allows repeat pets, a photo, rye and a choice of button',()=>{
  const {open,choose,tick,events,trade,p,sim}=at(pugBooth);
  open();choose('ticket');assert.equal(open(),null);tick(80);
  open();choose('you can pet');tick(100);
  assert.ok(trade.stroke>.7);
  assert.ok(Math.hypot(p.x-.845,p.z-.845)<.1);
  assert.deepEqual(events.cash,[98]);
  tick(150);open();choose('again');tick(180);assert.deepEqual(events.cash,[98]);
  open();choose('photo');tick(180);assert.equal(events.photos.length,1);
  assert.equal(sim.cash,88);
  open();choose('rye');assert.equal(sim.shopping.held,'togo-meal-cart-rye');
  open();choose('button');choose('Paw');
  assert.deepEqual(events.dressed,['pug-pin-paws']);assert.equal(sim.cash,48);
  p.x=20;tick(1);p.x=.88;
  assert.match(open().rows[0].name,/ticket/);
});
test('interrupting the walk, a blocked wagon or a failed photo incurs no fee',()=>{
  const {open,choose,tick,events,trade,sim,p}=at(pugBooth);
  open();choose('ticket');tick(70);
  open();choose('you can pet');tick(4,{moveX:.9});
  assert.equal(trade.pet,null);
  open();choose('you can pet');sim.elapsed+=6;trade.guide({},.025,false);
  assert.equal(trade.pet,null);
  events.failed=true;open();choose('photo');tick(275);
  assert.ok(p.z<1);assert.equal(events.photos.length,0);assert.equal(events.cash.length,0);
});

test('the last bid always improves on the offer in hand',()=>{
  for(const pitch of canalMarket){
    const {open,choose}=at(pitch);
    const name=open().rows[0].name;
    const price=row=>Number(row.note.slice(1));
    const first=choose(name);
    const opening=price(first.rows.find(r=>r.name==='Start low'));
    const counter=choose('Start low'),final=counter.rows.find(r=>r.name==='One more offer');
    if(final)assert.ok(price(final)>opening && price(final)<price(counter.rows[0]));
  }
});

test('pressing through an early pickup keeps the order and the cancellation menu expires when called',()=>{
  const {open,choose,tick,events,trade}=at(mainCarts[1]);
  open();choose('gyro');
  const early=open();
  assert.match(early.rows[0].name,/Wait/);
  early.pick(early.rows[0]);
  const again=open();
  assert.ok(again.options.available());
  tick(180);
  assert.equal(again.options.available(),false);
  again.pick(again.rows.at(-1));
  assert.ok(trade.ready);
  open();choose('Pay and pick up');
  assert.equal(events.cash.length,1);
});
