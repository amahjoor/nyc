import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {subwayContacts} from '../dist/subway-contacts.js';
import {fitCars,openDoors} from '../dist/subway-car.js';
import {TRAIN_X} from '../dist/subway-seating.js';
import {DOORS} from '../dist/subway-service.js';

function car(t){
  const g=new THREE.Group(),leaves=[new THREE.Group(),new THREE.Group()];
  const steel=new THREE.MeshStandardMaterial({vertexColors:true}),glass=new THREE.MeshStandardMaterial({side:THREE.DoubleSide});
  g.add(...leaves);
  fitCars(g,leaves,steel,glass);
  t.after(()=>{
    const geometry=new Set();
    g.traverse(o=>{if(o.isInstancedMesh){geometry.add(o.geometry);o.dispose();}});
    for(const geo of geometry)geo.dispose();
    steel.dispose();glass.dispose();
  });
  return {g,leaves};
}

test('the glazed train shares the same panels and rollers on both sides of every car',t=>{
  const {g,leaves}=car(t);
  const opposite=g.getObjectByName('Opposite doors');
  assert.equal(opposite.count,2*DOORS.length);
  for(const leaf of leaves){
    const panel=leaf.getObjectByName('Platform doors');
    assert.equal(panel.count,DOORS.length);
    assert.equal(panel.geometry,opposite.geometry);
  }
  let faces=0,draws=0;
  g.traverse(o=>{
    if(!o.isMesh)return;
    faces+=o.count*o.geometry.index.count/3;draws++;
    const {position,normal}=o.geometry.attributes;
    for(let i=0;i<normal.count;i++){
      const v=new THREE.Vector3();
      assert.ok(Number.isFinite(v.fromBufferAttribute(position,i).lengthSq()));
      assert.ok(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<.001);
    }
  });
  assert.ok(draws<=11 && faces<90000);
});

test('retracting leaves expose an uninterrupted opening of the correct width',t=>{
  const {g,leaves}=car(t);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(-1,0,0),0,1.1);
  for(const amount of [0,.25,.5,.75,1]){
    openDoors(leaves,amount);
    g.updateMatrixWorld();
    const travel=leaves[1].position.z;
    assert.equal(-travel,leaves[0].position.z);
    assert.ok(travel>=0 && travel<.8);
    if(amount===1)assert.ok(travel>.765);
    for(const [i,door] of DOORS.entries()){
      for(const sign of [-1,1])for(let step=0;step<12;step++){
        const dz=(step+.5)*.065;
        const y=[.46,1.45,2.013][i%3];
        ray.ray.origin.set(TRAIN_X+2,y,door+sign*dz);
        const hit=ray.intersectObject(g)[0];
        assert.equal(Boolean(hit),dz>travel,JSON.stringify({door,y,dz,travel}));
      }
    }
  }
});

test('foot and bench contacts travel in their own frames and retire with their occupants',()=>{
  const station=new THREE.Group(),train=new THREE.Group();
  const shadows=subwayContacts(station,train);
  const [floor]=station.children,[car]=train.children;
  const empty=floor.count;
  assert.ok(empty>0);
  const a={localX:TRAIN_X-1.09,localZ:8.762,localHeading:Math.PI/2,aboard:true,sitting:true};
  const j={x:0,z:15};
  shadows.place([a],j,{grounded:true,angle:0});
  assert.equal(floor.count,empty+3);assert.equal(car.count,3);
  const matrix=new THREE.Matrix4();
  car.getMatrixAt(0,matrix);
  assert.ok(Math.abs(matrix.elements[12]-a.localX-.4)<1e-5);
  assert.ok(Math.abs(matrix.elements[14]-a.localZ)<1e-5);
  assert.equal(car.instanceMatrix.updateRanges[0].count,48);
  station.visible=false;
  shadows.place([],j,null);
  assert.equal(car.count,0);assert.equal(floor.count,0);
  shadows.dispose();floor.geometry.dispose();car.dispose();floor.dispose();
});
