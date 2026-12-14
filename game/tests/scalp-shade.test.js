import test from 'node:test';
import assert from 'node:assert/strict';
import {ATLAS} from '../dist/human-crowd.js';
import {cutUV,scalpTile,scalpResponse} from '../dist/scalp-shade.js';

test('hairline coverage survives the crowd bitmap without changing dye across the nape seam',()=>{
  const row=[],twin=[];
  for(const u of [0,.1,.24,.364,.5]){
    let last=-1,light=1;
    for(let i=0;i<=255;i++){
      const d=i/255;
      scalpResponse(d,u,row);
      scalpResponse(d,1-u,twin);
      const quantized=Math.round(row[2]*255);
      assert.ok(quantized>=last && quantized>=224 && quantized<=255);
      assert.ok(Math.abs((quantized-224)/31-d)<=.017);
      assert.ok(row[0]*row[1]<=light && row[0]*row[1]>=0);
      assert.ok(Math.abs(row[1]-twin[1])<1e-6);
      light=row[0]*row[1];last=quantized;
    }
    assert.equal(last,255);
    assert.equal(row[0],0);
  }
});

test('the fitted cut stays inside its atlas tile at both sides of the nape',()=>{
  const [x,y,w,h]=scalpTile,remap=cutUV(ATLAS);
  for(const s of [0,.5,1])for(const t of [0,.5,1]){
    const [u,v]=remap(s,t);
    assert.ok(u*ATLAS>=x+2 && u*ATLAS<=x+w-2);
    assert.ok(v*ATLAS>=y+2 && v*ATLAS<=y+h-2);
  }
  assert.deepEqual(remap(.5,.5),[(x+w/2)/ATLAS,(y+h/2)/ATLAS]);
  assert.ok(remap(0,0)[1]>remap(0,1)[1]);
});
