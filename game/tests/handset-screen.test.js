import test from 'node:test';
import assert from 'node:assert/strict';
import {InstancedMesh,MeshBasicMaterial,PlaneGeometry,ShaderLib,Texture} from '../dist/vendor/three.module.min.js';
import {touchScreen} from '../dist/demo-samples.js';
import {mapHeight} from '../dist/handset-map.js';

function screen(height,street=true){
  const material=new MeshBasicMaterial({map:new Texture({height})});
  material.userData.streetScreen=street;
  const mesh=new InstancedMesh(new PlaneGeometry(),material,10);
  touchScreen(mesh,10);
  const shader={...ShaderLib.basic,uniforms:{}};
  material.onBeforeCompile(shader);
  return {mesh,shader,key:material.customProgramCacheKey()};
}

test('all street cases share one program and one gesture attribute with independent page heights',()=>{
  const slate=screen(mapHeight),rose=screen(944),retail=screen(944,false);
  assert.equal(slate.key,rose.key);
  assert.notEqual(slate.key,retail.key);
  assert.equal(slate.shader.fragmentShader,rose.shader.fragmentShader);
  assert.equal(slate.shader.vertexShader,rose.shader.vertexShader);
  assert.equal(slate.shader.uniforms.uScreenHeight.value,mapHeight);
  assert.equal(rose.shader.uniforms.uScreenHeight.value,944);
  assert.equal(retail.shader.uniforms.uScreenHeight,undefined);
  for(const {mesh} of [slate,rose,retail]){
    const page=mesh.geometry.attributes.swipe;
    assert.equal(mesh.userData.page,page);
    assert.equal(page.itemSize,4);
    assert.equal(page.count,10);
  }
});
