import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import { createCityBirds } from '../dist/city-birds.js';

test('pigeons flush and settle along the loaded sidewalk, gulls stay by water', () => {
  const scene = new THREE.Scene();
  const heard = [];
  const birds = createCityBirds({scene, heightAt:() => 2, openWater:x => x > 200, onTakeoff:at => heard.push(at)});
  const walk = {points:[[0, 0], [0, 80]], lengths:[0, 80], normals:[[1, 0]], length:80, depth:1};
  const frame = {focus:{x:-1, y:2, z:22}, forward:{x:0, z:1}, walks:[walk], visible:true};
  const bodies = scene.getObjectByName('Rock pigeon body'), gulls = scene.getObjectByName('Harbor gull body');
  function position() {
    const matrix = new THREE.Matrix4();
    bodies.getMatrixAt(2, matrix);
    return new THREE.Vector3().setFromMatrixPosition(matrix);
  }
  birds.update(.1, frame);
  const perch = position();
  assert.equal(bodies.visible, true); assert.equal(gulls.visible, false);
  assert.ok(Math.abs(perch.y - 2.1) < .001 && perch.x < 0 && perch.x >= -1 && perch.z > frame.focus.z + 10);
  frame.focus.z = perch.z - 1;
  birds.update(.1, frame); birds.update(.8, frame);
  const flight = position();
  assert.equal(heard.length, 1);
  assert.ok(flight.y > 3 && flight.z > perch.z);
  birds.update(0, frame); assert.deepEqual(position(), flight);
  birds.update(5, frame);
  assert.ok(Math.abs(position().y - perch.y) < .001);
  frame.focus.x = 300; frame.walks = [];
  birds.update(.1, frame);
  assert.equal(bodies.visible, false); assert.equal(gulls.visible, true);
  birds.update(.1, {...frame, visible:false}); assert.equal(birds.group.visible, false);
  birds.dispose(); assert.equal(scene.children.length, 0);
});

test('stationary listeners hear grounded pigeons and offshore gulls at their own positions', () => {
  const calls=[];
  const birds=createCityBirds({scene:new THREE.Scene(),heightAt:()=>2,openWater:x=>x>200,
    onCall:(family,at)=>calls.push({family,at})});
  const walk={points:[[0,0],[0,80]],lengths:[0,80],normals:[[1,0]],length:80,depth:1};
  const frame={focus:{x:-1,y:2,z:22},forward:{x:0,z:1},walks:[walk],visible:true};
  birds.update(4,frame);
  assert.deepEqual(calls.map(c=>c.family),['pigeon']);assert.ok(calls[0].at.z>30);
  birds.update(35,{...frame,visible:false});birds.update(0,frame);assert.equal(calls.length,1);
  birds.update(8,{...frame,walks:[],focus:{x:300,y:0,z:22}});
  assert.equal(calls.at(-1).family,'gull');assert.ok(calls.at(-1).at.y>8);
  birds.dispose();
});

function birdsAtRest(){
  const scene=new THREE.Scene(),heard=[];
  const birds=createCityBirds({scene,heightAt:()=>2,openWater:()=>false,onTakeoff:at=>heard.push(at)});
  const walk={points:[[0,0],[0,80]],lengths:[0,80],normals:[[1,0]],length:80,depth:1};
  const frame={focus:{x:-1,y:2,z:22},forward:{x:0,z:1},walks:[walk],visible:true,reports:[]};
  function at(i){
    const matrix=new THREE.Matrix4();
    scene.getObjectByName('Rock pigeon body').getMatrixAt(i,matrix);
    return new THREE.Vector3().setFromMatrixPosition(matrix);
  }
  birds.update(.1,frame);
  return {birds,heard,frame,at};
}

test('only the visible part of the bird in front of cover can take a hit',()=>{
  const {birds,heard,frame,at}=birdsAtRest();
  const p=at(2),ray=new THREE.Vector3(1,0,0),from=p.clone().addScaledVector(ray,-4);
  assert.equal(birds.cast(from,ray,3.7),null);
  const hit=birds.cast(from,ray,4.4);
  assert.equal(hit.index,2);
  assert.ok(hit.distance<4 && hit.distance>3.8);
  assert.ok(birds.strike(hit,ray));
  assert.equal(birds.cast(from,ray,5),null);
  assert.ok(!birds.strike(hit,ray));
  frame.reports.push(from);
  for(let i=0;i<54;i++)birds.update(1/60,frame);
  assert.equal(heard.length,1);
  assert.ok(at(2).y<2.1 && at(2).x>p.x);
  for(const i of [0,1,3,4])assert.ok(at(i).y>3);
  const down=at(2);
  birds.update(9,frame);
  assert.deepEqual(down,at(2));
  birds.update(.1,{...frame,visible:false});
  assert.equal(birds.cast(from,ray,5),null);
});

test('a nearby report alone scatters the flock once and a distant report leaves it at rest',()=>{
  const {birds,frame,heard,at}=birdsAtRest();
  frame.reports=[{x:0,y:2,z:-120}];
  birds.update(.1,frame);
  assert.equal(heard.length,0);
  frame.reports.push({x:-19,y:3,z:6});
  for(let i=0;i<60;i++)birds.update(1/60,frame);
  assert.equal(heard.length,1);
  for(let i=0;i<5;i++)assert.ok(at(i).y>3);
  birds.update(7,frame);assert.equal(heard.length,1);
  assert.ok(at(1).y<2.2);
});

test('an airborne hit drops from its current pose with gravity and leaves the other birds flying',()=>{
  const {birds,frame,at}=birdsAtRest();
  frame.reports=[frame.focus];
  birds.update(.05,frame);birds.update(.9,frame);
  const p=at(2),ray=new THREE.Vector3(0,-1,0),from=p.clone().addScaledVector(ray,-4);
  const hit=birds.cast(from,ray,4.4);
  assert.equal(hit.index,2);
  assert.ok(p.y>3);
  assert.ok(birds.strike(hit,ray));
  birds.update(.016,frame);
  assert.ok(at(2).distanceTo(p)<.22);
  birds.update(1.55,frame);
  assert.ok(at(2).y<2.11 && at(1).y>3);
  assert.ok(hit.bird.fall.rest);
});
