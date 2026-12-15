import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import { instanceSlot, layoutInstances, streetFrustum } from '../dist/street-instances.js';
import { createStreetLife } from '../dist/streetlife.js';
import { propInstance } from '../dist/prop-instance.js';

function street(points) {
  const g=new THREE.BoxGeometry(1,1,1);
  const mesh=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial(),points.length);
  g.setAttribute('ink',new THREE.InstancedBufferAttribute(new Uint8Array(points.length),1));
  const moves=points.map(([x,z],id)=>{
    mesh.setMatrixAt(id,new THREE.Matrix4().makeTranslation(x,0,z));
    mesh.setColorAt(id,new THREE.Color(id*.1,.6,.4));
    g.attributes.ink.setX(id,id+2);
    return propInstance(mesh,id,{x,y:0,z});
  });
  layoutInstances(mesh,points.length);
  return {mesh,moves};
}
function pose(mesh,id) {
  const m=new THREE.Matrix4();
  mesh.getMatrixAt(instanceSlot(mesh,id),m);
  return new THREE.Vector3().setFromMatrixPosition(m).toArray();
}
const camera=new THREE.PerspectiveCamera(60,1,.1,200);
camera.updateMatrixWorld();
const light=[0,1,0];

test('only visible instances draw while physics, print and dye keep the same identity',()=>{
  const {mesh,moves}=street([[0,20],[0,-21],[5,-24],[-43,-20],[4,-29]]);
  const view=streetFrustum();
  view.look(camera,light);
  view.submit(mesh,2);
  assert.equal(mesh.count,3);
  const version=mesh.instanceMatrix.version;
  for(let i=0;i<5;i++){
    const at=instanceSlot(mesh,i);
    assert.equal(at<3,[1,2,4].includes(i));
    assert.equal(mesh.geometry.attributes.ink.getX(at),i+2);
    assert.equal(mesh.instanceColor.getX(at),Math.fround(.1*i));
  }
  view.submit(mesh,2);
  assert.equal(mesh.instanceMatrix.version,version,'unchanged visibility needs no upload');
  const move={nx:1,nz:0,tilt:0,dx:1,lift:.5,dz:0};
  moves[0]({...move,dz:-44});
  moves[4](move);
  view.submit(mesh,2);
  assert.equal(mesh.count,4);
  assert.deepEqual(pose(mesh,0),[1,.5,-24]);
  assert.deepEqual(pose(mesh,4),[5,.5,-29]);
  view.look(null);
  view.submit(mesh,2);
  assert.equal(mesh.count,5);
  layoutInstances(mesh,2);
  assert.equal(mesh.count,2);
  assert.equal(instanceSlot(mesh,0),0);
});

test('a pole outside the picture stays while its shadow reaches the street',()=>{
  const {mesh}=street([[29,-20]]);
  const view=streetFrustum();
  view.look(camera,light);
  view.submit(mesh,10);
  assert.equal(mesh.count,0);
  assert.equal(mesh.visible,false);
  view.look(camera,[.85,.45,0]);
  view.submit(mesh,10);
  assert.equal(mesh.count,1);
  assert.equal(mesh.visible,true);
  view.look(camera,[-.85,.45,0]);
  view.submit(mesh,10);
  assert.equal(mesh.count,0);
});

test('hiding and rediscovering a whole street preserves each placement and refreshes bounds',()=>{
  const {mesh}=street([[6,-21],[-1,-20],[10,-71]]);
  const view=streetFrustum();
  view.look(camera,light);
  mesh.computeBoundingSphere();
  view.submit(mesh,2,()=>true);
  assert.equal(mesh.count,0);
  assert.equal(mesh.boundingSphere,null);
  view.submit(mesh,2,x=>x!==10);
  assert.equal(mesh.count,1);
  assert.deepEqual(pose(mesh,2),[10,0,-71]);
  mesh.computeBoundingSphere();
  assert.ok(mesh.boundingSphere.radius<1);
  view.submit(mesh,2);
  assert.equal(mesh.count,3);
  assert.equal(mesh.boundingSphere,null);
});

test('lamp light and street physics survive unrelated reordering of lenses and poles',()=>{
  const lamps=[[46,-20],[0,-24],[0,41],[0,-33]].map(([x,z])=>({x,y:0,z,nx:1,nz:0}));
  const trees=[[-2,50],[5,-39]].map(([x,z])=>({x,y:0,z,species:'oak',girth:.12}));
  const props=new Map();
  const life=createStreetLife({getLamps:()=>lamps,getTrees:()=>trees,
    physics:{replace:(kind,items)=>props.set(kind,items)}});
  const group=life.group;
  life.update({x:0,z:0});
  life.submit(camera,[.94,.21,0]);
  const poles=group.getObjectByName('Street lamps'),bulbs=group.getObjectByName('Street lamp lenses');
  assert.equal(life.lampCount,4);
  assert.equal(poles.count,3);
  assert.equal(bulbs.count,2);
  assert.equal(props.get('lamp').length,4);
  assert.equal(group.getObjectByName('Street tree trunks').count,1);
  props.get('lamp')[3].draw({nx:0,nz:1,tilt:.3,dx:.5,lift:.2,dz:0});
  life.submit(null);
  assert.equal(poles.count,4);
  assert.equal(bulbs.count,4);
  assert.equal(pose(poles,3)[0],.5);
  assert.deepEqual(pose(bulbs,3),[0,0,0]);
  assert.deepEqual(pose(bulbs,0),[46,0,-20]);
  assert.equal(group.getObjectByName('Street tree trunks').count,2);
  life.dispose();
});

test('limiting an offscreen vehicle never clips an in-frame chassis or its nearby shadow',()=>{
  const lens=new THREE.PerspectiveCamera(57,1.6,.05,216);
  const test=streetFrustum(),body=new THREE.Vector3(),point=new THREE.Vector3();
  let samples=0;
  for(const angle of [0,-.945,1.17,3.18]){
    lens.rotation.set(-.17,angle,.034,'YXZ');
    lens.position.set(17,2,-4);lens.updateMatrixWorld();
    const shot=new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse));
    for(const light of [[0,1,0],[.68,.34,-.65],[-.31,.4,.862],[-.12,.1,.982]]){
      const h=3.25;
      test.look(lens,light,5.5/h);
      for(let i=0;i<1536;i++){
        const a=2.4*i,d=2+(i%97)*.62;
        body.set(lens.position.x+d*Math.sin(a),1,lens.position.z+d*Math.cos(a));
        const visible=test.visible(body,4.5,h);
        for(const edge of [-3,0,3])for(const drop of [0,Math.min(h,9*light[1])]){
          point.copy(body);
          point.x+=edge*Math.sin(i)-drop*light[0]/light[1];
          point.z+=edge*Math.cos(i)-drop*light[2]/light[1];
          point.y+=drop?-.94:.76;
          if(shot.containsPoint(point)){assert.ok(visible);samples++;}
        }
      }
    }
  }
  assert.ok(samples>30000);
});
