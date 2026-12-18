import test from 'node:test';
import assert from 'node:assert/strict';
import {carTop} from '../dist/player-moves.js';
import {handStrikes,closeStrikes,movingStrikes,meleeMoves} from '../dist/melee-moves.js';
import {Simulation} from '../dist/simulation.js';
import {motorist,phoneGlance} from '../dist/motorists.js';
import {hasDriver,driverSeated} from '../dist/vehicle-damage.js';
import {createCrowd,dress,seeded} from '../dist/crowd.js';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {populateShop,inviteCustomer} from '../dist/shop-life.js';
import {ShopDoor} from '../dist/room.js';

function street() {
  const road={id:'road',name:'ST',points:[[0,-160],[0,160]],width:9,oneway:'yes',kind:'residential',roadwayType:1,fromLevel:13,toLevel:13};
  const sim=new Simulation({bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},roads:[road],buildings:[],spawn:{x:22,z:2,angle:0}});
  const edge=sim._graph.edges[0], car=sim._makeCar('shopper','sedan',sim._lanePoint(edge,.45),edge.angle,edge);
  car.y=0; sim.cars=[car];return {sim,car};
}

test('phone exposure has the survey duty cycle and stays stable across render rates',()=>{
  let holding=0, observed=0, phoneUsers=0;
  for(let id=0;id<1000;id++) {
    const car={id}, profile=motorist(car);
    if(profile.usesPhone) phoneUsers++;
    for(let frame=0;frame<100;frame++) {
      if(phoneGlance(car,frame*profile.period/100)>=0) holding++;
      observed++;
    }
    assert.deepEqual(profile,motorist({id}));
  }
  assert.ok(phoneUsers>450 && phoneUsers<550);
  assert.ok(Math.abs(holding/observed-.03)<.003);
});

test('an ordinary unarmed attack chooses a car kick, a low kick, or a punch',()=>{
  const {sim,car}=street();
  Object.assign(sim.player,{x:car.x+1.25,z:car.z,y:0,angle:-Math.PI/2});
  assert.ok(sim.fight());
  assert.equal(sim.player.move.kind,'kick');
  for(let i=0;i<20;i++) sim.step({},1/60);
  const hit=sim.moveEvents.find(e=>e.kind==='kick');
  assert.equal(hit.vehicleId,car.id);
  assert.ok(sim.strikeVehicle(hit,5));
  sim.player.move=null;
  sim.player.angle=Math.PI/2;
  assert.ok(sim.fight({state:'down'})); assert.equal(sim.player.move.kind,'lowKick');
  sim.player.move=null;
  assert.ok(sim.fight()); assert.ok(sim.player.swing>0);
});

test('both attack buttons stomp the supporting car, including as it moves',()=>{
  const {sim,car}=street(); sim.moves=true; car.parked=true;
  Object.assign(sim.player,{x:car.x,z:car.z,y:carTop(car,car.x,car.z),standing:{id:car.id,x:car.x,z:car.z,angle:car.angle}});
  for(const [button,clip] of [['fight','stompRight'],['kick','stompLeft']]) {
    assert.ok(sim[button]()); assert.equal(sim.player.move.clip,clip);
    car.x+=.5;
    while(sim.player.move) sim.step({},1/60);
    const hits=sim.moveEvents.splice(0).filter(e=>e.kind==='kick');
    assert.equal(hits.length,1); assert.equal(hits[0].vehicleId,car.id);
    assert.ok(Math.abs(hits[0].x-car.x)<.01);
    assert.ok(sim.strikeVehicle(hits[0],5)); assert.ok(car.bodyRock.heave<0);
    assert.equal(sim.strikeVehicle({...hits[0],vehicleId:'other'},5),false);
  }
});

test('hand strikes each land once at their own contact frame',()=>{
  const {sim}=street();
  for(const [sequence,speed,gap] of [[handStrikes,0,1.5],[closeStrikes,0,.85],[movingStrikes,2.5,1.5]]) for(const clip of sequence) {
    sim.player.speed=speed;
    assert.ok(sim.fight({x:sim.player.x,z:sim.player.z+gap},'light')); assert.equal(sim.player.swingClip,clip);
    let elapsed=0, hits=0, swing;
    while(sim.player.swing>0) {
      sim.step({},1/60); elapsed+=1/60;
      for(const event of sim.moveEvents.splice(0)) if(event.kind==='swing'){
        assert.equal(swing,undefined);
        swing=elapsed;
      }else if(event.kind==='punch') {
        assert.ok(elapsed-swing>=.05 && elapsed-swing<=.12);
        assert.equal(event.clip,clip);assert.ok(Math.abs(elapsed-meleeMoves[clip].contact)<=1/60+.0001);hits++;
      }
    }
    assert.equal(hits,1);
  }
});

test('an assisted strike respects a thin wall, a target leaving reach, and the approach budget',()=>{
  function swing(mode,hz) {
    const {sim}=street(), p=sim.player;
    const start=p.z, target={x:p.x,z:start+1.14,y:p.y};
    if (mode==='wall') {
      const blocked=sim.isBlocked.bind(sim);
      sim.isBlocked=(x,z,r,options)=>Math.abs(z-(start+.59))<.03+r || blocked(x,z,r,options);
    }
    assert.ok(sim.fight(target));const attack=sim.meleeAction;
    while(!attack.committed) {
      if (mode==='escape' && sim.elapsed-attack.started>.05) target.z=start+2.5;
      sim.step({},1/hz);
    }
    assert.ok(p.z-start<=.481 && p.z>=start);
    return {distance:p.z-start,point:attack.point};
  }
  for (const hz of [24,60,120]) {
    assert.equal(swing('wall',hz).point,null);
    assert.equal(swing('escape',hz).point,null);
    assert.ok(swing('clear',hz).point);
  }
  assert.ok(Math.abs(swing('clear',24).distance-swing('clear',120).distance)<.005);
});

test('an impatient blocked driver honks with a cooldown and only confronts after repeated strikes',()=>{
  const {sim,car}=street(); Object.assign(motorist(car),{honks:true,patience:5,confronts:true});
  Object.assign(sim.player,{x:car.x,z:car.z+3.7,y:0});
  // A double-parked vehicle on each side takes away the passing gap.
  for(const side of [-1,1])sim.cars.push({...car,id:'kerb'+side,parked:true,_edge:null,x:car.x+side*3.3,z:car.z+3.7,speed:0});
  for(let i=0;i<12*60;i++)sim.step({},1/60);
  assert.equal(sim.moveEvents.filter(e=>e.kind==='driverHorn').length,1);
  assert.equal(car.speed,0);
  assert.equal(car.driverEjected,undefined);
  const hit={x:car.x+1.25,z:car.z,angle:-Math.PI/2};
  assert.ok(sim.strikeVehicle(hit,3));assert.ok(!car.driverEjected);
  assert.ok(sim.strikeVehicle(hit,3));assert.ok(car.parked && car.driverEjected);
  sim.strikeVehicle(hit,3);
  assert.equal(sim.moveEvents.filter(e=>e.kind==='driverConfronts').length,1);
});

test('an impatient driver warns before a pass, a quiet driver steers around without honking',()=>{
  for(const honks of [false,true]){
    const {sim,car}=street();
    Object.assign(motorist(car),{honks,patience:5,confronts:true});
    const z=car.z+3.7;
    Object.assign(sim.player,{x:car.x,z,y:0});
    let reverse=false;
    for(let i=0;i<12*60;i++){
      sim.step({},1/60);
      reverse||=car.speed<-.1;
      if(Math.abs(car.z-z)<1)assert.ok(Math.abs(car.x-sim.player.x)>1.2);
    }
    assert.ok(reverse && car.z>z+5 && !car._bypass);
    assert.equal(sim.moveEvents.filter(e=>e.kind==='driverHorn').length,Number(honks));
    assert.equal(sim.health,100);
  }
});

test('one driver parks at a free curb, visits the coffee shop, reboards and drives on',()=>{
  const {sim,car}=street();
  motorist(car).shops=true;
  const space={id:'curb',x:car.x-3,z:6,angle:0};
  const shop={id:'coffee',x:space.x-5,z:6,nx:1,nz:0,y:0};
  const front={...shop,tx:0,tz:1,width:7,place:{id:'coffee',kind:'coffee',name:'Coffee',x:shop.x,z:6}};
  const plan=planRoom(front,(x,z)=>x<shop.x && x>shop.x-12);
  const group=buildRoom(plan),view={plan,group,floor:0,door:new ShopDoor(),actors:[],occupied:new Set()};populateShop(view);
  const crowd=createCrowd({life:{crowding:()=>0,wardrobe:()=>({casual:1})}});
  const look=dress('office',seeded(5)), phases=new Set(),walks=[];let sales=0;
  try {
    for(let i=0;i<4500;i++) {
      if(i%20===0)crowd.updateShoppingDrivers(sim,[space],[shop],()=>look);
      sim.step({},.05); view.door.step(.05);
      inviteCustomer(view,crowd.people,sim.elapsed,()=>sales++);
      crowd.update(.05,{walks,focus:sim.player,player:sim.player,time:sim.elapsed,cars:sim.cars});
      if(car.errand)phases.add(car.errand.phase);
      if(car.finishedErrand && !car.errand && car.z>space.z+8)break;
    }
    assert.deepEqual([...phases],['approach','parked','walking','waiting','visiting','returning','boarded']);
    assert.ok(sales>0 && car.speed>1 && car.z>space.z+8);
    assert.equal(crowd.people.length,0);
  } finally {crowd.dispose();group.userData.dispose();}
});

test('a sudden cut-in during a phone glance can cause a physical rear-end collision',()=>{
  function cutIn(phoneOffset) {
    const {sim,car}=street();
    Object.assign(motorist(car),{phoneOffset,period:100,usesPhone:true});
    car._cruise=car.speed=8;
    sim.step({},1/60);
    const lead=sim._makeCar('lead','sedan',{x:car.x,z:car.z+7.8},car.angle,car._edge);
    lead.y=0; lead.speed=lead._cruise=0;
    sim.cars.push(lead);
    let collided=false;
    sim.onVehicleContact=(kind,source,target,speed)=>{
      if(kind==='crash' && source===car && target===lead && speed>0) collided=true;
    };
    for(let i=0;i<45 && !collided;i++) sim.step({},1/60);
    return collided;
  }
  assert.equal(cutIn(50),false);
  assert.equal(cutIn(0),true);
});

test('driver patience controls the horn gesture and a sustained obstruction escalates it',()=>{
  const {sim,car}=street(), driver=motorist(car);
  sim.player.x=car.x;sim.player.z=car.z;
  function honk(patience,waiting){
    Object.assign(driver,{confronts:false,patience});car.blockedForHorn=waiting;
    sim.elapsed+=25;sim._driverHorn(car);return sim.moveEvents.at(-1).gesture;
  }
  assert.equal(honk(12,12),'courteous');assert.equal(honk(9,9),'ordinary');
  assert.equal(honk(6,6),'impatient');assert.equal(honk(6,22),'insistent');assert.equal(honk(12,32),'ordinary');
});

test('drivers do not drive into gunfire: they stop short of it and get down, and the ones past it get clear',()=>{
  const run=(startAt,shotAt,seconds=7)=>{
    const {sim,car}=street(), edge=sim._graph.edges[0], at=sim._lanePoint(edge,startAt);
    Object.assign(car,{x:at.x,z:at.z,speed:8});
    // Let it settle at its cruise first.
    for(let i=0;i<120;i++)sim.step({},1/60);
    const cruise=car.speed, from={x:car.x,z:car.z};
    const shot=sim._lanePoint(edge,shotAt);
    if(shotAt!=null)sim.noteGunfire(shot.x+4,shot.z,0);
    let slowest=Infinity,fastest=0,ducked=0;
    for(let i=0;i<seconds*60;i++){
      sim.step({},1/60);
      slowest=Math.min(slowest,car.speed);fastest=Math.max(fastest,car.speed);ducked=Math.max(ducked,car.duck||0);
    }
    return {sim,car,cruise,slowest,fastest,ducked,travelled:Math.hypot(car.x-from.x,car.z-from.z),gap:shotAt==null?Infinity:Math.hypot(car.x-shot.x-4,car.z-shot.z)};
  };
  const calm=run(.3,null);
  assert.ok(calm.cruise>4 && calm.slowest>calm.cruise*.8 && calm.ducked===0);
  // Shots forty metres up the road: the driver brakes to a stop well short of them, and is down behind the wheel.
  const edge=street().sim._graph.edges[0];
  const ahead=run(.3,.3+calm.cruise*2/edge.length+40/edge.length);
  assert.ok(ahead.slowest<.3,'stopped: '+ahead.slowest.toFixed(2)+' m/s');
  assert.ok(ahead.gap>10 && ahead.gap<28,'short of it by '+ahead.gap.toFixed(1)+' m');
  assert.ok(ahead.travelled<calm.travelled*.75 && ahead.ducked>.95);
  // Shots just behind: on they go, faster than before, heads down.
  const behind=run(.5,.5+calm.cruise*2/edge.length-12/edge.length,4);
  assert.ok(behind.fastest>behind.cruise*1.1,'from '+behind.cruise.toFixed(1)+' to '+behind.fastest.toFixed(1)+' m/s');
  assert.ok(behind.ducked>.95 && behind.slowest>behind.cruise*.8);
  // Ten quiet seconds later the street is moving again and the driver has sat up.
  for(let i=0;i<60*14;i++)ahead.sim.step({},1/60);
  assert.ok(ahead.car.speed>calm.cruise*.6 && ahead.car.duck<.05);
});

test('a driver shot at the wheel stays in the seat: dead over the horn, hurt and slumped, or off with their head down',()=>{
  const moving=()=>{
    const {sim,car}=street();
    Object.assign(car,{speed:8});
    for(let i=0;i<120;i++)sim.step({},1/60);
    return {sim,car};
  };
  const events=(sim,kind)=>sim.moveEvents.filter(event=>event.kind===kind);
  {
    // Through the chest, and it kills: chance and luck are both low.
    const {sim,car}=moving(), from={x:car.x,z:car.z}, speed=car.speed;
    assert.ok(hasDriver(car) && driverSeated(car) && speed>4);
    assert.equal(sim.shootDriver(car,'torso','chest',.1,.1),'dead');
    assert.equal(car.slumped.dead,true);assert.equal(car.slumped.forward,true);
    // Nobody is driving it, and somebody is still in the seat to be seen there.
    assert.equal(hasDriver(car),false);assert.equal(driverSeated(car),true);
    assert.equal(car.driverEjected,undefined,'no door opens and nobody is put on the street');
    assert.equal(sim.unseatShotDriver(car),null);
    // It runs on with nobody steering it, and comes to rest.
    let horns=0;
    for(let i=0;i<60*12;i++){sim.moveEvents.length=0;sim.step({},1/60);horns+=events(sim,'driverHorn').filter(e=>e.gesture==='leaning').length;}
    const rolled=Math.hypot(car.x-from.x,car.z-from.z);
    assert.ok(rolled>3 && rolled<speed*6,'rolled on '+rolled.toFixed(1)+' m');
    assert.ok(Math.abs(car.speed)<.2 && car.parked);
    assert.ok(horns>=2,'their weight is on the horn: '+horns);
    assert.equal(car.slumped.dead,true,'and they are still there');
    // Hit again where they sit, they are dead still.
    assert.equal(sim.shootDriver(car,'head'),'dead');
    // Opening that door is pulling a body out of it.
    const body=sim.clearSlumped(car);
    assert.equal(body.dead,true);assert.equal(car.slumped,null);
    assert.equal(body.wound.marks,1);
    assert.equal(car.driverWound,null);
    assert.equal(car.driverWounds,0);
  }
  {
    // A round in the belly that does not kill: slumped in the seat, alive, back and to one side.
    const {sim,car}=moving();
    assert.equal(sim.shootDriver(car,'torso','gut',.95,.5),'slumped');
    assert.equal(car.slumped.dead,false);assert.equal(car.slumped.forward,false);assert.equal(car.slumped.horn,null);
    assert.equal(hasDriver(car),false);assert.equal(driverSeated(car),true);
    // When the car has stopped and they can, they get the door open and themselves out, and the wound goes with them.
    let out=null;
    for(let i=0;i<60*20 && !out;i++){sim.moveEvents.length=0;sim.step({},1/60);out=events(sim,'driverCrawlsOut')[0]||null;}
    assert.ok(out,'they got out');
    assert.equal(out.wound.region,'gut');assert.equal(out.car,car);
    assert.equal(car.slumped,null);assert.equal(car.driverEjected,true);assert.equal(driverSeated(car),false);
    assert.ok(Math.hypot(out.x-car.x,out.z-car.z)>1.2,'beside the car, not in it');
  }
  {
    // A second round finishes somebody who was only hurt.
    const {sim,car}=moving();
    assert.equal(sim.shootDriver(car,'torso','gut',.95,.5),'slumped');
    assert.equal(sim.shootDriver(car,'head'),'dead');
    assert.equal(car.slumped.dead,true);assert.equal(car.slumped.gets,null,'nobody gets out now');
    assert.equal(car.driverWound,car.slumped.wound);
    assert.equal(car.driverWound.marks,3+32*2);
    assert.equal(car.driverWounds,2);
  }
  {
    // In the arm: they keep the wheel, get their head down and go.
    const {sim,car}=moving(), cruise=car.speed;
    assert.equal(sim.shootDriver(car,'arms','arm_l',.5,.5),'fled');
    assert.equal(car.slumped,undefined);assert.equal(hasDriver(car),true);
    assert.equal(car.driverWound.part,'arm_l');assert.equal(car.driverWounds,1);
    let fastest=0,ducked=0;
    for(let i=0;i<60*5;i++){sim.step({},1/60);fastest=Math.max(fastest,car.speed);ducked=Math.max(ducked,car.duck||0);}
    assert.ok(fastest>cruise*1.25,'faster than before: '+fastest.toFixed(1)+' against '+cruise.toFixed(1));
    assert.ok(ducked>.95);
    const exiting=sim.clearSlumped(car);
    assert.equal(exiting.wound.part,'arm_l');
    assert.equal(car.driverWound,null);
    assert.equal(car.driverTrauma,0);
  }
  {
    // Nobody in the seat, or the player's own car: nothing to hit.
    const {sim,car}=street();
    car.driverEjected=true;
    assert.equal(sim.shootDriver(car,'head'),null);
  }
});

test('a driver with a gun on them drives for it, sits with their hands up, or gets out and runs',()=>{
  // Three drivers, one of each kind when standing: which they are goes with the driver, not the moment.
  const kindOf=id=>{const own=(motorist({id}).phoneOffset*7.31)%1;return own<.45?'surrender':own<.75?'bail':'flee';};
  const ids={};
  for(let i=0;i<400 && Object.keys(ids).length<3;i++)ids[kindOf('driver-'+i)]??='driver-'+i;
  assert.deepEqual(Object.keys(ids).sort(),['bail','flee','surrender']);
  const events=(sim,kind)=>sim.moveEvents.filter(event=>event.kind===kind);
  const standing=id=>{
    const {sim,car}=street();
    Object.assign(car,{id,speed:0,motorist:null});
    return {sim,car};
  };
  const hold=(sim,car,seconds,aimed=true)=>{
    let out=null,handsUp=0,fastest=0;
    for(let i=0;i<seconds*60;i++){
      if(aimed)sim.threatenDriver(car);
      // Held at a light for the test: something in the way that is not the gun.
      sim.moveEvents.length=0;sim.step({},1/60);
      out||=events(sim,'driverBails')[0]||null;handsUp=Math.max(handsUp,car.handsUp||0);fastest=Math.max(fastest,car.speed);
    }
    return {out,handsUp,fastest};
  };
  {
    // Hands up: nothing for the first moment, then off the wheel, and the car stays where it is.
    const {sim,car}=standing(ids.surrender), from={x:car.x,z:car.z};
    assert.equal(sim.threatenDriver(car),null,'it takes a moment to take in');
    const held=hold(sim,car,3);
    assert.equal(car.threat.kind,'surrender');assert.ok(held.handsUp>.95);
    assert.ok(Math.hypot(car.x-from.x,car.z-from.z)<.6 && car.speed<.2,'sitting still');
    assert.equal(held.out,null);assert.ok(hasDriver(car));
    // The gun comes off them: a couple of seconds, the hands come down, and they are gone, faster than they would drive.
    const after=hold(sim,car,8,false);
    assert.equal(car.threat,null);assert.ok((car.handsUp||0)<.05);
    assert.ok(after.fastest>car._cruise*1.2,'drove off at '+after.fastest.toFixed(1)+' against a cruise of '+car._cruise.toFixed(1));
  }
  {
    // Out of the door: the car is left standing with it open, and the driver is on the street beside it.
    const {sim,car}=standing(ids.bail);
    const held=hold(sim,car,3);
    assert.ok(held.out,'they got out');
    assert.equal(held.out.car,car);assert.ok(Math.hypot(held.out.x-car.x,held.out.z-car.z)>1.2);
    assert.equal(car.driverEjected,true);assert.equal(car.doorSide,1);assert.equal(hasDriver(car),false);assert.equal(car.threat,null);
  }
  {
    // Standing, and they go for it anyway: head down, foot down.
    const {sim,car}=standing(ids.flee);
    const held=hold(sim,car,5);
    assert.equal(held.out,null);assert.ok(held.handsUp<.05);
    assert.ok(held.fastest>car._cruise*1.2 && car.duck>.9);
  }
  {
    // Already moving, nearly everybody drives for it: the driver who would have got out at a light does not at speed.
    const {sim,car}=street();
    Object.assign(car,{id:ids.bail,speed:8,motorist:null});
    for(let i=0;i<60;i++)sim.step({},1/60);
    const held=hold(sim,car,3);
    assert.equal(held.out,null);
    assert.ok(car.threat?.kind==='flee' || car.threat?.kind==='surrender');
  }
  {
    // Somebody already shot at the wheel, a patrol car and the player's own car are nobody to threaten.
    const {sim,car}=street();
    sim.shootDriver(car,'head');
    assert.equal(sim.threatenDriver(car),null);
    const other=street();
    other.car.controlled=true;
    assert.equal(other.sim.threatenDriver(other.car),null);
  }
});

test('run into by the player, the quick-tempered pull up and get out, and afterwards walk back and drive on',()=>{
  const temper=id=>{const driver=motorist({id});return driver.confronts || driver.patience<7.2;};
  const ids={};
  for(let i=0;i<200 && Object.keys(ids).length<2;i++)ids[temper('bump-'+i)?'angry':'calm']??='bump-'+i;
  const events=(sim,kind)=>sim.moveEvents.filter(event=>event.kind===kind);
  const bumped=id=>{
    const {sim,car}=street();
    Object.assign(car,{id,speed:6,motorist:null});
    for(let i=0;i<90;i++)sim.step({},1/60);
    assert.equal(sim.angryDriver(car),id===ids.angry);
    // The player has pulled up right behind them after the knock.
    Object.assign(sim.player,{x:car.x,z:car.z-7,speed:0,velocityX:0,velocityZ:0});
    sim._bumped(car,3);
    return {sim,car};
  };
  {
    const {sim,car}=bumped(ids.angry);
    assert.equal(car.bumped.angry,true);
    let out=null;
    for(let i=0;i<60*8 && !out;i++){sim.moveEvents.length=0;sim.step({},1/60);out=events(sim,'driverConfronts')[0]||null;}
    assert.ok(out,'they got out to have it out');
    assert.equal(out.returns,true);assert.equal(out.car,car);
    assert.ok(Math.abs(car.speed)<.8 && car.driverEjected && car.parked && !hasDriver(car));
    // Said, they are back at the wheel and off.
    assert.equal(sim.reseatDriver(car),true);
    assert.ok(hasDriver(car) && !car.driverEjected && car._edge);
    const from={x:car.x,z:car.z};
    for(let i=0;i<60*6;i++)sim.step({},1/60);
    assert.ok(Math.hypot(car.x-from.x,car.z-from.z)>8,'drives on');
    // Nobody gets back into a car somebody else has taken, or one with nobody missing from it.
    assert.equal(sim.reseatDriver(car),false);
  }
  {
    // Anybody else sounds the horn and keeps going.
    const {sim,car}=bumped(ids.calm), from={x:car.x,z:car.z};
    assert.equal(car.bumped.angry,false);
    let out=null;
    for(let i=0;i<60*6;i++){sim.moveEvents.length=0;sim.step({},1/60);out||=events(sim,'driverConfronts')[0]||null;}
    assert.equal(out,null);assert.ok(hasDriver(car));
    assert.ok(Math.hypot(car.x-from.x,car.z-from.z)>15,'kept going');
  }
  {
    // The angry one who is not followed gives it up after a few seconds and drives on.
    const {sim,car}=bumped(ids.angry);
    Object.assign(sim.player,{x:car.x+80,z:car.z});
    const from={x:car.x,z:car.z};
    let out=null;
    for(let i=0;i<60*14;i++){sim.moveEvents.length=0;sim.step({},1/60);out||=events(sim,'driverConfronts')[0]||null;}
    assert.equal(out,null);assert.ok(Math.hypot(car.x-from.x,car.z-from.z)>15);
  }
});

test('only a planted strike carries forward speed, weight transfer and a local contact hold',async()=>{
  const {closingSpeed,transfer,recoveryAge}=await import('../dist/melee-moves.js');
  const a={x:2,z:1,speed:6,velocityX:6,velocityZ:0},b={x:2,z:2};
  assert.equal(closingSpeed(a,b),0);
  a.velocityZ=-6;
  assert.ok(closingSpeed(a,b)<0);
  a.velocityZ=6;
  assert.equal(closingSpeed(a,b),6);
  const hit={clip:'jab',profile:{step:.355,limb:'hand'},timing:meleeMoves.jab};
  const weight=transfer(hit,b);
  hit.stepped=.355;
  assert.ok(transfer(hit,b)>weight);
  const heavy={...hit,clip:'cross',heavy:true};
  assert.ok(transfer(heavy,b)>weight);
  assert.ok(transfer(heavy,{look:{height:1.92,build:1.1}})<transfer(heavy,b));
  assert.equal(recoveryAge(hit,.155),.155);
  hit.landed=true;
  assert.equal(recoveryAge(hit,.155),meleeMoves.jab.contact);
  assert.equal(recoveryAge(hit,.34),.34);
  let previous=0;
  for(let i=0;i<=340;i++){
    const t=recoveryAge(hit,i/1000);
    assert.ok(t>=previous && t<=i/1000+.00001);
    previous=t;
  }
});
