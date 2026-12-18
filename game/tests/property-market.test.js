import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHousing, createDealers, createAutoMarket, DESIGNS } from '../dist/property-market.js';
import { DoubleSide, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Vector3 } from '../dist/vendor/three.module.min.js';
import { createRoomCamera } from '../dist/shop-view.js';
import { buildPremises, premisesFinish } from '../dist/home-interiors.js';
import { roomModel } from '../dist/room-model.js';
import { furnishHome } from '../dist/home-furnishings.js';
import { homeDetail } from '../dist/home-detail.js';
import { homeFixtures, homeGlazing, homeUniforms, setHomeLights } from '../dist/home-light.js';
import { homePlan, garagePlan, showroomPlan } from '../dist/home-plans.js';
import { Ownership, rentDay } from '../dist/ownership.js';
import { Simulation } from '../dist/simulation.js';
import { PhoneBank } from '../dist/phone-services.js';
import { landPolygons, shorelineQuery } from '../dist/water.js';
import { createPlaceSource, KIND, KINDS, placeCellKey } from '../dist/places.js';
import { createPlaceLayer } from '../dist/map-places.js';

const read = path => JSON.parse(readFileSync(new URL('../dist/'+path,import.meta.url)));
const lots = read('residential-lots.json'), housing = createHousing(lots);
const garages = housing.homes.filter(h=>h.spaces===1);
const rental = garages.find(h=>h.offer==='rent');
const purchase = garages.find(h=>h.offer==='buy');
const registry = read('dealerships.json');
const fleet = createAutoMarket(registry,read('vehicle-catalog.json'));
const [offer,other] = fleet.inventory.get(fleet.dealers[0].id);

function player(startDay=0) {
  let day=startDay;
  const bank=new PhoneBank(),sim=new Simulation({
    buildings:[],bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},spawn:{x:0,z:0,angle:0},missionPoints:[],
    roads:[{id:'test-road',name:'Broadway',kind:'residential',points:[[-100,0],[100,0]]}],
  },{bank,bankClock:()=>'10:30'});
  sim.cars=[];sim.cash=0;bank.restore({checking:1000000000},0);
  return {sim,bank,keys:new Ownership(sim,{day:()=>day}),setDay:d=>{day=d;}};
}

test('addresses span five boroughs, keep stable unit keys and place upper floors inside the building',()=>{
  assert.equal(new Set(housing.homes.map(h=>h.borough)).size,5);
  assert.ok(housing.buildings.length>=800);
  assert.equal(housing.byId.size,housing.homes.length);
  assert.equal(new Set(housing.homes.map(h=>h.design)).size,Object.keys(DESIGNS).length);
  assert.ok(housing.homes.some(h=>h.floor>=50 && h.spaces));
  for(const b of housing.buildings){
    assert.ok(b.address && Math.abs(Math.hypot(b.nx,b.nz)-1)<.001);
    for(const h of b.homes){
      assert.equal(h.id,b.id+'-'+h.floor);assert.ok(h.floor>=1 && h.floor+h.stories-1<=b.floors);
      assert.ok(h.width<b.wall && h.rent>0 && h.price>h.rent*12 && h.rise>1.7);
    }
  }
});

test('rent estimates follow the bedroom and parcel ZIP references, sales support both apartment types, and signed rents are fixed',()=>{
  assert.ok(housing.homes.every(h=>lots.pricing.rents[h.zip]?.length===5 && lots.pricing.sales[h.building[0]].every(n=>n>0)));
  const parcel=lots.lots.find(row=>row[0]===rental.building);
  const [original]=createHousing({...lots,lots:[parcel]}).homes;
  const doubled={...lots.pricing,rents:{...lots.pricing.rents,[original.zip]:lots.pricing.rents[original.zip].map(n=>n*2)}};
  const revised=createHousing({lots:[parcel],pricing:doubled}).byId.get(original.id);
  assert.ok(revised.rent>original.rent*1.75);assert.equal(revised.price,original.price);
  const {keys}=player();
  assert.equal(keys.acquire(rental,'rent'),'');assert.equal(keys.statement(rental.id).rent,rental.rent);
  assert.equal(createHousing({lots:[parcel.slice(0,15)]}).byId.get(original.id).id,original.id);
});

test('each listed bedroom, bath and kitchen has its furniture and every model ships with the game',()=>{
  const models=read('assets/homes/furniture.json').models;
  for(const h of housing.homes){
    const things=Array.from({length:h.stories},(_,level)=>homePlan(h,level).things).flat().filter(t=>t.kind==='model');
    for(const t of things)assert.ok(models[t.model],t.model);
    assert.ok(homePlan(h).ceiling<h.rise,h.name+' floor-to-floor height');
    assert.ok(things.filter(t=>t.model.startsWith('bed')).length>=Math.max(1,h.beds),h.name);
    for(const model of ['kitchenStove','kitchenFridge','kitchenSink','toilet','bathroomSink'])assert.ok(things.some(t=>t.model===model),h.name+' '+model);
  }
  assert.equal(garagePlan(2).bays.length,2);
  assert.equal(showroomPlan().bays.length,3);
});

test('a residence, garage and showroom keep the street light count when their layer appears',t=>{
  const doc=Object.getOwnPropertyDescriptor(globalThis,'document');
  const context={fillRect(){},strokeRect(){},fillText(){}};
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>context})}});
  t.after(()=>{if(doc)Object.defineProperty(globalThis,'document',doc);else delete globalThis.document;});
  const furniture=read('assets/homes/furniture.json');
  let compiled,disposed=0;
  const finish=premisesFinish(mesh=>{compiled=mesh.material;});
  finish.addEventListener('dispose',()=>disposed++);
  for(const base of [homePlan(rental),garagePlan(1),showroomPlan()]){
    const plan={...base,property:rental,x:167,z:-19,tx:.6,tz:.8,nx:.8,nz:-.6};
    const view=buildPremises(plan,8,furniture,[],null,1,finish);
    try{
      const mesh=view.group.getObjectByName('Architecture and furnishings');
      assert.equal(mesh.material,compiled);
      const {homeShade,homeWindows}=finish.userData.lighting;
      assert.ok(homeShade.value.image.data instanceof Uint8Array);
      assert.equal(homeWindows.value.z>0,plan.style!=='homeGarage');
      assert.deepEqual(finish.userData.roomSize.toArray(),[plan.width,plan.depth,plan.ceiling]);
      const {uv,position}=mesh.geometry.attributes;
      assert.equal(uv.count,position.count);
      assert.equal(uv.getX(0),-1,'unprinted walls do not pick up a corner of the atlas');
      if(base.style==='residence'){
        assert.ok(mesh.geometry.index && uv.array.some(v=>v>=0),'rooms hang framed work in the same draw');
      }
      mesh.geometry.addEventListener('dispose',()=>disposed++);
      assert.ok(view.privateRoom && view.premises);
      view.group.traverse(part=>assert.ok(!part.isLight,base.style+' relinks programs on entry'));
    }finally{view.dispose();}
    assert.equal(finish.userData.lighting.homeShade.value,null);
  }
  assert.equal(disposed,3,'each visit releases its geometry and keeps the prepared program');
  finish.dispose();
  assert.equal(disposed,4);
});

test('private lighting follows each plan without clipping a lamp or inheriting the previous window',()=>{
  const u=homeUniforms();
  for(const h of housing.homes)for(let level=0;level<h.stories;level++){
    const r=homePlan(h,level),{bay,panes,sill,head}=homeGlazing(r);
    assert.ok(Math.abs(bay*panes-r.width)<1e-5 && sill<head && head<r.ceiling);
    const lamps=homeFixtures(r);
    assert.ok(lamps.length && lamps.length<=u.homeLamps.value.length);
    for(const f of lamps){
      assert.ok(Math.abs(f.a)<r.width/2 && f.b>0 && f.b<r.depth);
      assert.ok(f.y<r.ceiling && f.y>(f.kind==='floor'?1.1:2.1));
    }
  }
  const corner=housing.homes.find(h=>h.corner),room=homePlan(corner);
  const end=setHomeLights(u,room,homeFixtures(room));
  assert.equal(Math.sign(u.homeWindows.value.w),corner.corner);
  let disposed=0;
  u.homeShade.value.addEventListener('dispose',()=>disposed++);
  end();
  assert.equal(disposed,1);
  const garage=garagePlan(1),leave=setHomeLights(u,garage,homeFixtures(garage));
  assert.equal(u.homeWindows.value.w,0);
  assert.equal(u.homeLamps.value[4].w,0);
  leave();
});

test('every arrival faces a clear hallway with space behind the player for the chase camera',()=>{
  const place=createRoomCamera(),camera=new PerspectiveCamera();
  for(const home of housing.homes)for(let level=0;level<home.stories;level++){
    const plan=homePlan(home,level);
    const {a,b}=plan.entry;
    const room={...plan,a,b,x:0,z:0,tx:1,tz:0,nx:0,nz:-1,floor:0};
    const player={x:a,y:0,z:b};
    place(camera,room,player,Math.PI,.96,0,1/60);
    assert.ok(camera.position.z-b>2 && camera.position.z<room.depth-.1,home.id+' camera');
    assert.ok(Math.abs(a)<room.width*.5-.4);
    const front=room.rooms[0].back-.5;
    for(const t of room.things){
      if(!t.solid || Math.abs(t.a-a)>=t.w/2+.4)continue;
      assert.ok(t.b+t.d/2+.4<=front || t.b-t.d/2-.4>=b,home.id+' '+t.kind);
    }
  }
});

test('counters form a continuous run, hoods sit over stoves and mirrors face their basins',()=>{
  for(const h of housing.homes)for(let level=0;level<h.stories;level++){
    const {rooms,things}=homePlan(h,level),bath=rooms.find(r=>r.kind==='bath');
    const sink=things.find(t=>t.model==='bathroomSink'),mirror=things.find(t=>t.model==='bathroomMirror');
    assert.equal(mirror.turn,2);
    assert.equal(sink.turn,mirror.turn);
    assert.equal(mirror.a,sink.a);
    assert.ok(mirror.b<sink.b && mirror.y>sink.h && sink.b+sink.d/2<(bath.front+bath.back)/2-.65);
    const units=things.filter(t=>t.solid && t.model?.startsWith('kitchen'));
    if(!units.length)continue;
    const across=units[0].turn===2;
    for(const [i,t] of units.entries()){
      const other=things.find(v=>v.solid && v!==t &&
        Math.abs(t.a-v.a)<(t.w+v.w)/2-.001 && Math.abs(t.b-v.b)<(t.d+v.d)/2-.001);
      assert.ok(!other,h.name+' '+t.model+' hits '+other?.model);
      if(!i)continue;
      const previous=units[i-1];
      const span=across?t.w:t.d;
      assert.ok(Math.abs(Math.hypot(t.a-previous.a,t.b-previous.b)-span)<1e-6,h.name);
      assert.equal(t.turn,previous.turn);
      if(t.model==='kitchenStove'){
        const hood=things.find(t=>t.model==='hoodModern');
        assert.equal(hood.turn,t.turn);
        assert.equal(across?hood.a:hood.b,across?t.a:t.b);
      }
    }
  }
});

test('new lounge seating and coffee tables preserve the playable footprint in both orientations',()=>{
  const small=new Map();
  for(const h of housing.homes){
    const r=homePlan(h);
    for(const t of r.things){
      if(!t.model || !/^(lounge|tableCoffee)/.test(t.model))continue;
      const key=t.model+t.turn,prior=small.get(key)?.things[0];
      if(!prior || t.w*t.d<prior.w*prior.d)small.set(key,{...r,things:[t]});
    }
  }
  for(const r of small.values()){
    const m=roomModel({x:0,z:0,tx:1,tz:0,nx:0,nz:-1},0),[t]=r.things;
    furnishHome(m,r);
    const g=m.buildGeometry();g.computeBoundingBox();
    for(const point of [g.boundingBox.min,g.boundingBox.max]){
      assert.ok(Math.abs(point.x-t.a)<t.w/2+.012);
      assert.ok(Math.abs(point.z-t.b)<t.d/2+.012);
    }
    if(t.model.startsWith('lounge')){
      const seat=r.seats.find(s=>s.fixture===t);
      const fore=(seat.a-t.a)*seat.da+(seat.b-t.b)*seat.db;
      const lip=(seat.da?t.w:t.d)*.5;
      // Even the shortest seated rig puts the knee about 27 cm ahead.
      assert.ok(fore+.27>=lip+.044);
      const mesh=new Mesh(g,new MeshBasicMaterial({side:DoubleSide}));
      const origin=new Vector3(seat.a-seat.da*.087+seat.db*.122,1,seat.b-seat.db*.087-seat.da*.122);
      const [hit]=new Raycaster(origin,new Vector3(0,-1,0)).intersectObject(mesh);
      assert.ok(hit && Math.abs(hit.point.y-seat.seatHeight)<.015,t.model);
      mesh.material.dispose();
    }
    g.dispose();
  }
});

test('the stair occupies its own landing opposite the side hall, including mirrored plans',()=>{
  for(const h of housing.homes.filter(h=>h.stories>1))for(let level=0;level<h.stories;level++){
    const r=homePlan(h,level),t=r.things.find(t=>t.kind==='landing');
    assert.ok(t.solid && t.a*r.entry.a<=0 && t.w>.75);
    for(const other of r.things)if(t!==other && other.solid){
      assert.ok(Math.abs(t.a-other.a)>=(t.w+other.w)/2 || Math.abs(t.b-other.b)>=(t.d+other.d)/2,
        h.name+' stairs intersect '+(other.model||other.kind));
    }
  }
});

test('moldings and ceiling fittings fit inside the narrowest mirrored and unmirrored floors',()=>{
  const smallest=new Map();
  for(const h of housing.homes)for(let i=0;i<h.stories;i++){
    const key=h.design+'/'+i+'/'+(h.variant%2);
    if(!smallest.has(key)||h.width<smallest.get(key).width)smallest.set(key,{...homePlan(h,i),property:h});
  }
  for(const r of smallest.values()){
    const model=homeDetail(r,homeFixtures(r));
    model.computeBoundingBox();
    const {min,max}=model.boundingBox;
    assert.ok(min.x>=-r.width/2-.035 && max.x<=r.width/2+.035,r.name+' side walls');
    assert.ok(min.z>=-.035 && max.z<=r.depth+.06,r.name+' front and back');
    assert.ok(min.y>=-.02 && max.y<=r.ceiling+.02,r.name+' ceiling');
    assert.ok(model.index.count>0 && model.index.count/3<50000,r.name+' trim budget');
    model.dispose();
  }
});

test('a player can reach each room on the narrowest example of every design',()=>{
  const smallest=new Map();
  for(const h of housing.homes)if(!smallest.has(h.design) || h.width<smallest.get(h.design).width)smallest.set(h.design,h);
  const spacing=.20,radius=.40;
  for(const h of smallest.values())for(let level=0;level<h.stories;level++){
    const p=homePlan(h,level),cols=Math.ceil(p.width/spacing),rows=Math.ceil(p.depth/spacing),grid=new Uint8Array(cols*rows);
    const a=i=>-p.width/2+(i%cols+.5)*spacing,b=i=>(Math.floor(i/cols)+.5)*spacing;
    for(let i=0;i<grid.length;i++){
      if(Math.abs(a(i))>p.width/2-radius || b(i)<radius || b(i)>p.depth-radius)continue;
      grid[i]=!p.things.some(t=>t.solid && Math.abs(a(i)-t.a)<t.w/2+radius && Math.abs(b(i)-t.b)<t.d/2+radius);
    }
    const start=Math.floor((p.entry.a+p.width/2)/spacing)+cols*Math.floor(p.entry.b/spacing);
    assert.equal(grid[start],1,h.name+' entrance');
    const queue=[start];grid[start]=2;
    for(let i=0;i<queue.length;i++)for(const k of [queue[i]-1,queue[i]+1,queue[i]-cols,queue[i]+cols]){
      if(grid[k]===1){grid[k]=2;queue.push(k);}
    }
    for(const r of p.rooms)assert.ok(queue.some(i=>a(i)>r.left+.18 && a(i)<r.right-.18 && b(i)>r.front+.18 && b(i)<r.back-.18),h.label+' '+r.label);
  }
});

test('the dealership directory matches the map and every showroom issues distinct titles for its actual stock',()=>{
  const city=createDealers(read('place-names.json'));
  assert.deepEqual(city.dealers.map(d=>d.id),fleet.dealers.map(d=>d.id));
  const within=shorelineQuery(landPolygons(read('boroughs.json').boroughs));
  assert.ok(fleet.dealers.every(d=>within(d.x,d.z)));
  assert.ok(fleet.dealers.filter(d=>d.address).length>650);
  assert.equal(new Set(fleet.dealers.map(d=>d.borough)).size,5);
  assert.ok(fleet.dealers.length>=650);assert.ok(fleet.offers.size>=7800);
  let total=0;
  for(const [id,stock] of fleet.inventory){
    assert.ok(stock.length>0 && stock.length<=12);
    const variants=new Set(stock.map(c=>[c.make,c.model,c.year,c.shape].join('/')));
    assert.equal(variants.size,stock.length);
    for(const c of stock){
      assert.ok(c.price>0 && c.miles>=0);assert.equal(c.dealer,id);assert.equal(fleet.offers.get(c.id),c);
      if(c.factoryNew){assert.equal(fleet.byId.get(id).licenseType,'DLN');assert.ok(c.miles<50 && c.year>=2025);}
    }
    total+=stock.length;
  }
  assert.equal(fleet.offers.size,total);
});

test('licensed showrooms and homes have matching street and citywide pins, including new-car franchises',async()=>{
  const dealer=fleet.dealers.find(d=>d.registeredName==='AUDI MANHATTAN'), house=housing.byId.get('1001427502-29');
  assert.match(dealer.address,/800 11TH AVENUE/);assert.equal(dealer.licenseType,'DLN');
  const cars=fleet.inventory.get(dealer.id);
  assert.ok(cars.every(c=>c.make==='Audi') && cars.some(c=>c.factoryNew) && cars.some(c=>!c.factoryNew));
  const kinds=[...KINDS.map(k=>k.label),'Residential property'];
  const layer=createPlaceLayer({kinds,places:[[dealer.registeredName,dealer.x,dealer.z,KIND.dealer.index,1],[house.address,house.x,house.z,kinds.length-1,1]]});
  for(const [p,category,kind] of [[dealer,'dealers','dealer'],[house,'homes','homes']]){
    const result=layer.within({minX:p.x-.5,maxX:p.x+.5,minZ:p.z-.5,maxZ:p.z+.5},[category]);
    assert.equal(result.length,1);assert.equal(result[0].kindId,kind);
    assert.deepEqual([result[0].x,result[0].z],[p.x,p.z]);
  }
  const cell=placeCellKey(dealer.x,dealer.z),rows=[
    [dealer.x,dealer.z,KIND.dealer.index,'Old license',0,0,''],
    [dealer.x,dealer.z,KIND.pizza.index,'Corner Pizza',0,0,''],
  ];
  const source=createPlaceSource({index:{cells:{[cell]:{url:cell}}},load:async()=>({places:rows})});
  source.request(dealer.x,dealer.z);await new Promise(resolve=>setImmediate(resolve));
  source.setDealerships(registry);
  const nearby=source.near(dealer.x,dealer.z,1);
  assert.ok(nearby.some(p=>p.kind==='dealer' && p.id==='dealer/'+dealer.facility));
  assert.ok(nearby.some(p=>p.kind==='pizza') && nearby.every(p=>p.name!=='Old license'));
});

test('a registry refresh keeps a purchased title collectible if its original dealership closes',()=>{
  const {keys,bank}=player();assert.equal(keys.buyCar(offer),'');
  const c=keys.cars.get(offer.id),id=c.titleId,balance=bank.checking;
  c.dealer='dealer-791--5095-2';
  keys.updateDealers(fleet);
  assert.equal(c.titleId,id);assert.equal(c.location,'dealer');assert.equal(bank.checking,balance);
  const d=fleet.byId.get(c.dealer);
  assert.deepEqual([d.x,d.z],[791,-5095]);
});

test('first rent and deposit debit once, calendar-month bills survive reload and move-out returns the deposit',()=>{
  const {keys,sim,bank,setDay}=player(30); // July 31.
  const original=bank.checking,rent=rental.rent;
  assert.equal(keys.acquire(rental,'rent'),'');
  assert.equal(bank.checking,original-rent*200);
  assert.match(keys.acquire(rental,'rent'),/unavailable/);
  assert.deepEqual([1,2,3].map(i=>rentDay(30,i)),[61,91,122]); // Aug 31, Sep 30, Oct 31.
  assert.equal(keys.statement(rental.id).next,61);
  setDay(60);keys.tick();assert.equal(bank.checking,original-rent*200);
  setDay(61);keys.tick();keys.tick();assert.equal(bank.checking,original-rent*300);
  const reload=new Ownership(sim,{day:()=>91});reload.restore(JSON.parse(JSON.stringify(keys.record())));
  reload.tick();reload.tick();assert.equal(bank.checking,original-rent*400);
  assert.equal(reload.statement(rental.id).next,122);assert.equal(reload.endLease(rental.id),'');
  assert.equal(bank.checking,original-rent*300);
  assert.equal(bank.entries[0].name,'Security deposit returned');
  assert.equal(reload.homes.size,0);
});

test('ride holds protect funds, autopay can be suspended, arrears persist and the deposit settles the final bill',()=>{
  const {sim,bank,keys,setDay}=player();const cost=rental.rent*2;
  bank.checking=cost*100;sim.ridePaymentMethod='card';sim.rideHoldCents=100;
  assert.match(keys.acquire(rental,'rent'),/Insufficient/);assert.equal(keys.homes.size,0);
  sim.rideHoldCents=0;assert.equal(keys.acquire(rental,'rent'),'');
  setDay(31);keys.tick();assert.equal(keys.statement(rental.id).months,1);
  assert.match(keys.payRent(rental.id),/Insufficient/);
  keys.toggleAutopay(rental.id);bank.checking=rental.rent*300;
  setDay(62);keys.tick();assert.equal(keys.statement(rental.id).months,2);
  assert.equal(keys.payRent(rental.id),'');assert.equal(bank.checking,rental.rent*100);
  setDay(92);assert.equal(keys.endLease(rental.id),'');assert.equal(bank.checking,rental.rent*100);
});

test('purchase, delivery, street driving, parking, recovery and stored cars survive saves without extra charges or copies',()=>{
  const {keys,sim,bank}=player();const home={...purchase,x:0,z:9};
  const start=bank.checking;
  assert.match(keys.buyCar(offer,home),/keys/);
  assert.equal(keys.acquire(home,'buy'),'');assert.equal(keys.buyCar(offer,home),'');
  assert.match(keys.buyCar(offer),/sold/);assert.match(keys.buyCar(other,home),/occupied/);
  assert.equal(bank.checking,start-(home.price+offer.price)*100);
  assert.equal(keys.collect(offer.id,home.id,home),'');
  let car=sim.cars[0];assert.equal(car.identity.make,offer.make);assert.equal(car.identity.model,offer.model);
  assert.match(keys.collect(offer.id,home.id,home),/no longer/);
  assert.equal(sim.interact(car),true);car.speed=12;assert.match(keys.park(home),/Stop/);
  sim.moves=true;car.speed=0;car.color='#aa3355';car.mods={brakes:2};car.plates=2;
  assert.equal(keys.park(home),'');assert.equal(sim.cars.length,0);
  assert.equal(sim.player.move,null);
  assert.equal(keys.parked(home.id)[0].color,'#aa3355');
  const reload=new Ownership(sim);reload.restore(JSON.parse(JSON.stringify(keys.record())));
  assert.equal(reload.collect(offer.id,home.id,home),'');car=sim.cars[0];assert.equal(car.mods.brakes,2);assert.equal(car.plates,2);
  Object.assign(car,{x:6,z:11,angle:.24,destroyed:true,damage:1});
  car.parkingTicket={site:'street-lot',name:'Lafayette',bay:'B05',entered:320,paidUntil:368};
  const saved=JSON.parse(JSON.stringify(reload.record()));sim.cars=[];
  reload.restore(saved);reload.restoreNearby();reload.restoreNearby();assert.equal(sim.cars.length,1);assert.equal(sim.cars[0].angle,.24);
  assert.deepEqual(sim.cars[0].parkingTicket,car.parkingTicket);
  assert.notEqual(sim.cars[0].parkingTicket,car.parkingTicket);
  assert.equal(reload.recover(offer.id),'');assert.equal(sim.cars.length,0);
  assert.equal(reload.cars.get(offer.id).parkingTicket,undefined);
  assert.equal(reload.parked('dealer')[0].destroyed,false);assert.equal(bank.checking,start-(home.price+offer.price+650)*100);
});

test('moving out returns every stored car to its selling dealer and old saves initialize with no titles or leases',()=>{
  const {keys}=player();keys.restore(null);assert.equal(keys.homes.size,0);assert.equal(keys.cars.size,0);
  assert.equal(keys.acquire(rental,'rent'),'');assert.equal(keys.buyCar(offer,rental),'');assert.equal(keys.endLease(rental.id),'');
  const [car]=keys.parked('dealer');assert.equal(car.dealer,offer.dealer);assert.equal(car.id,offer.id);
});

test('two players can buy the same catalog offer and receive separate street vehicle identities',()=>{
  const a=player(),b=player(),curb={x:0,z:9};
  for(const actor of [a,b]){
    assert.equal(actor.keys.buyCar(offer),'');
    assert.equal(actor.keys.collect(offer.id,'dealer',curb),'');
  }
  assert.notEqual(a.sim.cars[0].id,b.sim.cars[0].id);
  const original=a.sim.cars[0].id,record=JSON.parse(JSON.stringify(a.keys.record()));
  a.sim.cars=[];a.keys.restore(record);a.keys.restoreNearby();
  assert.equal(a.sim.cars[0].id,original);
});

test('submerged personal cars stay out of traffic until one paid repair and recovery',()=>{
  const {keys,sim,bank}=player(),home={...purchase,x:0,z:9};
  assert.equal(keys.acquire(home,'buy'),'');
  assert.equal(keys.buyCar(offer,home),'');
  assert.equal(keys.collect(offer.id,home.id,home),'');
  const initial=bank.checking,car=sim.cars[0];
  assert.ok(sim.interact(car));
  car.flood={entered:true};
  sim.city.waterColumn=()=>({level:0,bed:-5});
  assert.match(keys.park(home),/flooded/);
  assert.match(keys.recover(offer.id),/Step out/);
  const saved=JSON.parse(JSON.stringify(keys.record()));
  sim.cars=[];Object.assign(sim.player,{mode:'walk',vehicleId:null});
  const restored=new Ownership(sim);restored.restore(saved);
  restored.restoreNearby();
  assert.equal(sim.cars.length,0);
  assert.equal(restored.recover(offer.id),'');
  assert.match(restored.recover(offer.id),/already/);
  assert.equal(bank.checking,initial-65000);
  assert.equal(restored.parked('dealer')[0].destroyed,false);
});

test('convertible offers stay open through purchase, street pickup and a reload',()=>{
  const offers=[...fleet.offers.values()];
  for(const badge of ['Cooper Convertible','Mustang Convertible','911 Cabriolet','SL-Class Roadster']){
    const sale=offers.find(c=>c.model===badge);
    assert.ok(sale,badge);
    const {sim,keys}=player();
    assert.equal(keys.buyCar(sale),'');
    assert.equal(keys.collect(sale.id,'dealer',{x:0,z:9}),'');
    const asset=sim.cars[0].identity.asset;
    assert.ok(asset.design.openTop);
    const record=JSON.parse(JSON.stringify(keys.record()));
    sim.cars=[];keys.restore(record);keys.restoreNearby();
    assert.equal(sim.cars[0].identity.asset,asset);
  }
});
