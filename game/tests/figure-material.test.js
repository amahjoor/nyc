import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial,MeshDepthMaterial,Texture,Vector4,ShaderLib} from '../dist/vendor/three.module.min.js';
import {skinMaterial} from '../dist/people-figures.js';

function dress(surfaces,hatLayer=0,colour=true,maxTextures=16){
  const slots=key=>Array.from({length:Math.max(-1,...surfaces.map(p=>p[key]))+1},()=>new Texture());
  const values=surfaces.map((_,i)=>new Vector4(i));
  const wardrobe={surfaces,hatLayer,maps:slots('map'),normals:slots('normal'),
    dyes:values,bases:values,fabric:surfaces.map((_,i)=>-i)};
  const brim=hatLayer?{origin:[0,1.68,0],shape:[0,.1,.12,.115]}:null;
  const material=colour?new MeshStandardMaterial():new MeshDepthMaterial();
  skinMaterial(material,null,null,colour,wardrobe,brim,null,null,null);
  const {vertexShader,fragmentShader}=colour?ShaderLib.standard:ShaderLib.depth;
  const shader={uniforms:{},vertexShader,fragmentShader};
  material.onBeforeCompile(shader,{capabilities:{maxTextures}});
  return {...shader,key:material.customProgramCacheKey(),wardrobe,material};
}

const shirt={map:0,normal:-1,roughness:.85};
const shoes={map:1,normal:0,roughness:.5};
const cap={map:2,normal:1,roughness:.85};
const full=[shirt,shoes,shirt,cap,{map:3,normal:2,roughness:.77}];

test('a new cut, number of layers, shoe finish, and brim can all reuse one street program',()=>{
  for(const colour of [true,false]){
    const bare=dress([shirt],0,colour);
    const hatted=dress(full,4,colour);
    assert.equal(bare.key,hatted.key);
    assert.equal(bare.vertexShader,hatted.vertexShader);
    assert.equal(bare.fragmentShader,hatted.fragmentShader);
    assert.equal(bare.uniforms.uHatLayer.value,0);
    assert.equal(hatted.uniforms.uHatLayer.value,4);
    assert.equal(bare.uniforms.uShape.value.z,0);
    assert.equal(hatted.uniforms.uShape.value.z,.12);
    if(!colour)continue;
    assert.equal(bare.material.normalMap,bare.wardrobe.maps[0]);
    assert.equal(hatted.material.normalMap,hatted.wardrobe.normals[0]);
    assert.equal(hatted.uniforms.uNormal1.value,hatted.wardrobe.normals[1]);
    assert.equal(hatted.uniforms.uWear3.value,hatted.wardrobe.maps[3]);
    assert.deepEqual(hatted.uniforms.uPanels.value.map(v=>v.toArray()),
      full.map(p=>[p.map,p.normal,p.roughness]));
    for(const key of ['uDyes','uBases','uPanels','uFabric']){
      assert.equal(bare.uniforms[key].value.length,hatted.uniforms[key].value.length);
    }
    assert.equal(bare.uniforms.uFabric.value[5],0);
  }
});

test('five distinct textures retain every print and stay within the mobile sampler budget',()=>{
  const coat=Array.from({length:5},(_,i)=>({map:i,normal:i,roughness:.7}));
  const mobile=dress(coat),desktop=dress(coat,0,true,32);
  assert.notEqual(mobile.key,dress(full).key);
  assert.equal(dress(coat,0,false).key,dress(full,4,false).key);
  for(const d of [desktop,mobile]){
    assert.equal(d.uniforms.uWear4.value,d.wardrobe.maps[4]);
    assert.equal(d.uniforms.uPanels.value[4].x,4);
  }
  assert.deepEqual(mobile.uniforms.uPanels.value.map(v=>v.y),[0,1,2,-1,-1]);
  assert.equal(mobile.uniforms.uNormal3,undefined);
  assert.equal(desktop.uniforms.uNormal4.value,desktop.wardrobe.normals[4]);
  assert.equal(desktop.uniforms.uPanels.value[4].y,4);
});

test('salon hair alone needs neither clothing arrays nor garment samplers',()=>{
  const hair=dress([]);
  assert.equal(hair.material.normalMap,null);
  assert.equal(hair.uniforms.uFabric,undefined);
  assert.equal(hair.uniforms.uPanels,undefined);
  assert.doesNotMatch(hair.fragmentShader,/uWear/);
});
