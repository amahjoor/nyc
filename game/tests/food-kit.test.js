import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../dist/vendor/three.module.min.js';
import {tube} from '../dist/food-kit.js';

test('a handle keeps the same cross section through the vertical bend',()=>{
  const path=[[4.3,6.3,0],[6.7,5.76,0],[7.1,3.6,0],[6.5,1.76,0],[4.3,1.6,0]];
  const mesh=tube(path,.5,{sides:8,ry:.62,caps:false,steps:16});
  const {position,normal}=mesh.attributes;
  let last;
  for(let i=0;i<17;i++){
    const p=new Vector3().fromBufferAttribute(position,8*i);
    const opposite=new Vector3().fromBufferAttribute(position,8*i+4);
    assert.ok(Math.abs(p.distanceTo(opposite)-1)<.0001);
    const side=p.sub(opposite);
    if(last)assert.ok(last.dot(side)>.999);
    assert.ok(Math.abs(new Vector3().fromBufferAttribute(normal,8*i).dot(side))>.94);
    last=side;
  }
  mesh.dispose();
});
