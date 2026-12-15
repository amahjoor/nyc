import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ShaderLib} from '../dist/vendor/three.module.min.js';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {roomLocal} from '../dist/room.js';
import {shopAisle} from '../dist/room-walk.js';
import {fittingSheets,playbillSheet,sheetOffset} from '../dist/service-art.js';

function show(kind,i,tx=1,width=7,d=14){
  const place={kind,id:'show'+i,name:'Majestic',x:i,z:0};
  return planRoom({place,x:0,z:0,width,tx,tz:0,nx:0,nz:1,skew:.278,returns:[{side:tx,length:3.17}]},
    (_,z)=>z>=-d);
}

test('film and theatre seats face the house with space to pass up the aisle',()=>{
  assert.equal(readFileSync(fittingSheets[playbillSheet-sheetOffset].url).toString('ascii',8,12),'WEBP');
  for(const kind of ['cinema','theatre'])for(const tx of [-1,1])for(let i=0;i<6;i++){
    const r=show(kind,i,tx),cinema=kind==='cinema';
    const stage=r.things.find(t=>t.shape===(cinema?'screenWall':'stage'));
    assert.ok(stage && r.seats.length>=4);
    assert.ok(r.things.some(t=>t.shape===(cinema?'popcorn':'programmes')));
    const aisle=shopAisle({plan:r});
    assert.ok(aisle.route({a:0,b:.53},{a:0,b:stage.b-stage.d*.5-.556}));
    for(const s of r.seats){
      assert.equal(s.db,1);
      assert.ok(s.fixture && s.fixture.b<stage.b);
      const gap={a:s.a,b:s.b+.614};
      assert.ok(aisle.route({a:0,b:.7},gap));
    }
    for(const p of r.finish.frames){
      if(p.side===tx)assert.ok(p.b-.422>3.17);
      assert.equal(p.tile<4,cinema);
    }
  }
});

test('projection stays on the silver screen at the floor offset, including in reflected storefronts',()=>{
  for(const tx of [-1,1])for(const streetView of [true,false]){
    const room=show('cinema',2,tx),floor=9.36;
    const group=buildRoom(room,floor,{streetView});
    const screen=group.getObjectByName('Matinee');
    assert.ok(screen);
    const shader={uniforms:{},vertexShader:ShaderLib.basic.vertexShader,fragmentShader:ShaderLib.basic.fragmentShader};
    screen.material.onBeforeCompile(shader);
    const {position,uv}=screen.geometry.attributes;
    for(let j=0;j<4;j++){
      const {a,b}=roomLocal(room,position.getX(j),position.getZ(j));
      assert.ok(Math.abs(b-room.finish.screen.b)<.00001);
      assert.equal(Math.sign(a)*tx,Math.sign(uv.getX(j)-.5));
      assert.ok(Math.abs(position.getY(j)-floor-1.719-(uv.getY(j)-.5)*room.finish.screen.h)<.00001);
    }
    assert.equal(shader.fragmentShader.includes('nycShopPane'),streetView);
    const old=shader.uniforms.reelTime.value;
    group.userData.turnFixtures(.85);
    assert.ok(shader.uniforms.reelTime.value>old+.8);
    let disposed=false;
    screen.material.addEventListener('dispose',()=>disposed=true);
    group.userData.dispose();
    assert.ok(disposed);
  }
});
