import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from '../dist/vendor/three.module.min.js';
import {createShotMeter,shotAnchor} from '../dist/shot-meter.js';
import {shotTiming} from '../dist/basketball.js';

test('the shot arc follows the shooter, clears the screen edge and stays in frame in first person',()=>{
  const camera=new PerspectiveCamera(60,16/9,.05,200);
  camera.position.set(0,1.6,4);
  camera.updateMatrixWorld();
  const anchor=(x,y=0,z=0,first=false)=>shotAnchor(camera,{x,y,z},first,1280,720);
  const middle=anchor(0),right=anchor(1),jump=anchor(1,.4);
  assert.ok(middle.x>640 && right.x>middle.x+100);
  assert.ok(jump.y<right.y-50);
  assert.equal(anchor(0,0,5),null);
  const edge=anchor(4);
  assert.ok(edge.x+62*edge.scale<=1280);
  for(const [w,h] of [[1280,720],[320,540],[704,322]]){
    const a=shotAnchor(camera,{x:1,y:1,z:4},true,w,h);
    assert.ok(a.x>w*.5 && a.x+62*a.scale<w && a.y>97*a.scale && a.y+97*a.scale<h);
  }
});

test('local input advances between packets and settles to the actual release, then clears',()=>{
  const nodes={};
  const $=id=>nodes[id]??={classList:{toggle(){}},style:{},setAttribute(k,v){this[k]=v;}};
  const bar=createShotMeter($),target=shotTiming(6);
  const shooter={charge:0};
  bar.clear();
  bar.sample(.04,shooter,6,true,true,true);
  assert.equal($('shot-arc')['aria-valuenow'],4);
  shooter.charge=.01;
  bar.sample(.05,shooter,6,true,true,true);
  assert.equal($('shot-arc')['aria-valuenow'],9);
  bar.sample(.02,shooter,6,false,true,true);
  assert.equal($('shot-feedback').textContent,'Early');
  shooter.delivery={kind:'release',power:target};
  bar.sample(.07,shooter,6,false,true,true);
  assert.equal($('shot-feedback').textContent,'On time');
  assert.equal($('shot-tip').transform,$('shot-mark').transform);
  bar.sample(.62,shooter,6,false,true,false);
  assert.ok($('shot-arc').hidden);
  bar.sample(.1,{charge:.9,gather:{}},6,true,false,true);
  bar.sample(.02,{delivery:{kind:'release',power:.9}},6,false,false,true);
  assert.equal($('shot-feedback').textContent,'Late');
  bar.clear();
  assert.ok($('shot-arc').hidden);
  assert.equal($('shot-feedback').textContent,'');
});
