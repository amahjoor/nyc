import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry} from '../dist/vendor/three.module.min.js';
import {builder} from '../dist/metalwork.js';

test('combined station panels preserve box faces, UVs, normals and order after both tilts',()=>{
  const panels=builder(),original=builder();
  for(const [i,[ax,az]] of [[0,0],[-.159,0],[0,Math.PI/2],[-.171,.613],[1.54,-.49]].entries()){
    const [w,h,d]=[1+.027*i,.013+.17*i,13.29];
    const x=i+32.7,y=i*.507,z=-.72*i;
    const tint=0xaccde9-i*814;
    panels.box(x,y,z,w,h,d,tint,i,ax,az);
    original.add(new BoxGeometry(w,h,d).rotateX(ax).rotateZ(az).translate(x,y,z),tint,i);
  }
  const expected=original.geometry(),actual=panels.geometry();
  for(const attr of ['uv','finish','color'])assert.deepEqual(actual.attributes[attr].array,expected.attributes[attr].array);
  assert.deepEqual(actual.index.array,expected.index.array);
  for(const attr of ['position','normal']){
    const left=actual.attributes[attr].array,right=expected.attributes[attr].array;
    assert.equal(left.length,right.length);
    for(let i=0;i<left.length;i++)assert.ok(Math.abs(left[i]-right[i])<.000005);
  }
  actual.dispose();expected.dispose();
});
