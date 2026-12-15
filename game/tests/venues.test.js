import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ShaderLib} from '../dist/vendor/three.module.min.js';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {populateShop} from '../dist/shop-life.js';
import {recital,pressedKeys} from '../dist/recital.js';
import {pianoKey} from '../dist/piano-layout.js';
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
    const pit=r.things.find(t=>t.shape==='grandPiano');
    if(!cinema)assert.ok(pit);
    const front=pit || stage;
    assert.ok(aisle.route({a:0,b:.53},{a:0,b:front.b-front.d*.5-.556}));
    for(const s of r.seats){
      if(s.recital){
        assert.equal(s.da,tx);
        assert.ok(aisle.route({a:0,b:.7},{a:s.a,b:s.b-.731}));
        continue;
      }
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

test('the resident performer presses the written keys and releases them on standing up',()=>{
  for(const tx of [1,-1]){
    const plan=show('theatre',4,tx),floor=6.37;
    const group=buildRoom(plan,floor,{streetView:true});
    const view={plan,group,floor,actors:[],occupied:new Set()};
    populateShop(view);
    const {recital:clock,turnFixtures}=group.userData;
    const actor=clock.performer,t=plan.things.find(t=>t.shape==='grandPiano');
    assert.ok(actor.sitting && view.occupied.has(actor.spot));
    assert.ok(view.occupied.size<plan.seats.length);
    const position=group.getObjectByName('Joinery, furniture and merchandise').geometry.attributes.position;
    const base=position.array.slice();
    const head=actor.piano.playhead;
    for(const [index,at] of [[0,0],[0,.213],[0,recital().left[0].at],[1,.59],[1,recital(1).right.at(-1).at]]){
      head.index=index;head.time=at;
      turnFixtures(.003);
      const active=[];
      pressedKeys(head,(n,down)=>active.push({k:pianoKey(n.key),down,dip:0}));
      assert.ok(active.length>0);
      for(let j=0;j<position.count;j++){
        const dy=base[j*3+1]-position.getY(j);
        if(dy<.0001)continue;
        const {b}=roomLocal(plan,base[j*3],base[j*3+2]);
        const key=active.find(({k})=>Math.abs(b-t.b-k.x)<k.width*.5+.0001);
        assert.ok(key,'only the written levers may move');
        key.dip=Math.max(key.dip,dy);
      }
      for(const {k,down,dip} of active)assert.ok(Math.abs(dip-down*k.travel)<.00002);
      assert.equal(position.updateRanges.length,1);
    }
    actor.sitting=false;
    turnFixtures(.03);
    assert.deepEqual(position.array,base);
    const version=position.version;
    turnFixtures(.24);
    assert.equal(position.version,version);
    group.userData.dispose();
  }
  assert.ok(!show('theatre',2,1,5.44,6.45).finish.recital);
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
