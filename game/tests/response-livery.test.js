import test from 'node:test';
import assert from 'node:assert/strict';
import {designFor} from '../dist/vehicle-designs.js';
import {createVehicleMeshLibrary} from '../dist/vehicle-assets.js';
import {createCar} from '../dist/world.js';

const library=createVehicleMeshLibrary();
function vehicle(unit){
  const [model,shape]=unit==='investigation'?['Explorer','suv']:['Transit','van'];
  const spec=designFor('Ford',model,2023,shape);
  return createCar({type:'sedan',model:library.get(spec,true),shape,unit});
}

test('the two loading doors open clear of the runners without opening a second van',()=>{
  for(const unit of ['medical','recovery']){
    const first=vehicle(unit),second=vehicle(unit);
    const door=first.getObjectByName('port'),opposite=first.getObjectByName('starboard');
    first.userData.update(.01,{parked:true,rearAccess:1});
    assert.ok(door.rotation.y<-Math.PI/2);
    assert.equal(door.rotation.y,-opposite.rotation.y);
    assert.equal(second.getObjectByName('port').rotation.y,0);
    assert.equal(first.getObjectByName('runners').visible,true);
    assert.equal(second.getObjectByName('runners').visible,false);
    first.userData.update(.03,{});
    assert.equal(Math.abs(door.rotation.y),0);
    assert.equal(first.getObjectByName('runners').visible,false);
    assert.ok(first.userData.detail.width>.9);
  }
});

test('the three service models independently flash until the unit is released or disabled',()=>{
  for(const unit of ['investigation','medical','recovery']){
    const car=vehicle(unit),a=car.getObjectByName('pulse1'),b=car.getObjectByName('pulse-1');
    const sample=(time,state)=>{car.userData.update(time,state);return [a.visible,b.visible];};
    assert.deepEqual(sample(0,{_response:{}}),[true,false]);
    assert.deepEqual(sample(.35,{parked:true,_crewOut:true}),[false,true]);
    assert.deepEqual(sample(.35,{destroyed:true,siren:true}),[false,false]);
    assert.deepEqual(sample(0,{}),[false,false]);
    if(unit==='investigation')assert.equal(car.getObjectByName('runners'),undefined);
  }
  assert.equal(vehicle('patrol').getObjectByName('pulse1'),undefined);
});
