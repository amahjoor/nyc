import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {createParkPlants,groundTuft} from '../dist/park-plants.js';
import {createParkGroundUniforms} from '../dist/park-ground.js';

test('four kinds of low vegetation share an indexed tuft and stay inside their atlas tiles',()=>{
  const grass=groundTuft();
  const {position,normal,color,uv,aTuft}=grass.attributes;
  const tiles=new Set();
  assert.ok(grass.index.count/3<=48);
  assert.ok(grass.index.array.every(i=>i<position.count));
  for(const attr of [position,normal,color,uv,aTuft]){
    assert.equal(attr.count,position.count);
    assert.ok(attr.array.every(Number.isFinite));
  }
  for(let i=0;i<position.count;i++){
    const tile=aTuft.getY(i);
    tiles.add(tile);
    assert.equal(Math.floor(2*uv.getX(i))+2*Math.floor(2*(1-uv.getY(i))),tile);
    assert.ok(position.getY(i) > -.03 && position.getY(i) < .28);
  }
  assert.deepEqual([...tiles],[0,1,2,3]);
  grass.dispose();
});

test('walking shifts one strip of cover, leaves roots in place and follows a tilted bank',()=>{
  const height=(x,z)=>.12*x-.07*z+14;
  const n=new THREE.Vector3(-.12,1,.07).normalize();
  let calls=0;
  const landscape={sampleSurface(x,z){calls++;return {normal:n,elevation:height(x,z)};}};
  const ground=createParkGroundUniforms(), group=new THREE.Group();
  const cover=createParkPlants(group,ground,landscape),m=new THREE.Matrix4(),point=new THREE.Vector3();
  const eye={x:-.04,z:-1,y:15}, player={x:2,z:4,y:14};
  cover.update(eye,player,true);
  assert.equal(cover.mesh.visible,false);
  assert.equal(calls,0);
  ground.parkUse.value=true;
  cover.update(eye,player,true);
  assert.equal(group.children.length,1);
  const {mesh}=cover;
  assert.ok(mesh.visible);
  assert.equal(calls,mesh.count);
  const first=mesh.instanceMatrix.array.slice();
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);
    point.set(.12,0,-.23).applyMatrix4(m);
    assert.ok(Math.abs(point.y-height(point.x,point.z)+.003)<.00001);
  }
  calls=0;
  cover.update({...eye,z:-.01},player,true);
  assert.equal(calls,0);
  cover.update({...eye,x:.01},player,true);
  assert.equal(calls,mesh.count/9);
  let same=0;
  for(let i=0;i<mesh.count;i++)if(first[i*16+12]===mesh.instanceMatrix.array[i*16+12])same++;
  assert.equal(same,mesh.count-calls);
  cover.update({x:256,z:928,y:15},player,true);
  cover.update(eye,player,true);
  assert.deepEqual(first,mesh.instanceMatrix.array);

  const shader={...THREE.ShaderLib.lambert,uniforms:{}};
  mesh.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.parkSurface,ground.parkSurface);
  assert.equal(shader.uniforms.parkCanopy,ground.parkCanopy);
  assert.equal(shader.uniforms.uSedgeReady.value,false);
  assert.deepEqual(shader.uniforms.parkWalker.value.toArray(),[2,14,4]);
  cover.update(eye,{x:1,y:14,z:2},true);
  assert.deepEqual(shader.uniforms.parkWalker.value.toArray(),[1,14,2]);
  cover.update(eye,player,false);
  assert.equal(mesh.visible,false);
  let freed=0;
  for(const item of [mesh,mesh.geometry,mesh.material])item.addEventListener('dispose',()=>freed++);
  cover.dispose();
  assert.equal(freed,3);
  assert.equal(group.children.length,0);
});
