import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CityRides} from '../dist/phone-services.js';
import {createTaxiTalk} from '../dist/taxi-talk.js';
import {Simulation} from '../dist/simulation.js';
import {createOnlineCity} from '../dist/online-city.js';
import {packCar} from '../dist/shared-scene.js';
import {validCabPoint,validCabRow} from '../dist/cab-share.js';

const turn=()=>new Promise(resolve=>setImmediate(resolve));
const street={id:'test-road',kind:'street',name:'Broadway',width:10,oneway:true,points:[[-240,8],[250,8]]};
const planner={plan:(a,b)=>({ok:true,distance:Math.abs(b.x-a.x),legs:[{distance:Math.abs(b.x-a.x),roadId:street.id,points:[[a.x,8],[b.x,8]]}]})};
const destination={name:'Canal Street',x:230,z:8};
function streetGame(pin=destination){
  const sim=new Simulation({spawn:{x:0,z:0},bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},buildings:[],roads:[street],missionPoints:[]});
  sim.cash=65;sim.cars=[];sim.moves=false;
  const city=createOnlineCity(sim,null,{},()=>[],()=>{},()=>({policeScene:{captureEquipment:()=>[]}}),()=>{});
  const rides=new CityRides(sim,{planner:()=>planner,paid(){game.charged++;}});
  const interaction={
    open:false,
    close(){this.options?.onClose();this.open=false;this.options=null;},
    openList(title,rows,pick,options){this.close();Object.assign(this,{title,rows,pick,open:true,options});},
    choose(i){assert.ok(this.open && this.options.available());this.close();this.pick(this.rows[i]);}
  };
  const game={interaction,rides,city,sim,charged:0,
    send(key,place){game.suggestion=[key,place];return true;}};
  game.talk=createTaxiTalk({rides,interaction,pin:()=>pin,places:()=>[destination],speak(driver,line){game.spoken={driver,line};},ready:()=>true,
    formatDistance:n=>n+' m',suggest:(...args)=>game.send(...args)});
  return game;
}
function hail(g){
  g.city.receive({cars:[['taxi-7','taxi',2,0,8,Math.PI/2,0,'#f2c400','sedan','Ford','Crown Victoria',2011,'',0,0,0,0,0,1,0,0,0,'','sedan']],
    actors:[],bikes:[],air:null,doors:[],glass:[],equipment:[],props:[]});
  Object.assign(g.sim.player,{x:2,z:6.2});g.sim.updateGrounding();
  assert.ok(g.rides.boardStreetCab(g.rides.nearbyCab()));g.talk.tick();
  return g.rides.trip.car;
}

function share(host,guest){
  const trip=host.rides.trip,city=guest.city;
  city.drivers(trip?[packCar(trip.car)]:[]);
  if(trip){
    const car=city.car(trip.car.id);
    car.onlineDriverId=1;
    city.cabInfo(car,1,host.rides.report());
    guest.sim.onlineSeats=()=>trip.car.passengerSeat?[[trip.car.passengerSeat.side,trip.car.passengerSeat.along]]:[];
  }
  city.advance(.1);guest.sim.updateGrounding();guest.talk.tick();
}
function board(host,guest,car){
  share(host,guest);
  Object.assign(guest.sim.player,{x:car.x,z:car.z-1.7,y:car.y});
  const remote=guest.city.car(car.id);
  // In a street publisher's game the same cab can still have a traffic lane.
  remote._edge=car._edge;
  assert.equal(guest.rides.nearbyCab(),null);
  assert.ok(guest.sim.interact());
  assert.ok(guest.sim.player.onlineRide);
  assert.equal(remote.rideDriver.member,host.rides.trip.driver.member);
  guest.talk.tick();
}
test('a friend chooses a street cab stop, the hailer accepts it, and one payment covers both passengers',async()=>{
  const host=streetGame(),guest=streetGame(),car=hail(host);
  board(host,guest,car);
  assert.notDeepEqual(guest.sim.player.onlineRide.seat,car.passengerSeat);
  assert.equal(guest.interaction.title,host.interaction.title);
  guest.interaction.choose(0);
  host.talk.receive(...guest.suggestion,'Morgan');host.talk.tick();await turn();
  assert.match(host.interaction.options.message,/Morgan suggested Canal Street/);
  assert.ok(!host.sim.rideHoldCents && !guest.sim.rideHoldCents);
  host.interaction.choose(0);assert.equal(host.rides.trip.phase,'traveling');
  const fare=host.rides.trip.fare;
  share(host,guest);
  assert.equal(guest.rides.whereTo,null);
  assert.equal(guest.rides.guest.name,destination.name);
  assert.match(guest.sim.notice,/On our way to Canal Street/);
  assert.equal(host.sim.rideHoldCents,fare*100);assert.equal(guest.sim.rideHoldCents||0,0);
  for(let i=0;i<2200 && host.rides.trip;i++){
    host.sim.step({},.05);host.rides.update();guest.sim.step({},.05);
    if(i%2===0 || !host.rides.trip)share(host,guest);
  }
  assert.ok(!host.rides.trip);
  assert.equal(host.charged,1);assert.equal(host.sim.cash,65-fare);
  assert.equal(guest.charged,0);assert.equal(guest.sim.cash,65);
  for(const g of [host,guest]){
    assert.equal(g.sim.player.mode,'walk');assert.ok(Math.abs(g.sim.player.x-destination.x)<12);
  }
});
test('a street hail opens a rear door before the driver asks where to go, then closes on exit',()=>{
  const g=streetGame();g.sim.moves=true;
  const car=hail(g);
  assert.ok(g.rides.trip.boarding && car.parked);
  assert.equal(g.sim.player.mode,'walk');
  assert.ok(!g.rides.choosing && !g.interaction.open);
  const step=()=>{g.sim.step({},1/60);g.rides.update();g.talk.tick();};
  let opened=false;
  for(let i=0;i<200 && !g.rides.choosing;i++){
    assert.ok(!g.interaction.open && !g.rides.canBoard());
    step();
    if(car.doorRear && car.doorOpen>.65)opened=true;
    assert.equal(car.x,2);
  }
  assert.ok(opened && g.rides.choosing && g.interaction.open);
  assert.equal(car.doorOpen,0);
  assert.equal(g.sim.player.mode,'passenger');
  assert.ok(car.passengerSeat.along<0 && !g.sim.player.onlineRide);
  g.rides.stopEarly();
  assert.equal(g.sim.player.move.kind,'getOut');
  assert.ok(g.sim.player.move.access.rear);
  for(let i=0;i<90;i++)step();
  assert.equal(g.sim.player.move,null);
  assert.equal(g.sim.player.mode,'walk');
  assert.equal(g.charged,0);
});

test('the booked driver brakes for an early pickup, waits for the door, and keeps the destination',async()=>{
  for(const fps of [20,60,120]){
    const g=streetGame(),{sim,rides}=g;
    sim.moves=true;
    assert.equal(rides.request(await rides.quote(destination)),'');
    const t=rides.trip,car=t.car;
    assert.equal(t.phase,'approaching');
    const start=car.x;
    const step=()=>{sim.step({},1/fps);rides.update();};
    for(let i=0;i<fps*1.4;i++)step();
    assert.ok(car.speed>1 && car.speed<5 && car.x>start);
    Object.assign(sim.player,{x:car.x+1.35,y:car.y,z:car.z-1.66});
    const before=car.x;
    assert.ok(rides.canBoard() && rides.board());
    assert.ok(!rides.canBoard() && car.speed>0 && !sim.player.move);
    for(let i=0;i<fps*3 && !t.boarding;i++)step();
    assert.ok(t.boarding && car.parked && car.x>before && car.x<t.pickup.x-40);
    assert.equal(t.stop.point.x,car.x);
    let open=0;
    for(let i=0;i<fps*4 && t.boarding;i++){
      assert.equal(sim.player.mode,'walk');
      assert.equal(car.speed,0);
      assert.ok(!sim.rideHoldCents);
      step();
      open=Math.max(open,car.doorOpen);
    }
    assert.ok(open>.6 && !t.boarding && t.phase==='traveling');
    assert.equal(sim.player.mode,'passenger');
    assert.equal(t.destination,destination);
    assert.ok(sim.rideHoldCents>0 && !sim.player.onlineRide);
    for(let i=0;i<fps*3;i++)step();
    assert.ok(car.x>t.stop.point.x+3 && !car.doorOpen);
  }
});

test('an online seat claim can interrupt boarding without a charge and the caller retries at another door',async()=>{
  const {sim,rides}=streetGame();
  sim.moves=true;rides.request(await rides.quote(destination));
  const t=rides.trip,car=t.car;
  Object.assign(sim.player,{x:car.x-.82,y:car.y,z:car.z-1.62});
  assert.ok(rides.board());
  const first=sim.player.move.ride.seat;
  sim.onlineSeats=()=>[[first.side,first.along]];
  const step=()=>{sim.step({},1/60);rides.update();};
  step();
  assert.ok(!sim.player.move && !t.boarding && !car.doorOpen && car.parked);
  assert.equal(sim.player.mode,'walk');
  assert.ok(!sim.rideHoldCents);
  assert.ok(rides.board());
  assert.notDeepEqual(sim.player.move.ride.seat,first);
  for(let i=0;i<350 && t.boarding;i++)step();
  assert.equal(t.phase,'traveling');
});

test('an available kerb space lets the cab pull off the lane, wait and signal before merging',async()=>{
  for(const occupied of [false,true]){
    const {rides,sim}=streetGame();
    const space={id:'slot-842',x:2,z:5.72,angle:Math.PI/2};
    rides.parking=()=>[space];
    if(occupied)sim.cars.push(sim._makeCar('parked','sedan',space,space.angle,null));
    rides.request(await rides.quote(destination));
    const t=rides.trip,c=t.car;
    const step=()=>{sim.step({},1/40);rides.update();};
    const from=c.z;
    let signaled=false;
    for(let i=0;i<40*60 && t.phase==='approaching';i++){
      const x=c.x,z=c.z;
      step();
      assert.ok(Math.hypot(c.x-x,c.z-z)<.25);
      if(c.cabBay && c.indicator===1)signaled=true;
    }
    assert.equal(t.phase,'waiting');
    assert.ok(c.parked && !c.speed);
    const lights=new Set();
    for(let i=0;i<50;i++){step();lights.add(c.indicator);}
    if(occupied){
      assert.ok(!c.cabBay && !signaled);
      assert.ok(Math.abs(c.z-from)<.5);
      assert.deepEqual([...lights].sort(),[0,2]);
    }else{
      assert.ok(signaled);
      assert.equal(c.cabBay?.phase,'parked');
      assert.ok(Math.hypot(c.x-space.x,c.z-space.z)<.55);
      assert.deepEqual([...lights],[0]);
      sim.syncParkedCars([space]);
      assert.ok(!sim.cars.some(other=>other.id===space.id));
    }
    Object.assign(sim.player,{x:c.x-1,z:c.z-1.6,y:c.y});
    assert.ok(rides.board());
    const merge=new Set();
    for(let i=0;i<40*8;i++){step();merge.add(c.indicator);}
    assert.ok(!merge.has(2) && !c.parked && c.x>space.x+6);
    if(!occupied)assert.ok(merge.has(-1));
  }
});

test('a D-Rite guest can board first without taking the pickup seat or changing the booking',async()=>{
  const host=streetGame(),guest=streetGame();
  assert.equal(host.rides.request(await host.rides.quote(destination)),'');
  const trip=host.rides.trip;
  for(let i=0;i<1600 && trip.phase==='approaching';i++){host.sim.step({},.05);host.rides.update();}
  assert.equal(trip.phase,'waiting');
  board(host,guest,trip.car);
  assert.equal(guest.interaction.open,false);assert.equal(guest.rides.whereTo,null);
  await assert.rejects(()=>guest.rides.quote({x:120,z:8}),/driver/);
  const seat=guest.sim.player.onlineRide.seat;
  host.sim.onlineSeats=()=>[[seat.side,seat.along]];
  Object.assign(host.sim.player,{x:trip.car.x,z:trip.car.z-1.7,y:trip.car.y});
  assert.ok(host.rides.board());assert.notDeepEqual(trip.car.passengerSeat,seat);
  share(host,guest);assert.equal(guest.rides.whereTo,null);
  host.talk.receive(trip.key,{x:55,z:8,name:'New stop'},'Guest');host.talk.tick();
  assert.equal(trip.destination,destination);assert.equal(host.interaction.open,false);
  guest.sim.interact();assert.equal(trip.phase,'traveling');
});
test('a pending fare cannot be swapped underneath confirmation or charged after leaving',async()=>{
  const host=streetGame(),car=hail(host),key=host.rides.trip.key;
  host.interaction.choose(0);await turn();
  host.talk.receive(key,{name:'Another stop',x:75,z:8},'Third rider');host.talk.tick();
  assert.ok(host.interaction.rows[0].name.includes(destination.name));
  host.rides.stopEarly();host.talk.tick();
  assert.equal(host.interaction.open,false);assert.equal(host.sim.cash,65);assert.equal(host.charged,0);
  assert.equal(car.hired,false);
  assert.ok(!validCabPoint([123,123,'Bad\nroute']));
  assert.ok(!validCabRow(['bad','choosing',999,30,'']));
});

test('a simultaneous street hail yields to one payer and releases a pending fare hold',async()=>{
  const a=streetGame(),b=streetGame();
  const car=hail(a),copy=hail(b);
  assert.equal(car.id,copy.id);
  b.interaction.choose(0);await turn();b.interaction.choose(0);
  assert.ok(b.sim.rideHoldCents>0);
  assert.ok(!b.rides.yieldCab('unknown'));
  assert.ok(b.rides.yieldCab(car.id));
  assert.equal(b.sim.rideHoldCents,0);assert.equal(b.sim.cash,65);
  assert.ok(b.sim.player.onlineRide && !copy.ownRide);
  share(a,b);assert.equal(b.rides.guest.key,a.rides.trip.key);
  assert.equal(b.rides.trip,null);
  assert.equal(b.rides.yieldCab(car.id),false);
});

test('gunfire from this fare ends the ride once after braking, and an incapacitated driver cannot rejoin traffic',async()=>{
  for(const hurt of [false,true]){
    const g=streetGame(),car=hail(g),{sim,rides,interaction,talk}=g;
    interaction.choose(0);await turn();interaction.choose(0);
    const frame=()=>{sim.step({},.05);rides.update();};
    for(let i=0;i<60;i++)frame();
    assert.ok(car.speed>1 && sim.rideHoldCents>0);
    talk.passengerFired('another-cab');
    assert.ok(!rides.trip.stopping);
    const before=car.x;
    if(hurt)assert.equal(sim.shootDriver(car,'head'),'dead');
    g.spoken=null;
    talk.passengerFired(car.id);
    if(hurt)assert.equal(g.spoken,null);
    else{
      assert.equal(g.spoken.driver,rides.trip.driver);
      assert.equal(rides.trip.stopping,true);
      assert.equal(rides.passengerFired(car.id),null);
      rides.toggleHurry();assert.ok(!car.rideHurry);
    }
    frame();
    assert.equal(sim.player.mode,'passenger','the ride does not stop instantly');
    for(let i=0;i<225 && rides.trip;i++)frame();
    assert.ok(car.x>before+.2 && car.x<destination.x-50);
    assert.equal(sim.player.mode,'walk');
    assert.equal(rides.trip,null);assert.equal(g.charged,0);
    assert.equal(sim.rideHoldCents,0);assert.equal(sim.cash,65);
    assert.equal(car.hired,false);
    if(hurt){
      assert.equal(car._edge,null);
      assert.ok(car.parked && car.slumped.dead);
    }else assert.ok(car._edge);
  }
});
