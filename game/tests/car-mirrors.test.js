import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {createCar,updateCarVisuals} from '../dist/world.js';
import {designFor} from '../dist/vehicle-designs.js';
import {generateVehicle} from '../dist/vehicle-generator.js';
import {packVehicle,unpackVehicle} from '../dist/vehicle-transfer.js';
import {placeDriverCamera} from '../dist/driver-cabin.js';
import {fitMirrors} from '../dist/car-mirrors.js';

const models=[
  ['Honda','Civic',2020,'sedan'],['Chevrolet','Corvette',2023,'coupe'],
  ['Toyota','RAV4',2021,'suv'],['Ford','Transit',2020,'van'],
  ['Mercedes-Benz','G-Class',1990,'suv'],['Hummer','H2',2003,'suv'],
];

test('both mirrors sit within their own door rims and the centre mirror clears the windshield',()=>{
  const camera=new THREE.PerspectiveCamera(76,16/9,.046,300);
  for(const row of models){
    const {result,transfer}=packVehicle(generateVehicle(designFor(...row)));
    const model=unpackVehicle(structuredClone(result,{transfer}));
    const car=createCar({model,shape:row[3]}),rig=fitMirrors(car),detail=car.userData.detail;
    assert.equal(rig.views.length,3,row[1]);
    updateCarVisuals(car,{x:-4,y:3,z:8,angle:.875,speed:0,controlled:true},0);
    placeDriverCamera(camera,car,0,0);
    car.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    const ray=new THREE.Raycaster(),point=new THREE.Vector3();
    for(const {pane,side} of rig.views){
      const {position,uv}=pane.geometry.attributes;
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(position,i);
        assert.ok(uv.getX(i)>=0 && uv.getX(i)<=1 && uv.getY(i)>=0 && uv.getY(i)<=1);
        assert.equal(Math.sign(point.x),Math.sign(uv.getX(i)-.5),'a vehicle on the left appears to the left');
        if(side){
          point.add(pane.position);
          const {x,y,z}=model.layout.mirror;
          assert.ok(Math.abs(point.x-side*x)<.10 && Math.abs(point.y-y)<.06);
          assert.ok(Math.abs(point.z+.24*(point.x*side-x)+.0555-z)<1e-6);
          continue;
        }
        point.applyMatrix4(pane.matrixWorld);
        ray.set(camera.position,point.clone().sub(camera.position).normalize());
        ray.far=point.distanceTo(camera.position);
        assert.equal(ray.intersectObject(detail.pieces.windshield).length,0,row[1]);
      }
    }
    rig.dispose();
    assert.equal(rig.group.parent,null);
  }
});
