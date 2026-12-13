import test from 'node:test';
import assert from 'node:assert/strict';
import { indexFootprints } from '../dist/places.js';
import { StreetReflections, bindReflections } from '../dist/street-reflections.js';

const floor=()=>6.25,focus={x:0,z:0};
const block=height=>indexFootprints([
  {polygon:[[-10,8],[21,8],[21,18],[-10,18]],height},
  {polygon:[[-1,-1],[1,-1],[1,1],[-1,1]],height:1},
]);
function binding(){
  const shader={uniforms:{},fragmentShader:''};
  bindReflections(shader);
  return shader.uniforms;
}

test('survey edges include the ground elevation and roof, keep a stable origin and refresh after streaming',()=>{
  const field=new StreetReflections(),a=block(24),b=block(49),u=binding();
  try{
    assert.ok(field.update(focus,a,floor));
    assert.equal(field.count,4,'ignore the low island');
    assert.equal(u.blockWalls.value,field.texture);
    assert.deepEqual(u.blockOrigin.value.toArray(),[-128,-128,1]);
    const {data}=field,origin=(128*256+128)*2,wall=2*256*256;
    assert.equal(data[origin],8);
    assert.equal(data[origin+1],0);
    assert.deepEqual(Array.from(data.slice(wall,wall+7)),[118,136,1,0,31,6.25,24]);
    assert.equal(field.update({x:1,z:8},b,floor,true,.1),false);
    assert.equal(field.update(focus,b,floor,true,1),true);
    assert.equal(data[wall+6],49);
    assert.equal(field.update({x:37,z:0},b,floor,true,1.1),true);
    assert.equal(u.blockOrigin.value.x,-96);
    assert.equal(field.update(focus,b,floor,false,1.2),false);
    assert.equal(u.blockOrigin.value.z,0);
  }finally{field.dispose();}
  assert.equal(u.blockWalls.value,null);
});

test('resuming a suspended view restores its wall texture even after another renderer drew a different block',()=>{
  const one=new StreetReflections(),two=new StreetReflections(),u=binding(),a=block(26);
  try{
    one.update(focus,a,floor);
    one.update(focus,a,floor,false);
    two.update({x:-55,z:0},a,floor);
    assert.equal(u.blockWalls.value,two.texture);
    assert.equal(one.update(focus,a,floor),false);
    assert.deepEqual(u.blockOrigin.value.toArray(),[-128,-128,1]);
    assert.equal(u.blockWalls.value,one.texture);
  }finally{two.dispose();one.dispose();}
  assert.equal(u.blockOrigin.value.z,0);
});
