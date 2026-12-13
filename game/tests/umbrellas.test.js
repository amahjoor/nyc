import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from '../dist/vendor/three.module.min.js';
import { rainCover, createUmbrellas } from '../dist/umbrella.js';

test('an umbrella follows its owner across signals and leaves interacting hands free',()=>{
  const person={state:'walk',run:{}}, look={height:1.86,member:2};
  const covered=(actor={},pose='walk',from='idle',carry=null,room=-1)=>
    rainCover({...person,...actor},look,pose,from,.3,carry,null,room);
  const shade=covered();
  assert.ok(shade>=0);
  assert.equal(covered({state:'wait'},'idle','walk'),shade);
  assert.equal(covered({state:'cross'}),shade);
  for(const patch of [{run:null},{sitting:true},{visit:{}},{escape:{}},{serviceOwner:{}},
    {talkingTo:{}},{onPhone:true},{state:'drive'},{player:true}]){
    assert.equal(covered(patch),-1);
  }
  assert.equal(covered({},'walk','idle','cup'),-1);
  assert.equal(covered({},'idle','walk',null,0),-1);
  assert.equal(covered({},'walk','jog'),-1);
  assert.equal(covered({},'cycle'),-1);
  const shades=Array.from({length:300},(_,i)=>rainCover(person,{...look,height:1.61+i*.001},'walk',null,0,null,null,-1));
  assert.ok(new Set(shades).size>10);
  assert.ok(shades.filter(x=>x>=0).length<180 && shades.filter(x=>x>=0).length>80);
});

test('one bounded batch keeps the canopies rigid when people turn and change scale',()=>{
  const covers=createUmbrellas(2), {mesh}=covers;
  try {
    const grip=new Vector3(-8,14,5), m=new Matrix4();
    assert.equal(mesh.visible,false);
    covers.begin();
    for(let i=0;i<3;i++)covers.add(i,grip,i*2,1.65+i*.3,1.2);
    covers.end();
    assert.equal(mesh.count,2);
    assert.equal(mesh.visible,true);
    mesh.getMatrixAt(0,m);
    assert.ok(new Vector3().setFromMatrixPosition(m).distanceTo(grip)<1e-5);
    const rim=new Vector3(.56,.62,0).applyMatrix4(m);
    assert.ok(mesh.boundingSphere.containsPoint(rim));
    assert.ok(Math.abs(rim.distanceTo(grip)-Math.hypot(.56,.62)*1.65/1.74)<1e-5);
    const g=mesh.geometry;
    assert.ok(g.index.count/3<1400);
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    assert.equal(g.attributes.position.count,g.attributes.fabric.count);
    covers.begin();covers.end();
    assert.equal(mesh.visible,false);
    assert.equal(mesh.count,0);
  } finally { covers.dispose(); }
});
