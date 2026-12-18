import test from 'node:test';
import assert from 'node:assert/strict';
import { picture, releasePicture, refinePicture } from '../dist/human-mesh.js';

test('near and distant wearers share an upgrade, with safe release while decoding',async t=>{
  const pending=[],closed=[];
  t.mock.method(globalThis,'fetch',async url=>({ok:true,blob:async()=>url}));
  const original=globalThis.createImageBitmap;
  globalThis.createImageBitmap=async(file,{resizeWidth})=>new Promise(resolve=>{
    pending.push(()=>resolve({width:resizeWidth,close(){closed.push(resizeWidth);}}));
  });
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  try{
    const distant={maxEdge:512,distant:true};
    const first=picture('shared.webp',distant);
    assert.equal(picture('shared.webp',distant),first);
    await tick();pending.shift()();await tick();
    assert.equal(first.image.width,192);
    refinePicture(first);refinePicture(first);
    const second=picture('shared.webp',{maxEdge:512});
    assert.equal(first,second);
    releasePicture(first);
    await tick();
    assert.equal(pending.length,1);
    pending.shift()();await tick();
    assert.equal(second.image.width,512);
    assert.deepEqual(closed,[192]);
    releasePicture(first);
    assert.deepEqual(closed,[192]);
    releasePicture(second);
    assert.deepEqual(closed,[192,512]);
    const late=picture('late.webp',distant);
    refinePicture(late);
    await tick();
    pending.pop()();await tick();
    assert.equal(late.image.width,512);
    releasePicture(late);
    pending.shift()();await tick();
    assert.deepEqual(closed,[192,512,512,192]);
  }finally{
    if(original)globalThis.createImageBitmap=original;
    else delete globalThis.createImageBitmap;
  }
});

test('the fit has dyed fabric and flat normals while textures arrive',async t=>{
  t.mock.method(globalThis,'fetch',async url=>({ok:true,blob:async()=>url}));
  const make=globalThis.createImageBitmap,original=globalThis.ImageData;
  globalThis.ImageData=class{constructor(data,w,h){Object.assign(this,{data,width:w,height:h});}};
  globalThis.createImageBitmap=async(_file,{resizeWidth})=>({width:resizeWidth});
  try{
    const fabric=picture('swatch.webp',{maxEdge:384,swatch:0xeaa480});
    const normal=picture('flat.webp',{maxEdge:192,colour:false});
    assert.deepEqual([...fabric.image.data],[234,164,128,255]);
    assert.deepEqual([...normal.image.data],[128,128,255,255]);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(fabric.image.width,384);assert.equal(normal.image.width,192);
    releasePicture(normal);releasePicture(fabric);
  }finally{
    if(original)globalThis.ImageData=original;else delete globalThis.ImageData;
    if(make)globalThis.createImageBitmap=make;else delete globalThis.createImageBitmap;
  }
});