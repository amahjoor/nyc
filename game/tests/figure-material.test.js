import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial,MeshDepthMaterial,Texture,TextureLoader,Vector4,ShaderLib} from '../dist/vendor/three.module.min.js';
import {skinMaterial} from '../dist/people-figures.js';

function dress(surfaces,hatLayer=0,colour=true,maxTextures=16,close=false){
  const slots=key=>Array.from({length:Math.max(-1,...surfaces.map(p=>p[key]))+1},()=>new Texture());
  const values=surfaces.map((_,i)=>new Vector4(i));
  const wardrobe={surfaces,hatLayer,maps:slots('map'),normals:slots('normal'),
    dyes:values,bases:values,fabric:surfaces.map((_,i)=>-i)};
  const brim=hatLayer?{origin:[0,1.68,0],shape:[0,.1,.12,.115]}:null;
  const material=colour?new MeshStandardMaterial():new MeshDepthMaterial();
  skinMaterial(material,null,null,colour,wardrobe,brim,close?new Texture():null,null,null);
  const {vertexShader,fragmentShader}=colour?ShaderLib.standard:ShaderLib.depth;
  const shader={uniforms:{},vertexShader,fragmentShader};
  material.onBeforeCompile(shader,{isWebGLRenderer:close,capabilities:{maxTextures}});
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
  assert.equal(mobile.key,dress(full).key);
  assert.equal(mobile.fragmentShader,dress(full).fragmentShader);
  assert.equal(desktop.fragmentShader,dress(full,0,true,32).fragmentShader);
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

test('a spare print binding keeps four cloth normal maps on a 16-unit device',()=>{
  const cut=Array.from({length:4},(_,i)=>({map:i,normal:i,roughness:.7}));
  const jacket=dress(cut);
  assert.deepEqual(jacket.uniforms.uPanels.value.map(v=>v.y),[0,1,2,3,-1]);
  assert.equal(jacket.uniforms.uWear4.value,jacket.wardrobe.normals[3]);
  assert.equal(jacket.uniforms.uWear3.value,jacket.wardrobe.maps[3]);
  assert.match(jacket.fragmentShader,/panel.y==3.\)texel=texture2D\(uWear4,vNormalMapUv\)/);
  assert.equal(Object.keys(jacket.uniforms).filter(k=>/^uWear|^uNormal/.test(k)).length,7);
  assert.equal((jacket.fragmentShader.match(/uniform sampler2D uWear4;/g)||[]).length,1);
  const threePrints=dress([...cut,{map:2,normal:4,roughness:.6}].map(s=>({...s,map:s.map%3})));
  assert.equal(threePrints.uniforms.uWear3.value,threePrints.wardrobe.normals[4]);
  assert.equal(threePrints.uniforms.uWear4.value,threePrints.wardrobe.normals[3]);
});

test('salon hair alone needs neither clothing arrays nor garment samplers',()=>{
  const hair=dress([]);
  assert.equal(hair.material.normalMap,null);
  assert.equal(hair.uniforms.uFabric,undefined);
  assert.equal(hair.uniforms.uPanels,undefined);
  assert.doesNotMatch(hair.fragmentShader,/uWear/);
});

test('close hands share one data map and leave room for clothing on a 16-unit device',t=>{
  t.mock.method(TextureLoader.prototype,'load',url=>Object.assign(new Texture(),{name:url}));
  const coat=Array.from({length:5},(_,i)=>({map:i,normal:i,roughness:.7}));
  const close=layers=>dress(layers,0,true,16,true);
  const five=close(coat),four=close(coat.slice(0,4));
  assert.match(five.uniforms.handMap.value.name,/hand-detail\.png$/);
  assert.notEqual(five.uniforms.handMap.value.colorSpace,five.uniforms.faceMap.value.colorSpace);
  assert.equal(five.uniforms.handMap.value,four.uniforms.handMap.value);
  assert.equal(five.fragmentShader,four.fragmentShader);
  assert.equal(five.uniforms.uWear4.value,five.wardrobe.maps[4]);
  assert.deepEqual(five.uniforms.uPanels.value.map(v=>v.y),[0,1,-1,-1,-1]);
  assert.deepEqual(four.uniforms.uPanels.value.map(v=>v.y),[0,1,2,-1,-1]);
  assert.equal(four.uniforms.uWear4.value,four.wardrobe.normals[2]);
  assert.equal(dress(coat,0,false,16,true).uniforms.handMap,undefined);
  assert.equal(dress(coat).uniforms.handMap,undefined);
  assert.equal(dress(coat,0,true,32,true).uniforms.uPanels.value[4].y,4);
});
