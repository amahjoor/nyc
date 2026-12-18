import test from 'node:test';
import assert from 'node:assert/strict';
import {drivingCity} from './fixtures/parked-cab.js';
import {createOnlineCity} from '../dist/online-city.js';
import {packCar,validCar,packDoor,validDoor,validScene,unpackActor} from '../dist/shared-scene.js';
import {remoteDoors} from '../dist/online-doors.js';
import {DOOR_SWING} from '../dist/door-hardware.js';
import {createCar,updateCarVisuals} from '../dist/world.js';
import {designFor} from '../dist/vehicle-designs.js';
import {generateVehicle} from '../dist/vehicle-generator.js';
import {capturePose} from '../dist/online-avatar.js';
import {Bone,Euler,Group} from '../dist/vendor/three.module.min.js';

test('the same seated pose faces forward around a full turn, even on a slope',()=>{
  const mesh=new Group(),pelvis=new Bone();
  const body={mesh,bones:[pelvis],rig:{index:new Map([['pelvis',0]])}};
  const pose=new Euler(0,0,0,'YXZ');
  for(let deg=-180;deg<=180;deg+=10){
    const angle=deg*Math.PI/180;
    for(const turn of [0,-.28,.15]){
      // seatPlayer copies a world quaternion, which changes all three Euler angles.
      mesh.quaternion.setFromEuler(pose.set(.08,angle+turn,-.05));
      const row=capturePose(body,{x:0,y:0,z:0,angle});
      assert.ok(Math.abs(row[3]-turn)<1e-6,`heading ${deg}°, sent offset ${row[3]}`);
    }
  }
});

function street(extras=[]){
  const sim=drivingCity({bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},
    roads:[],buildings:[],spawn:{x:0,z:0,angle:0},missionPoints:[]});
  const car=sim.ownedCab;
  sim.cars=[car];
  sim.moves=true;
  const city=createOnlineCity(sim,null,{},()=>extras,()=>{},()=>({policeScene:{captureEquipment:()=>[]}}),()=>{});
  return {city,sim,car,p:sim.player};
}

const streetFrame=car=>({cars:[packCar(car)],actors:[],props:[],doors:[],glass:[]});

test('remote door motion follows the right panel without moving or taking over the car',()=>{
  const {sim,car,p}=street(), remote=remoteDoors();
  const mesh=createCar({model:generateVehicle(designFor('Toyota','RAV4',2021,'suv'))});
  const {doors:[left,right]}=mesh.userData.detail;
  const other={...car,doorOpen:.4,doorSide:1,controlled:true};
  const before=packCar(other);
  Object.assign(p,{x:car.x-1.5,z:car.z});
  assert.equal(packDoor(sim),null);
  assert.ok(sim.interact(car));
  for(let i=0;i<39;i++)sim.step({},1/60);
  const pose=packDoor(sim);
  assert.ok(validDoor(pose) && pose[1]===-1 && pose[2]>.6);
  for(const bad of [null,[car.id,0,.5],[car.id,1,1.1],[car.id,-1,-1],['',1,1],[car.id,1,NaN]])assert.ok(!validDoor(bad));
  remote.reach(other,{...p,x:car.x+8},pose);
  remote.reach(other,{...p,y:car.y+6},pose);
  assert.ok(!other.peerDoors);
  for(let i=0;i<12;i++){
    remote.reach(other,p,pose);
    remote.step(1/60);
    updateCarVisuals(mesh,other,1/60);
    assert.equal(left.rotation.y,-.4*DOOR_SWING);
    if(!i)assert.ok(right.rotation.y>0 && right.rotation.y<pose[2]*DOOR_SWING);
  }
  assert.ok(right.rotation.y>.6);
  assert.deepEqual(packCar(other),before);
  for(let i=0;i<24;i++)remote.step(1/60);
  updateCarVisuals(mesh,other,1/60);
  assert.equal(right.rotation.y,0);
  assert.ok(!other.peerDoors);
  remote.reach(other,p,pose);
  remote.clear();
  assert.ok(!other.peerDoors);
});

test('the passenger and the host agree which rear door opens, including two hands on the same side',()=>{
  const {sim,car,p}=street(), remote=remoteDoors(),guest=street();
  const mesh=createCar({model:generateVehicle(designFor('Toyota','Camry',2023,'sedan'))});
  const {doors,rearDoors}=mesh.userData.detail;
  Object.assign(car,{doorSide:-1,doorRear:true,doorOpen:.75});
  Object.assign(p,{move:{car:car.id,access:{}},x:car.x-1.5,z:car.z-.84});
  const pose=packDoor(sim);
  assert.ok(validDoor(pose) && pose[1]===-2);
  assert.ok(!validDoor([car.id,-3,.7]));
  guest.city.drivers([packCar(car)]);
  assert.equal(guest.car.doorSide,-1);
  assert.ok(guest.car.doorRear);
  Object.assign(guest.car,{doorRear:false,doorSide:-1,doorOpen:.38});
  remote.reach(guest.car,p,pose);
  remote.step(.25);
  updateCarVisuals(mesh,guest.car,.25);
  assert.equal(doors[1].rotation.y,.38*DOOR_SWING);
  assert.ok(rearDoors[1].rotation.y>.73*DOOR_SWING);
  assert.equal(rearDoors[0].rotation.y,0);
  remote.step(.5);
  updateCarVisuals(mesh,guest.car,.5);
  assert.ok(!guest.car.peerDoors);
  assert.equal(rearDoors[1].rotation.y,0);
  assert.equal(doors[1].rotation.y,.38*DOOR_SWING);
});

test('traffic carries its own driver between street reports and across a change of car order',()=>{
  const cast=[],host=street(cast),guest=street();
  const motorist={x:0,y:0,z:3.8,look:{height:1.76},member:14,clip:'drive',sitting:true,driverCar:host.car,wounds:2};
  const walker={x:1,y:0,z:1,look:{height:1.8},member:8,clip:'walk'};
  cast.push(motorist,walker);
  Object.assign(host.car,{parked:false,speed:14});
  const other={...host.car,id:'other',z:1};
  host.sim.cars.push(other);
  const frame=host.city.capture();
  assert.ok(validScene(frame));
  assert.equal(unpackActor(frame.actors[1]).driverIndex,1);
  guest.city.receive(frame);
  const driver=guest.car.onlineMotorist;
  assert.equal(driver.member,14);
  assert.equal(driver.wounds,2);
  assert.deepEqual(guest.city.actors.map(actor=>actor.member),[8]);
  assert.ok(!guest.city.car('other').onlineMotorist);
  const mesh=createCar({model:generateVehicle(designFor('Toyota','Camry',2023,'sedan'))});
  const {driver:anchor}=mesh.userData.detail;
  updateCarVisuals(mesh,guest.car,0);
  assert.ok(anchor.visible);
  const from=anchor.getWorldPosition(mesh.position.clone());
  guest.city.advance(.2);
  updateCarVisuals(mesh,guest.car,.2);
  assert.ok(Math.abs(anchor.getWorldPosition(from.clone()).z-from.z-2.8)<.01);
  other.z=44;
  guest.city.receive(host.city.capture());
  assert.equal(guest.car.onlineMotorist,driver);
  cast.shift();
  guest.city.receive(host.city.capture());
  assert.equal(guest.car.onlineMotorist,undefined);
  cast.unshift(motorist);
  guest.city.receive(host.city.capture());
  guest.city.release();
  assert.equal(guest.car.onlineMotorist,undefined);
  const orphan=structuredClone(frame);
  orphan.cars.pop();
  assert.equal(validScene(orphan),false);
  host.car.personalId='local';
  assert.equal(host.city.capture().actors.length,1);
});

test('a friend opens the front passenger door and settles into the seat without taking the wheel',()=>{
  const mesh=createCar({model:generateVehicle(designFor('Honda','Civic',2016,'sedan'))});
  const detail=mesh.userData.detail;
  for(const fps of [15,60,120]){
    const {city,sim,p,car}=street();
    sim.carDetail=()=>detail;
    const row=packCar(car);
    city.drivers([row]);
    Object.assign(p,{x:car.x-1.55,z:car.z});
    assert.ok(sim.interact(car));
    assert.equal(p.mode,'walk');
    assert.equal(p.move.kind,'door');
    assert.equal(p.move.access.passenger,true);
    assert.equal(sim.interact(),false);
    const {access}=p.move;
    let peak=0;
    for(let i=0;p.move && i<fps*2;i++){
      sim.step({},1/fps);
      if(i%Math.round(fps/10)===0)city.drivers([row]);
      peak=Math.max(peak,car.doorOpen);
      assert.ok(!car.controlled && !car._jacked && car.onlineDriver);
    }
    assert.ok(peak>.65);
    assert.ok(Math.abs(access.motion.x+detail.driver.position.x)<.012);
    assert.ok(Math.abs(access.motion.z-detail.driver.position.z)<.012);
    assert.equal(car.doorOpen,0);
    assert.equal(p.mode,'passenger');
    assert.deepEqual(p.onlineRide.seat,{side:-1,along:0});
    assert.equal(sim.vehicle,null);
    assert.ok(!car._driven);
  }
});

test('missing a ride or losing a seat leaves a walker free on the street',()=>{
  for(const reason of ['departed','disconnected','taken','changed driver']){
    const {city,sim,car,p}=street();
    city.drivers([packCar(car)]);
    car.onlineDriverId=2;
    Object.assign(p,{x:car.x-1.55,z:car.z});
    assert.ok(sim.interact(car));
    for(let n=0;n<32;n++)sim.step({},1/60);
    assert.ok(car.doorOpen>.6);
    if(reason==='departed')car.x+=1.1;
    if(reason==='disconnected')city.drivers([]);
    if(reason==='taken')sim.onlineSeats=()=>[[-1,0]];
    if(reason==='changed driver')car.onlineDriverId=3;
    sim.step({},1/60);
    assert.equal(p.move,null);
    assert.equal(p.mode,'walk');
    assert.ok(!p.onlineRide && !car.controlled && !car.doorOpen);
  }
});

test('a passenger keeps the open door as the driver reports new positions',()=>{
  for(const speed of [0,12]){
    const {city,sim,p,car}=street();
    const closed=packCar(car);
    city.drivers([closed]);
    Object.assign(p,{x:car.x-1.55,z:car.z});
    sim.moves=false;
    assert.ok(sim.interact(car));
    assert.equal(p.mode,'passenger');
    sim.moves=true;
    const moving=packCar({...car,speed});
    city.drivers([moving]);
    assert.ok(sim.interact());
    assert.equal(p.move.kind,speed?'bail':'getOut');
    let peak=0;
    for(let i=0;p.move && i<96;i++){
      sim.step({},1/60);
      if(!p.move)break;
      const open=car.doorOpen;
      if(i%6===0)city.drivers([moving]);
      assert.equal(car.doorOpen,open);
      assert.equal(car.doorSide,-1);
      peak=Math.max(peak,open);
    }
    assert.ok(peak>.65);
    assert.equal(p.mode,'walk');
    city.drivers([closed]);
    assert.equal(car.doorOpen,0);
  }
});

test('a street update between simulation and drawing cannot shut the door on a player',()=>{
  const mesh=createCar({model:generateVehicle(designFor('Toyota','RAV4',2021,'suv'))});
  const detail=mesh.userData.detail;
  for(const side of [-1,1]){
    const {city,car,sim,p}=street();
    sim.carDetail=()=>detail;
    const closed=streetFrame(car);
    city.receive(closed);
    Object.assign(p,{x:car.x+side*1.65,z:car.z});
    for(const action of ['enter','leave']){
      assert.ok(sim.interact());
      const door=p.move.access;
      let seenOpen=false;
      for(let i=0;i<150 && p.move;i++){
        sim.step({},1/60);
        if(i%15===1)city.receive(closed);
        if(!p.move || door.motion.open<.1)continue;
        updateCarVisuals(mesh,car,0);
        const [moving,still]=door.side===1 ? detail.doors : [...detail.doors].reverse();
        assert.equal(moving.rotation.y,-door.side*door.motion.open*DOOR_SWING);
        assert.equal(still.rotation.y,0);
        seenOpen ||= door.motion.open>.65;
      }
      assert.ok(seenOpen);
      assert.equal(p.mode,action==='enter'?'drive':'walk');
      assert.equal(car.doorOpen,0);
    }
    city.receive(streetFrame({...car,doorSide:-1,doorOpen:.5}));
    assert.equal(car.doorSide,-1);
    assert.equal(car.doorOpen,.5);
  }
});

test('passengers breathe independently, hold the reported depth and escape a sinking car',()=>{
  for(const backSeat of [false,true]){
    const {city,sim,p,car}=street();
    sim.moves=false;
    const closed=packCar(car);
    city.drivers([closed]);
    if(backSeat)sim.onlineSeats=()=>[[-1,0]];
    Object.assign(p,{x:car.x-1.5,z:car.z});
    assert.ok(sim.interact(car));
    assert.equal(p.mode,'passenger');
    assert.equal(p.onlineRide.seat.along!==0,backSeat);
    sim.city.waterColumn=()=>({level:0,bed:-8,tidal:true});
    const deep={...car,y:-3.5,flood:{entered:true,dir:-1,fill:.97}};
    const row=packCar(deep);
    assert.ok(validScene({...city.capture(),cars:[row]}));
    for(let i=0;i<150;i++){
      if(!(i%6))city.drivers([row]);
      sim.step({},1/60);
      assert.equal(p.y,-3.5);
    }
    const air=p.cabinWater.air;
    assert.ok(air<.95 && air>.85);
    assert.ok(car.pitch<0 && !car.controlled);
    if(backSeat)city.drivers([]);
    assert.ok(sim.interact());
    for(let i=0;i<62;i++){
      if(!backSeat && !(i%6))city.drivers([row]);
      sim.step({},1/60);
    }
    assert.ok(p.water && !p.cabinWater && !p.onlineRide && !car.controlled);
    assert.ok(Math.abs(p.water.air-air)<.05);
    if(backSeat)assert.ok(car.y<-3.5);
    else assert.equal(car.y,-3.5);
    city.drivers([closed]);assert.equal(car.flood,null);
  }
});

test('the lobby can settle concurrent doors without moving the driver or applying stale corrections',()=>{
  const {city,sim,p,car}=street();
  city.drivers([packCar(car)]);sim.moves=false;
  car.onlineDriverId=3;
  Object.assign(p,{x:car.x-1.5,z:car.z});
  assert.ok(sim.interact(car));
  const id=String(car.id);
  city.seatChange([id,-1,0],[id,1,-.76]);
  assert.deepEqual(p.onlineRide.seat,{side:1,along:-.76});
  city.seatChange([id,-1,0],null);
  assert.equal(p.mode,'passenger');
  city.seatChange([id,1,-.76],null);
  assert.equal(p.mode,'walk');
  assert.ok(!p.onlineRide && !car.controlled && car.onlineDriver);
  assert.ok(Math.hypot(p.x-car.x,p.z-car.z)>1.5);
});

test('the full crew bitfield survives validation without widening the limits on positions or civilian cars',()=>{
  const {car}=street();
  Object.assign(car,{type:'police',parked:true,_crewOut:true,_abandoned:true,flood:{entered:true,fill:1,dir:-1}});
  const row=packCar(car);
  assert.ok(row[13] > 131072 && validCar(row));
  for(const bits of [2**18,-1,0.3,Infinity])assert.ok(!validCar(row.with(13,bits)));
  assert.ok(!validCar(row.with(2,110000)));
  assert.ok(!validCar(row.with(1,'sedan')));
});

test('after a driver leaves a sedan or police car a passenger moves across before using the controls',()=>{
  for(const type of ['sedan','police']){
    const {city,sim,p,car}=street();
    sim.moves=false;car.type=type;
    city.drivers([packCar(car)]);car.onlineDriverId=2;
    Object.assign(p,{x:car.x-1.5,z:car.z-.8});
    assert.ok(sim.interact(car));assert.equal(p.mode,'passenger');
    assert.equal(sim.takeWheel(),false);
    city.drivers([]);
    assert.equal(sim.freeWheel(),car);
    const seat=p.onlineRide.seat;
    const x=car.x,z=car.z;
    assert.ok(sim.takeWheel());
    assert.equal(p.mode,'drive');assert.equal(p.onlineRide,null);
    assert.equal(p.seatTransfer.side,seat.side);assert.equal(p.seatTransfer.along,seat.along);
    for(let i=0;i<40;i++)sim.step({forward:1},1/60);
    assert.equal(car.x,x);assert.equal(car.z,z);
    for(let i=0;i<50;i++)sim.step({forward:1},1/60);
    assert.equal(p.seatTransfer,null);
    assert.ok(Math.hypot(car.x-x,car.z-z)>.45);
    assert.equal(sim.vehicle,car);
    assert.ok(car.controlled && !car.onlineDriver);
  }
});

test('a departed taxi ends the guest ride at a door and never hands over the wheel',()=>{
  const {city,sim,p,car}=street();sim.moves=false;
  city.drivers([packCar({...car,hired:true,ownRide:true})]);
  car.onlineDriverId=3;
  Object.assign(p,{x:car.x-1.5,z:car.z-.8});
  assert.ok(sim.interact(car));assert.equal(p.mode,'passenger');
  city.drivers([]);
  assert.equal(p.mode,'walk');assert.equal(sim.freeWheel(),null);
  assert.ok(Math.hypot(p.x-car.x,p.z-car.z)>1.7);
});

test('traffic streaming cannot replace a claimed vehicle with an older street pose',()=>{
  const {city,sim,car}=street();
  const streetPose=streetFrame(car);
  const x=car.x+=15;
  car.parkingTicket={site:'lot',entered:10,valet:'parked'};
  city.receive(streetPose);
  city.receive({...streetPose,cars:[]});
  assert.deepEqual(sim.cars,[car]);
  assert.equal(car.x,x);
  city.drivers(streetPose.cars);
  assert.equal(car.parkingTicket,undefined);
  assert.ok(car.onlineDriver);
});
