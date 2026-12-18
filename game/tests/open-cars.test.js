import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../dist/vendor/three.module.min.js';
import {packCar,validCar} from '../dist/shared-scene.js';
import {designFor} from '../dist/vehicle-designs.js';
import {generateVehicle,EXTERIOR_PARTS,resolveDesign} from '../dist/vehicle-generator.js';
import {packVehicle,unpackVehicle} from '../dist/vehicle-transfer.js';
import {createCar,updateCarVisuals,createParkedCars} from '../dist/world.js';
import {PANEL,impactVehicle,strikeVehicleGlass,tearDoor} from '../dist/vehicle-damage.js';
import {vehicleShotContacts} from '../dist/vehicle-detail.js';
import {carTop,setCarShell} from '../dist/player-moves.js';
import {fitMirrors} from '../dist/car-mirrors.js';

const cases=[['Ford','Mustang Convertible',2023],['MINI','Cooper Convertible',2026],
  ['Mazda','MX-5',1990],['Mercedes-Benz','SL-Class Roadster',2003],['Volkswagen','Beetle Convertible',2019]];
function build(make,model,year){
  const shape='coupe',asset=designFor(make,model,year,shape);
  const car={type:'sedan',id:'parked',shape,identity:{make,model,year,shape,asset},
    x:0,y:0,z:0,angle:0,speed:0,parked:true,color:'#1e3935'};
  const {result,transfer}=packVehicle(generateVehicle(asset));
  const built=unpackVehicle(structuredClone(result,{transfer}));
  const mesh=createCar({model:built,shape});
  updateCarVisuals(mesh,car,0);
  return {asset,car,built,mesh};
}

test('open bodies keep a fixed windshield and articulated doors through worker transfer',()=>{
  for(const row of cases){
    const {asset,car,built,mesh}=build(...row);
    const d=resolveDesign(asset.design);
    assert.ok(d.openTop && d.doors===2 && !d.rails && !d.sunroof && d.deck>.52,asset.id);
    const {pieces,driver,doors,rearDoors}=mesh.userData.detail;
    assert.deepEqual(Object.keys(pieces).sort(),['body','hood','left','right','windshield','wipers']);
    assert.equal(rearDoors.length,0);
    assert.equal(built.layout.singleCab,d.openTop==='roadster');
    assert.equal(driver.userData.cabin.z,built.layout.seatZ);
    assert.equal(fitMirrors(mesh).views.length,3);
    assert.ok(built.lamps.attributes.aLampRole.array.includes(1));
    const seat=built.layout.seatZ;
    for(const drawn of [null,mesh]){
      const side=new Vector3(-1,0,0),front=new Vector3(0,0,-1);
      const cast=(x,y,z,dir)=>vehicleShotContacts(car,drawn,built,new Vector3(x,y,z),dir,10);
      const opening=cast(3,d.H*.88,seat,side);
      assert.equal(opening.panes.length,0,asset.id);
      assert.equal(opening.distance,Infinity,asset.id);
      assert.ok(cast(3,d.H*.47,seat,side).distance<3);
      const glass=cast(.14,d.H*.87,4,front);
      assert.equal(glass.panes.length,1,asset.id);
      assert.equal(glass.panes[0].panel,PANEL.front);
      assert.ok(glass.panes[0].distance<glass.distance);
    }
    const before=carTop(car,.36,seat);
    setCarShell(car,built.body);
    assert.equal(carTop(car,.36,seat),before);
    assert.ok(before<d.beltR && before>.45);
    mesh.updateMatrixWorld(true);
    const fixed=pieces.windshield.matrixWorld.clone();
    Object.assign(car,{doorOpen:.78,doorSide:1});
    updateCarVisuals(mesh,car,0);
    mesh.updateMatrixWorld(true);
    assert.ok(doors[0].rotation.y<-.4 && pieces.windshield.matrixWorld.equals(fixed));
    assert.ok(built.body.userData.panels.includes(EXTERIOR_PARTS.indexOf('left')));
    const packed=packCar(car);
    assert.ok(validCar(packed));
    assert.equal(designFor(packed[9],packed[10],packed[11],packed[23]),asset);
  }
});

test('a parked convertible keeps a cabin beyond the change in wheel detail',()=>{
  for(const row of cases.slice(0,3)){
    const {built,car}=build(...row);
    const group=createParkedCars({capacity:1,library:{get:()=>built}});
    car._kerb=true;
    group.update([car],null,{x:140,z:0});
    assert.ok(group.group.children.some(mesh=>mesh.count===1 && mesh.name.endsWith('upholstery')));
    group.dispose();
  }
});

test('a stowed roof leaves no glass on the sides or back to break',()=>{
  const {car}=build(...cases[0]);
  assert.equal(strikeVehicleGlass(car,PANEL.left,.3),false);
  assert.equal(strikeVehicleGlass(car,PANEL.rear,.2),false);
  impactVehicle(car,19,-1,0,1);
  assert.ok(car.dents[PANEL.left]>.36);
  assert.ok(!car.lastImpact.shattered);
  car.doorSide=1;tearDoor(car);
  assert.ok(car.missingDoors && !car.brokenGlass);
  assert.ok(strikeVehicleGlass(car,PANEL.front,.3) && car.glassDamage);
});
