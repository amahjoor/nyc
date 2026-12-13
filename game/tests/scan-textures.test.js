import test from 'node:test';
import assert from 'node:assert/strict';
import { Texture,Group,MeshStandardMaterial,BoxGeometry,InstancedMesh,Mesh } from '../dist/vendor/three.module.min.js';
import { fitStreetProps,disposeStreetProps } from '../dist/texture-budget.js';

function bitmap(size){
  return {width:size,height:size,closed:0,close(){this.closed++;}};
}

test('a shared scan only resizes and releases each source once, including late loads',async()=>{
  const old=bitmap(2048),resized=bitmap(384);
  const texture=new Texture(old),copy=texture.clone();
  const build=new Group(),g=new BoxGeometry();
  const first=new MeshStandardMaterial({roughnessMap:copy,metalnessMap:texture});
  build.add(new InstancedMesh(g,first,3),new Mesh(g,first));
  const previous=globalThis.createImageBitmap;
  let calls=0;
  globalThis.createImageBitmap=async(image,options)=>{
    calls++;
    assert.equal(image,old);assert.equal(options.resizeWidth,384);
    return resized;
  };
  try{
    await fitStreetProps(build);
    assert.equal(calls,1);
    assert.equal(texture.image,resized);assert.equal(copy.image,resized);
    assert.ok(!texture.flipY && !copy.flipY);
    assert.equal(old.closed,1);assert.equal(resized.closed,0);
    disposeStreetProps(build);
    assert.equal(resized.closed,1);
  }finally{
    if(previous)globalThis.createImageBitmap=previous;else delete globalThis.createImageBitmap;
  }
});

test('a decode fallback can still reference a full-size image shared with a resized source',async()=>{
  const image=bitmap(512),small=bitmap(384),a=new Texture(image),b=new Texture(image);
  const mesh=new Mesh(new BoxGeometry(),new MeshStandardMaterial({map:a,roughnessMap:b}));
  const previous=globalThis.createImageBitmap;
  globalThis.createImageBitmap=async()=>small;
  try{
    await fitStreetProps(mesh);
    assert.equal(image.closed,0);assert.equal(b.image,small);assert.equal(a.image,image);
    disposeStreetProps(mesh);
    assert.equal(image.closed,1);assert.equal(small.closed,1);
  }finally{
    if(previous)globalThis.createImageBitmap=previous;else delete globalThis.createImageBitmap;
  }
});
