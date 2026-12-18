import test from 'node:test';
import assert from 'node:assert/strict';
import {drivingCity} from './fixtures/parked-cab.js';
import {createCar,updateCarVisuals} from '../dist/world.js';
import {designFor} from '../dist/vehicle-designs.js';
import {generateVehicle} from '../dist/vehicle-generator.js';
import {clearDoor} from '../dist/door-clearance.js';
import {carPoint} from '../dist/car-door.js';
import {doorGrip,DOOR_SWING} from '../dist/door-hardware.js';
import {doorPanel,tearDoor} from '../dist/vehicle-damage.js';
import {Vector3} from '../dist/vendor/three.module.min.js';

function passenger(spec,side){
  const sim=drivingCity({bounds:{minX:-300,minZ:-300,maxX:300,maxZ:300},roads:[],buildings:[],missionPoints:[],spawn:{x:0,z:0,angle:0}});
  const car=sim.ownedCab,mesh=createCar({type:'taxi',model:generateVehicle(designFor(...spec))});
  const detail=mesh.userData.detail;
  sim.moves=true;sim.cars=[car];sim.carDetail=()=>detail;
  Object.assign(car,{angle:.8,onlineDriver:true,onlineDriverId:12,parked:false});
  Object.assign(sim.player,carPoint(car,side*1.55,-.95),{angle:car.angle});
  return {sim,car,mesh,detail};
}

test('rear passengers step through the moving panel with its own window and handle, in both directions',()=>{
  for(const spec of [['Toyota','Camry',2023,'sedan'],['Toyota','RAV4',2022,'suv'],['Nissan','NV200',2019,'van']]){
    for(const side of [1,-1]){
      const {sim,car,mesh,detail}=passenger(spec,side);
      const i=side===1?0:1,name=side===1?'left':'right';
      const door=detail.rearDoors[i];
      assert.equal(detail.pieces[name+'Rear'].parent,door);
      assert.equal(detail.pieces[name+'QuarterGlass'].parent,door);
      assert.notEqual(detail.pieces[name+'FixedGlass']?.parent,door);
      for(const entering of [true,false]){
        assert.ok(sim.interact(car));
        const f=sim.player.move.access;
        assert.ok(f.rear && f.passenger);
        assert.equal(f.side,side);
        assert.equal(f.seatAlong,-.76);
        assert.equal(f.latch,detail.rearLatch);
        assert.equal(f.seatZ,f.cabin.z-.76*f.cabin.sz);
        assert.equal(car.doorOpen,0);
        let swing=0;
        for(let k=0;k<190 && sim.player.move;k++){
          sim.step({},1/60);
          updateCarVisuals(mesh,car,1/60);
          if(car.doorOpen<.001)continue;
          swing=Math.max(swing,car.doorOpen);
          assert.ok(!detail.combined.visible);
          assert.equal(detail.doors[i].rotation.y,0);
          assert.equal(door.rotation.y,-side*car.doorOpen*DOOR_SWING);
          const p=doorGrip(f,car.doorOpen);
          const pull=new Vector3(side*(f.pull.x-f.w),f.pull.y,f.pull.z-f.hinge)
            .applyQuaternion(door.quaternion).add(door.position);
          assert.ok(pull.distanceTo(p)<1e-6);
        }
        assert.ok(swing>.75);
        assert.equal(sim.player.mode,entering?'passenger':'walk');
        assert.equal(sim.player.move,null);
        assert.ok(detail.combined.visible);
      }
    }
  }
});

test('rear clearance and damage stay independent of the front panel',()=>{
  const {sim,car,mesh,detail}=passenger(['Toyota','Camry',2023,'sedan'],1);
  const post=carPoint(car,detail.width+.12,detail.rearLatch+.14);
  sim.isBlocked=(x,z,r)=>Math.hypot(post.x-x,post.z-z)<r+.095;
  assert.ok(clearDoor(sim,car,1));
  assert.equal(clearDoor(sim,car,1,1,-.76),null);
  car.missingDoors=doorPanel(1);
  assert.equal(clearDoor(sim,car,1,1,-.76),null);
  Object.assign(car,{missingDoors:0,doorSide:1,doorRear:true,doorOpen:.88});
  tearDoor(car);
  updateCarVisuals(mesh,car,1/60);
  assert.equal(car.missingDoors,doorPanel(1,true));
  assert.ok(!detail.rearDoors[0].visible && detail.doors[0].visible);
});
