import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial,ShaderLib} from '../dist/vendor/three.module.min.js';
import {shared} from '../dist/gfx-common.js';
import {lightHuman,roomLightAt,updateHumanLights} from '../dist/human-light.js';

function shaderFor(kind){
  const material=lightHuman(new MeshStandardMaterial(),kind);
  const {vertexShader,fragmentShader}=ShaderLib.standard;
  const shader={vertexShader,fragmentShader,uniforms:{}};
  material.onBeforeCompile(shader);
  material.dispose();
  return shader;
}

test('the player and crowd share one movable fluorescent strip with the street state off',()=>{
  for(const kind of ['crowd','skin','hair']){
    const s=shaderFor(kind);
    assert.equal(s.uniforms.figureRail,shared.uNycRailBand);
    assert.match(s.fragmentShader,/dot\(figureRail.xy,P.xz\)/);
  }
});

const room={x:0,z:0,nx:0,nz:1,tx:1,tz:0,width:6,depth:9,skew:.21,
  wall:'#eee9dc',light:{power:62},returns:[{side:-1,length:3.71},{side:1,length:6.88}]};

test('a corner window stays on the same physical wall when the plan is mirrored',()=>{
  const mirror={...room,tx:-1,skew:-room.skew,returns:room.returns.map(w=>({...w,side:-w.side}))};
  const player=shaderFor('skin'),crowd=shaderFor('crowd');
  const frame=player.uniforms.figureWindows.value;
  const person={x:3.5,y:5,z:-7};
  try{
    assert.equal(frame,crowd.uniforms.figureWindows.value);
    for(const plan of [room,mirror]){
      updateHumanLights([{plan,floor:5}],person);
      assert.deepEqual(frame[0].toArray().slice(0,3),[3.71,6.88,1]);
      assert.equal(player.uniforms.figureRoom.value,0);
      assert.equal(roomLightAt(person.x,person.y,person.z),0);
      assert.equal(roomLightAt(-person.x,person.y,person.z),-1);
      assert.equal(roomLightAt(person.x,person.y+4,person.z),-1);
    }
  }finally{updateHumanLights(null,null);}
  assert.equal(player.uniforms.figureRoom.value,-1);
});

test('unloading a corner shop removes both side lights and changes the wall bounce',()=>{
  const shader=shaderFor('crowd'),slots=shader.uniforms.figureWindows.value;
  try{
    updateHumanLights([{plan:room,floor:5}]);
    const pale=slots[0].w;
    const bar={...room,light:{power:31},wall:'#341c14',returns:[]};
    updateHumanLights([{plan:bar,floor:5}]);
    assert.deepEqual(slots[0].toArray().slice(0,3),[0,0,.5]);
    assert.ok(pale>slots[0].w);
    updateHumanLights([{plan:room,floor:5}]);
    assert.equal(slots[0].w,pale);
  }finally{updateHumanLights(null,null);}
});

test('instanced meals and the diners use the same visible rooms, including off the player floor',async()=>{
  const {carriedItems}=await import('../dist/carried-items.js');
  const props=carriedItems(3,false,true);
  try{
    const {vertexShader,fragmentShader}=ShaderLib.standard;
    const meal={vertexShader,fragmentShader,uniforms:{}};
    props.ensure('drink-latte');
    props.group.getObjectByName('drink-latte').material.onBeforeCompile(meal);
    const people=shaderFor('crowd').uniforms;
    for(const name of ['figureFrame','figureLamps','figureTint','figureWindows','figureNight']){
      assert.equal(meal.uniforms[name].value,people[name].value);
    }
    const count=meal.uniforms.visibleShops;
    const bar={...room,x:8,light:{power:31}};
    updateHumanLights([{plan:bar,floor:5},{plan:room,floor:1}]);
    assert.equal(count.value,2);
    assert.equal(roomLightAt(8,5.8,-4),0);
    assert.equal(roomLightAt(0,1.71,-3),1);
    assert.equal(meal.uniforms.figureWindows.value[1].z,1);
    updateHumanLights(null);
    assert.equal(count.value,0);
  }finally{props.dispose();updateHumanLights(null);}
});

test('the contact shader only compresses cloth against a floor, never against a seat',()=>{
  const skin=shaderFor('crowd').vertexShader;
  assert.match(skin,/fract\(aAnim\.w\)<\.25 && transformed\.y<\.009/);
  assert.match(skin,/vFigure=vec3\(vec2\(floor\(aAnim\.w\)/);
  assert.ok(skin.includes('floor(mod(aAnim.w,.5)*4096.+.5)'));
  assert.ok(shaderFor('crowd').fragmentShader.includes('stainMask(pos,mod(vFigure.z,32.))'));
  const jacket=shaderFor('garment').vertexShader;
  assert.ok(!jacket.includes('aAnim.w') && jacket.includes('float pinch'));
});
