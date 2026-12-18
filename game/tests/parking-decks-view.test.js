import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {planDecks,deckSpaces} from '../dist/garage-decks.js';
import {buildDecks} from '../dist/parking-decks-view.js';
import {siteKit} from '../dist/site-model.js';
import {roomPoint} from '../dist/room.js';

test('the skewed lift, shutters, and stripe geometry use the same moving floor as the car',()=>{
  const f={x:-33,z:10,floor:8,street:7.97,kind:'parking',place:{name:'Test'},depth:43,seed:23,
    tx:.8,tz:.6,nx:.6,nz:-.8,skew:.213,ramp:5.5,width:7,lo:-3.5,hi:3.5,lane:.64,joint:0,building:{height:21}};
  planDecks(f,{floors:4,year:1928});f.spaces=deckSpaces(f);
  const kit=siteKit(f),move=buildDecks(kit,f);
  const view=kit.finish(),q=f.lift;
  const cab=view.group.getObjectByName('Garage · vehicle elevator');
  const shutters=Array.from({length:4},(_,i)=>view.group.getObjectByName('Garage · shutter P'+(i+1)));
  assert.ok(!shutters[0].visible && shutters[1].visible);
  q.height=2.6;q.open=0;move();
  assert.ok(shutters.every(door=>door.visible));
  q.height=2*f.rise;q.open=1;move();
  assert.ok(shutters[0].visible && !shutters[2].visible);
  const b=q.start+3;
  const pos=cab.localToWorld(new THREE.Vector3(f.lane,0,b));
  const [x,z]=roomPoint(f,f.lane,b);
  assert.ok(Math.hypot(x-pos.x,z-pos.z,8+2*f.rise-pos.y)<1e-5);
  const allocated=new Set();
  let draws=0;
  view.group.traverse(node=>{
    if(!node.isMesh)return;
    draws++;
    assert.ok(node.geometry.attributes.position.array.every(Number.isFinite));
    for(const t of [node.geometry,node.material]){
      allocated.add(t);t.addEventListener('dispose',()=>allocated.delete(t));
    }
  });
  assert.ok(draws<14);
  view.dispose();
  assert.equal(allocated.size,0);
});
