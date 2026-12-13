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
