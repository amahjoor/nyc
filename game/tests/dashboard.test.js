import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {createCar} from '../dist/world.js';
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
