import test from 'node:test';
import assert from 'node:assert/strict';
import {fabricFor} from '../dist/fabric-light.js';
import {lightHuman} from '../dist/human-light.js';
import {streetWardrobe} from '../dist/human-crowd.js';
import {MeshStandardMaterial,ShaderLib} from '../dist/vendor/three.module.min.js';

const polo={kind:'garment',slot:'top',id:'service-polo',map:'stripe.webp'};
const chinos={kind:'garment',slot:'bottom',id:'broadcloth-trousers',map:'wool.webp'};
const boot={kind:'shoes',id:'welt-ankle-boots',map:'welt.webp'};

test('cloth response is independent of dye or colour and excludes rigid parts and flared hems',()=>{
  assert.ok(fabricFor(polo)>0);
  assert.ok(fabricFor(chinos)<0);
  for(const piece of [boot,{...chinos,id:'bias-full-skirt'},{...polo,sheer:true},
    {...polo,kind:'eyes'},{kind:'trim'},{kind:'hair'},{kind:'skin'}])assert.equal(fabricFor(piece),0);
  assert.ok(fabricFor({...polo,id:'nightshift-knit'})>fabricFor({...polo,id:'leather-jacket'}));
  const design={top:polo.id,bottom:chinos.id};
  const pieces=[{...polo,ownColour:true},boot,chinos];
  const {wardrobe}=streetWardrobe(pieces,design,{colours:{}},new URL('../dist/human/',import.meta.url));
  assert.deepEqual(wardrobe.map(s=>s.fabric),[1,0,-1]);
});

function surface(kind,cut){
  const material=lightHuman(new MeshStandardMaterial(),kind,undefined,false,false,cut);
  const {vertexShader,fragmentShader}=ShaderLib.standard;
  const shader={vertexShader,fragmentShader,uniforms:{}};
  material.onBeforeCompile(shader);
  return {...shader,key:material.customProgramCacheKey()};
}

test('shader variant, layer zero and material selection stay in sync across both skinning paths',()=>{
  const crowd=surface('crowd',[1,0,-1]);
  assert.deepEqual([...crowd.uniforms.uFabric.value],[0,1,0,-1]);
  const player=surface('garment',fabricFor(polo));
  assert.equal(player.uniforms.uFabric.value,1);
  assert.match(player.vertexShader,/attribute float aBinding/);
  assert.doesNotMatch(crowd.vertexShader,/attribute float aBinding/);
  assert.match(crowd.vertexShader,/vLayer>0\?aSurface\.y\/255\.:0\./);
  assert.notEqual(player.key,surface('garment',0).key);
  assert.equal(player.key,surface('garment',-1).key);
  const skin=surface('skin',0);
  assert.ok(!skin.uniforms.uFabric);
  for(const {vertexShader,fragmentShader} of [crowd,player]){
    const project=vertexShader.indexOf('#include <project_vertex>');
    const folds=vertexShader.indexOf('vDrape=');
    assert.ok(folds>vertexShader.indexOf('#include <skinnormal_vertex>') && folds<project);
    assert.ok(fragmentShader.indexOf('#include <normal_fragment_maps>')<fragmentShader.indexOf('float height=vDrape'));
    assert.ok(fragmentShader.indexOf('float height=vDrape')<fragmentShader.indexOf('#include <lights_physical_fragment>'));
    assert.doesNotMatch(fragmentShader,/uniform sampler\w+ \w*[Ff]abric/);
  }
});
