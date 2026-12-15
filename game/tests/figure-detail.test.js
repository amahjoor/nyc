import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Matrix4} from '../dist/vendor/three.module.min.js';
import {figureDetail} from '../dist/figure-detail.js';

function viewport(){
  const detail=figureDetail(),camera=new PerspectiveCamera(60,16/9,.05,1000);
  const aim=(pixels=800)=>{
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    detail.look(camera,new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),pixels);
  };
  aim();
  return {detail,camera,aim};
}

test('street detail follows the actual lens, zoom and render height',()=>{
  const {detail,camera,aim}=viewport();
  const person={},level=()=>detail.select(person,0,0,-18,1.8,18);
  assert.equal(level(),1);
  camera.position.z=-13;aim();
  assert.equal(level(),0);
  camera.position.z=0;camera.zoom=2;aim();
  assert.equal(level(),0);
  camera.zoom=1;aim(720);
  assert.equal(level(),1);
  camera.position.z=25;aim();
  assert.equal(level(),2);
  camera.position.z=-23;aim();
  assert.equal(level(),1,'keep the shadow caster behind the camera');
  camera.rotation.y=Math.PI;aim();
  assert.equal(level(),0);
});

test('small changes in projected size do not oscillate at either boundary',()=>{
  const {detail}=viewport(),a={},b={};
  const at=(p,d)=>detail.select(p,0,0,-d,1.8,d);
  assert.equal(at(a,7),0);
  assert.equal(at(b,17),1);
  for(const d of [10,10.9,10.2,11]){
    assert.equal(at(a,d),0);
    assert.equal(at(b,d),1);
  }
  assert.equal(at(a,44),2);
  for(const d of [33,36,35]){
    assert.equal(at(a,d),2);
    assert.equal(at(b,d),1);
  }
  assert.equal(at(a,29),1);
  assert.equal(at(a,9),0);
});

test('other views can release the street lens and use world ranges',()=>{
  const {detail}=viewport();
  detail.look(null);
  for(const [d,level] of [[1,0],[22,0],[23,1],[60,1],[61,2]])
    assert.equal(detail.select(null,0,0,0,1.8,d),level);
});

test('a close lens keeps the detailed hands when the body centre passes just behind it',()=>{
  const {detail,camera,aim}=viewport();
  const guest={};
  camera.position.set(185,9.94,-48.3);
  for(const height of [1.51,1.73,1.93]){
    for(const tilt of [0,-.35,-.96]){
      camera.rotation.x=tilt;
      aim(576);
      for(const z of [-48.25,-48.34,-48.15,-48.31]){
        assert.equal(detail.select(guest,185.1,9.11,z,height,25),0);
      }
    }
  }
  camera.rotation.x=0;aim();
  assert.equal(detail.select(guest,191,9.11,-48.22,1.73,25),1,'a shadow outside arm’s reach');
});
