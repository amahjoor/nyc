import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {createGraphics} from '../dist/gfx.js';
import {planRoom} from '../dist/interiors.js';
import {counterPath} from '../dist/shop-life.js';
import {stationOpening} from '../dist/salon-detail.js';
import {wallPhotos} from '../dist/shop-prints.js';
import { buildSalonMirrors } from '../dist/salon-mirrors.js';

test('a street camera beside a salon skips offscreen mirrors and reuses the street lighting indoors',()=>{
  const room={x:0,z:0,tx:1,tz:0,nx:0,nz:1,width:6,depth:8,
    things:[{shape:'stylingStation',a:-2.4,w:.48,b:3.4,d:1.36}]};
  const group=new THREE.Group(),camera=new THREE.PerspectiveCamera();
  const indoors=group.userData.indoors={value:0};
  const dispose=buildSalonMirrors(room,0,group),mirrors=group.getObjectByName('Styling mirrors');
  const scene=new THREE.Scene(),original={},calls=[];
  scene.add(group);
  const gfx=createGraphics({scene,camera,renderer:{info:{render:{}},setPixelRatio(){},setSize(){},shadowMap:{}}});
  const lighting=c=>{
    const list=[];
    scene.traverseVisible(o=>{
      if(o.isLight && c.layers.test(o.layers))list.push([o.type,o.castShadow]);
    });
    return list.sort();
  };
  const outside=lighting(camera);
  const renderer={isWebGLRenderer:true,xr:{enabled:true},shadowMap:{autoUpdate:true},
    state:{buffers:{depth:{setMask(){}}}},clear(){},
    getRenderTarget:()=>original,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    setRenderTarget(target){this.target=target;},
    render(s,c){
      assert.ok(c.userData.salonReflection);
      assert.ok(outside.length>=4);
      assert.deepEqual(lighting(c),outside,'same light and shadow counts keep the street shader programs valid');
      calls.push(s);
    }};
  camera.position.set(0,1.66,.46);
  camera.updateMatrixWorld();
  try{
    mirrors.onBeforeRender(renderer,scene,camera);
    assert.equal(calls.length,0);
    camera.position.z=-1.89;
    camera.updateMatrixWorld();
    indoors.value=1;
    mirrors.onBeforeRender(renderer,scene,camera);
    assert.deepEqual(calls,[scene]);
    assert.equal(indoors.value,1);
    assert.equal(renderer.target,original);
    assert.ok(mirrors.visible && renderer.shadowMap.autoUpdate && renderer.xr.enabled);
    assert.deepEqual(lighting(camera),outside);
  }finally{dispose();gfx.dispose();}
});

test('looking through the shop front reflects stations but a wall, distant pass or rear view does not',()=>{
  for(const skew of [0,.43,-.61]){
    const room={x:34,z:7,tx:0,tz:-1,nx:1,nz:0,skew,width:7,depth:10,
      things:[{shape:'stylingStation',a:-3,w:.48,b:2.67,d:1.36}]};
    const point=(a,b)=>new THREE.Vector3(room.x-b,1.65,room.z-a-b*skew);
    const group=new THREE.Group(),camera=new THREE.PerspectiveCamera(50,1,.1,100);
    const indoors=group.userData.indoors={value:0};
    const dispose=buildSalonMirrors(room,0,group),mesh=group.getObjectByName('Styling mirrors');
    const scene=new THREE.Scene(),calls=[];
    scene.add(group);scene.updateMatrixWorld();
    const shader={vertexShader:'#include <project_vertex>',fragmentShader:'#include <opaque_fragment>',uniforms:{}};
    mesh.material.onBeforeCompile(shader);
    const renderer={isWebGLRenderer:true,xr:{enabled:false},shadowMap:{autoUpdate:true},
      state:{buffers:{depth:{setMask(){}}}},clear(){},
      getRenderTarget:()=>null,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
      setRenderTarget(target){this.target=target;},
      render(s,c){
        assert.ok(c.userData.salonReflection);
        assert.equal(indoors.value,2);
        assert.equal(s.matrixWorldAutoUpdate,false);
        assert.ok(c.projectionMatrix.elements.every(Number.isFinite));
        const target=this.target,viewport=target.viewport;
        assert.ok(target.scissorTest && target.scissor.equals(viewport));
        assert.ok(viewport.z>0 && viewport.z<=target.width);
        assert.ok(viewport.w>0 && viewport.w<=target.height);
        const q=point(-3.107,2.67);
        const sample=q.clone().applyMatrix4(shader.uniforms.salonProject.value);
        const expected=q.clone().project(c);
        for(const [uv,ndc,pixels,total] of [
          [sample.x,expected.x,viewport.z,target.width],
          [sample.y,expected.y,viewport.w,target.height]
        ]){
          assert.ok(uv>0 && uv<pixels/total);
          assert.ok(Math.abs(uv*total-(.5+.5*ndc)*pixels)<.001);
        }
        calls.push(s);
      }};
    const look=(a,b,to=-3.107)=>{
      camera.position.copy(point(a,b));camera.lookAt(point(to,2.67));
      camera.updateMatrixWorld();mesh.onBeforeRender(renderer,scene,camera);
      assert.equal(indoors.value,0);
      assert.equal(scene.matrixWorldAutoUpdate,true);
      assert.equal(renderer.target??null,null);
      assert.ok(mesh.visible);
    };
    try{
      look(0,-12);look(7,-1);look(-3.46,-2);look(.23,-1,8);
      assert.equal(calls.length,0);
      look(.04,-2);
      assert.deepEqual(calls,[scene]);
    }finally{dispose();}
  }
});

test('four salon plans fit station lights, sinks, mirrors and seats to the lot',()=>{
  const profiles=new Set(),pitches=new Set(),portraits=new Set();
  for(const kind of ['barber','salon'])for(let x=0;x<16;x++)for(const width of [4,7]){
    const r=planRoom({x,z:0,nx:0,nz:1,tx:1,tz:0,width,place:{name:'Studio',x,z:0,kind}});
    const stations=r.things.filter(t=>t.shape==='stylingStation');
    assert.ok(counterPath(r,[r.staff[r.register.clerk]]));
    assert.ok(stations.length>=3);
    profiles.add(r.finish.opening);
    const pitch=stations[1].b-stations[0].b;
    pitches.add(pitch.toFixed(2));
    for(const [i,t] of stations.entries()){
      assert.ok(Math.abs(t.b-stations[0].b-i*pitch)<1e-6);
      assert.ok(r.seats.some(s=>s.b===t.b && s.fixture.shape==='cuttingChair'));
      assert.ok(stationOpening(t).every(([u,y])=>Math.abs(u)<t.d*.5 && y>1 && y<2.48));
    }
    const {sheet,prints}=wallPhotos(r);
    portraits.add(sheet+'-'+prints[0].tile);
    const solids=r.things.filter(t=>t.solid);
    for(const [i,t] of solids.entries())for(const v of solids.slice(i+1)){
      assert.ok(Math.abs(t.a-v.a)>=(t.w+v.w)*.5-.005 || Math.abs(t.b-v.b)>=(t.d+v.d)*.5-.005);
    }
  }
  assert.equal(profiles.size,4);
  assert.equal(pitches.size,4);
  assert.ok(portraits.size>=4);
});
