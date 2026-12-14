import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {createCar,createParkedCars,updateCarVisuals} from '../dist/world.js';
import {designFor} from '../dist/vehicle-designs.js';
import {generateVehicle} from '../dist/vehicle-generator.js';
import {cluster,consoleFace} from '../dist/car-interior.js';
import {placeDriverCamera} from '../dist/driver-cabin.js';

const models=[
  ['Honda','Civic',2020,'sedan','modern'],
  ['Chevrolet','Corvette',2023,'coupe','sport'],
  ['Toyota','RAV4',2021,'suv','modern'],
  ['Tesla','Model 3',2020,'sedan','electric'],
  ['Lincoln','Town Car',2010,'sedan','heritage'],
  ['Ford','Transit',2020,'van','modern'],
];

test('the trim clears both displays and the demister meets the lower glass on short and tall bodies',()=>{
  const camera=new THREE.PerspectiveCamera(),ray=new THREE.Raycaster(),axis=new THREE.Vector3(1,0,0);
  for(const [make,name,year,shape,trim] of models){
    const model=generateVehicle(designFor(make,name,year,shape)),mesh=createCar({model,shape});
    const detail=mesh.userData.detail,cabin=detail.steeringWheel.parent;
    assert.equal(detail.trim,trim);
    placeDriverCamera(camera,mesh,0,0);
    mesh.updateMatrixWorld(true);
    const cover=cabin.getObjectByName('Windshield demister');
    const edge=cover.localToWorld(new THREE.Vector3(0,0,1));
    const glass=detail.pieces.windshield.geometry;
    let bottom=Infinity,front=-Infinity;
    for(const i of glass.index.array){
      bottom=Math.min(bottom,glass.attributes.position.getY(i));
      front=Math.max(front,glass.attributes.position.getZ(i));
    }
    assert.ok(bottom>edge.y && bottom-edge.y<.06 && front>edge.z && front-edge.z<.12,name);
    for(const {x,y,z,w,h,tilt} of [cluster,consoleFace]){
      for(const a of [-.45,0,.45])for(const b of [-.3,0,.33]){
        const p=new THREE.Vector3(a*w,b*h,-.011).applyAxisAngle(axis,tilt).add(new THREE.Vector3(x,y,z));
        const v=cabin.localToWorld(p).sub(camera.position);
        ray.far=v.length();
        ray.set(camera.position,v.normalize());
        assert.equal(ray.intersectObject(cabin,false).length,0,name+' trim across the display');
      }
    }
  }
});

test('a short pickup keeps both the seats and parcel shelf out of the open bed',()=>{
  for(const year of [1995,2021]){
    const model=generateVehicle(designFor('Ford','Ranger',year,'pickup'));
    const single=year===1995;
    const cabin=createCar({model,shape:'pickup'}).userData.detail.steeringWheel.parent;
    const lot=createParkedCars({capacity:2,library:{forCar:()=>model}});
    lot.update([{_kerb:true,type:'sedan',shape:'pickup',id:1,x:0,z:0,y:0,angle:0}]);
    const parked=lot.group.getObjectByName('Parked '+cabin.name);
    assert.equal(parked.count,1);
    for(const {geometry} of [cabin,parked]){
      geometry.computeBoundingBox();
      assert.equal(geometry.boundingBox.min.z>-.5,single);
    }
  }
});

test('the open door lights only its own cabin and ground, then fades back to the shared trim',()=>{
  const group=new THREE.Group(),mesh=createCar(),other=createCar();
  const detail=mesh.userData.detail,cabin=detail.steeringWheel.parent;
  const shared=other.userData.detail.steeringWheel.parent.material;
  assert.equal(cabin.material,shared);
  const car={doorOpen:.95,doorSide:1,x:2,z:4,angle:.6,speed:0};
  group.add(mesh,other);
  updateCarVisuals(mesh,car,.12,{night:true});
  const lit=detail.courtesy;
  assert.ok(lit && lit.lit===cabin.material && lit.lit!==shared);
  const gain=lit.lit.userData.courtesy;
  // At 120 ms the bulb is still approaching its night level of .79.
  const first=gain.value;
  assert.ok(first>.71 && first<.79);
  assert.equal(shared.userData.courtesy.value,0);
  const x=lit.bulb.position.x;
  assert.ok(x>detail.width && lit.pool.position.x===x);
  car.doorOpen=.46;
  updateCarVisuals(mesh,car,.08,{night:true});
  assert.ok(gain.value>first && gain.value<=.79);
  assert.ok(lit.bulb.position.x<x && lit.bulb.position.x>detail.width);
  car.doorSide=-1;
  updateCarVisuals(mesh,car,.08,{night:true});
  assert.ok(lit.bulb.position.x<-detail.width);
  car.doorOpen=0;
  const before=gain.value;
  updateCarVisuals(mesh,car,.17);
  assert.equal(lit.pool.visible,false);
  assert.ok(gain.value<before && gain.value>0);
  updateCarVisuals(mesh,car,2);
  assert.equal(cabin.material,shared);
  assert.equal(lit.pool.parent,null);
  car.doorOpen=1;
  updateCarVisuals(mesh,car,.1,{night:false});
  const daylight=detail.courtesy.lit.userData.courtesy.value;
  assert.ok(daylight>.36 && daylight<first);
  group.remove(mesh);
  assert.equal(detail.courtesy,null);
  assert.equal(cabin.material,shared);
});

test('seat dials and street guidance share a single texture with a bounded lifetime',t=>{
  const old=globalThis.document,labels=[],calls=[];
  t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old;});
  const ctx={fillText:value=>labels.push(String(value)),rotate:a=>calls.push(a)};
  for(const fn of ['arc','beginPath','lineTo','moveTo','rect','closePath','fill','stroke','fillRect','clip','save','restore','translate','scale']){
    ctx[fn]=()=>{};
  }
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  const car={x:2,z:3,angle:1.133,speed:13.4112,controlled:true};
  const data={clock:'3:14 PM',street:'Prince St',roads:[{width:12,points:[[0,0],[10,4]]}]};
  const group=new THREE.Group(),mesh=createCar(),detail=mesh.userData.detail;
  group.add(mesh);
  updateCarVisuals(mesh,car,.1);
  assert.equal(detail.panel,undefined);
  updateCarVisuals(mesh,car,.1,data);
  const panel=detail.panel,texture=panel.mesh.material.map,version=texture.version;
  assert.ok(labels.includes('30') && labels.includes('MPH') && labels.includes('Prince St') && labels.includes(data.clock));
  assert.ok(calls.includes(car.angle));
  assert.equal(panel.near.length,1);
  updateCarVisuals(mesh,car,1,data);
  assert.equal(texture.version,version,'no upload when the needles and road map are still');
  data.outside=true;
  data.power=.34;
  updateCarVisuals(mesh,car,.023,data);
  assert.equal(panel.mesh.material.color.r,.34);
  data.power=.8;
  updateCarVisuals(mesh,car,.013,data);
  assert.equal(panel.mesh.material.color.b,.8);
  assert.equal(texture.version,version,'the power fade is independent of canvas uploads');
  delete data.power;delete data.outside;
  data.route={points:[[1,2],[4,6]]};
  data.guidance={nextInstruction:{kind:'right',roadName:'Broadway'},distanceToInstruction:61};
  updateCarVisuals(mesh,car,.01,data);
  assert.ok(labels.some(text=>text.includes('Right') && text.includes('200 ft') && text.includes('Broadway')));
  assert.equal(texture.version,version+1);
  car.braking=true;car.reversing=true;car.speed=-3;
  updateCarVisuals(mesh,car,.1,data);
  assert.ok(labels.includes('R') && labels.includes('BRAKE'));
  let released=0;
  texture.addEventListener('dispose',()=>released++);
  updateCarVisuals(mesh,car,.1);
  assert.equal(released,1);
  assert.equal(panel.mesh.parent,null);
  updateCarVisuals(mesh,car,.1,data);
  assert.notEqual(detail.panel.mesh.material.map,texture);
  group.remove(mesh);
  assert.equal(detail.panel,null);
});

test('the driver can see the horizon over the controls in tall pickups, delivery vans and high sill SUVs',()=>{
  const camera=new THREE.PerspectiveCamera(),ray=new THREE.Raycaster();
  for(const row of [['Ford','F-250',1999,'pickup'],['Hummer','H2',2003,'suv'],['Hummer','H3',2006,'suv'],
    ['Land Rover','Defender',1990,'suv'],['Toyota','Sequoia',2008,'suv'],['Mercedes-Benz','Sprinter',2007,'van'],
    ['Nissan','NV',2012,'van'],['Honda','Civic',2020,'sedan']]){
    const model=generateVehicle(designFor(...row)),mesh=createCar({model,shape:row[3]});
    const detail=mesh.userData.detail;
    mesh.updateMatrixWorld(true);
    for(const height of [1.55,1.76,2.02]){
      placeDriverCamera(camera,mesh,0,0,null,0,height);
      ray.set(camera.position,new THREE.Vector3(0,0,1));
      const who=row[1]+' at '+height;
      assert.ok(ray.intersectObject(detail.pieces.windshield,false).length,who+' misses glass');
      assert.equal(ray.intersectObject(detail.steeringWheel.parent,true).length,0,who+' sightline blocked');
    }
    // Check the sides of the crash rail as well as the middle. The
    // windshield is narrower and rolls down toward the two A-pillars.
    const cabin=detail.steeringWheel.parent;
    const shell=new THREE.Mesh(model.body,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    for(const x of [-.76,0,.76]){
      const corner=cabin.localToWorld(new THREE.Vector3(x,.95,.689));
      ray.set(corner,new THREE.Vector3(0,1,0));
      assert.ok(ray.intersectObject(shell,false).length,row[1]+' rail outside shell');
    }
    shell.material.dispose();
  }
});
