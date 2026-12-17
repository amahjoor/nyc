import test from 'node:test';
import assert from 'node:assert/strict';
import {drivingCity} from './fixtures/parked-cab.js';
import {createOnlineCity} from '../dist/online-city.js';
import {packCar} from '../dist/shared-scene.js';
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

function street(){
  const sim=drivingCity({bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},
    roads:[],buildings:[],spawn:{x:0,z:0,angle:0},missionPoints:[]});
  const car=sim.ownedCab;
  sim.cars=[car];
  sim.moves=true;
  const city=createOnlineCity(sim,null,{},()=>[],()=>{},()=>({policeScene:{captureEquipment:()=>[]}}),()=>{});
  return {city,sim,car,p:sim.player};
}

const streetFrame=car=>({cars:[packCar(car)],actors:[],props:[],doors:[],glass:[]});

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
