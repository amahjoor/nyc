import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import { createPassengerBusModel } from '../dist/passenger-bus-model.js';

function fixture(){
  const labels=[];
  const model=createPassengerBusModel({createCanvas(){
    const ctx={fillRect(){},fillText(text){labels.push(text);}};
    return {getContext:()=>ctx};
  }});
  return {model,labels};
}

test('both bus thresholds clear their full walking width as the doors rotate inward',()=>{
  const {model}=fixture(), ray=new THREE.Raycaster();
  const intersects=(z)=>{
    model.root.updateMatrixWorld(true);
    ray.set(new THREE.Vector3(-1.6,1.64,z),new THREE.Vector3(1,0,0));
    ray.far=.60;
    return ray.intersectObject(model.root,true).length>0;
  };
  for(const fraction of [0,1]){
    model.update({door:fraction});
    for(const centre of [4,-1.8])for(const dz of [-.36,.36]){
      assert.equal(intersects(centre+dz),fraction===0);
    }
  }
  model.dispose();
});

test('the route, destination and requested stop change on the right signs without repainting every frame',()=>{
  const {model,labels}=fixture();
  const trip={route:'M15',headsign:'South Ferry',nextStop:'Second Av / E 23 St',door:0};
  model.update(trip);
  assert.deepEqual(labels,['New York City Bus','M15  South Ferry','M15','Next stop',trip.nextStop]);
  model.update({...trip,door:1});
  assert.equal(labels.length,5);
  model.update({...trip,requested:true});
  assert.deepEqual(labels.slice(5),['STOP REQUESTED',trip.nextStop]);
  const front=model.root.getObjectByName('Front destination'),side=model.root.getObjectByName('Curbside destination');
  assert.equal(front.material,side.material);
  model.dispose();
});
