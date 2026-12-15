import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import { BUS_SEATS, BUS_FLOOR } from '../dist/bus-layout.js';
import { createPassengerBusModel } from '../dist/passenger-bus-model.js';

function fixture(){
  const labels=[];
  const model=createPassengerBusModel({createCanvas(){
    const ctx={clearRect(){},fillRect(){},fillText(text){labels.push(text);}};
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

test('active trips share bus geometry but keep independent doors and displays until fleet disposal',()=>{
  const a=fixture().model,b=fixture().model;
  const part=(m,name)=>m.root.getObjectByName(name);
  const leaf='front door forward leaf',axles='Rolling bus wheels';
  assert.notEqual(part(a,leaf),part(b,leaf));
  assert.equal(part(a,leaf).children[0].geometry,part(b,leaf).children[0].geometry);
  assert.equal(part(a,axles).geometry,part(b,axles).geometry);
  assert.notEqual(part(a,axles).instanceMatrix,part(b,axles).instanceMatrix);
  assert.notEqual(part(a,'Front destination').material,part(b,'Front destination').material);
  let releases=0;
  part(a,axles).geometry.addEventListener('dispose',()=>releases++);
  a.update({door:1});
  assert.ok(Math.abs(part(a,leaf).rotation.y)>1);
  assert.equal(part(b,leaf).rotation.y,0);
  a.dispose();a.dispose();
  assert.equal(releases,0);
  b.update({door:.7});
  b.dispose();
  assert.equal(releases,1);
});

test('rolling stock follows the route distance, steers at the front axle and holds during dwell',()=>{
  const {model}=fixture();
  try{
    const wheels=model.root.getObjectByName('Rolling bus wheels');
    assert.equal(wheels.count,4);
    const direction=i=>{
      const matrix=new THREE.Matrix4();wheels.getMatrixAt(i,matrix);
      return new THREE.Vector3(0,1,0).transformDirection(matrix);
    };
    model.root.position.set(57,3,61);
    model.update();
    assert.ok(direction(0).y>.999,'no spin on first placement');
    model.root.position.z+=.51*Math.PI*.5;
    model.update();
    assert.ok(direction(0).z>.999,'quarter turn covers a quarter circumference');
    model.root.position.z+=.37;model.root.rotation.y=.028;
    model.update();
    const front=direction(1);
    assert.ok(Math.abs(front.x)>.02 && Math.abs(direction(0).x)<.001);
    assert.ok(direction(0).distanceTo(direction(2))>.04,'different arc lengths');
    model.update({door:.8});
    assert.ok(direction(1).distanceTo(front)<.0001);
  }finally{model.dispose();}
});

test('the route, destination and requested stop change on the right signs without repainting every frame',()=>{
  const {model,labels}=fixture();
  const trip={route:'M15',headsign:'South Ferry',nextStop:'Second Av / E 23 St',door:0};
  model.update(trip);
  assert.deepEqual(labels.slice(-6),['4931','B 4931','M15  South Ferry','M15','Next stop',trip.nextStop]);
  assert.ok(labels.includes('New York City Bus'));
  const n=labels.length;
  model.update({...trip,door:1});
  assert.equal(labels.length,n);
  model.update({...trip,requested:true});
  assert.deepEqual(labels.slice(n),['STOP REQUESTED',trip.nextStop]);
  model.update({...trip,requested:true,fleet:5302});
  assert.deepEqual(labels.slice(n+2),['5302','B 5302']);
  const front=model.root.getObjectByName('Front destination'),side=model.root.getObjectByName('Curbside destination');
  assert.equal(front.material,side.material);
  model.dispose();
});

test('each seat has a real cushion and space to stand, lean and use a phone between posts',()=>{
  const {model}=fixture(),ray=new THREE.Raycaster();
  assert.equal(BUS_SEATS.length,18);
  model.update({door:1});
  model.root.updateMatrixWorld(true);
  const down=new THREE.Vector3(0,-1,0);
  for(const {x,z,seatHeight} of BUS_SEATS){
    const side=Math.sign(x),height=BUS_FLOOR+seatHeight;
    ray.set(new THREE.Vector3(x,height+.28,z),down);
    const cushion=ray.intersectObject(model.root,true)[0];
    assert.ok(Math.abs(cushion.point.y-height)<.016,'cushion at '+x+' '+z);
    const across=new THREE.Vector3(side,0,0);
    for(const dy of [.33,.53,.76])for(const offset of [-.234,0,.234]){
      ray.set(new THREE.Vector3(side*.32,height+dy,z+offset),across);
      const nearest=ray.intersectObject(model.root,true)[0];
      assert.ok(!nearest || nearest.distance>.68,'space at '+[x,z+offset,height+dy]);
    }
  }
  model.dispose();
});
