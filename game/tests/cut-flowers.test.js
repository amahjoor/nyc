import test from 'node:test';
import assert from 'node:assert/strict';
import {outlines} from '../dist/flower-outlines.js';
import {roomModel} from '../dist/room-model.js';
import {botanicalSheet,flower} from '../dist/cut-flowers.js';
import {fittingSheets,sheetOffset} from '../dist/service-art.js';

test('cut flowers have depth, separate art and no UVs across a tile edge',()=>{
  assert.equal(outlines.length,12);
  assert.ok(fittingSheets[botanicalSheet-sheetOffset].url.pathname.endsWith('/flower-prints.webp'));
  for(let tile=0;tile<12;tile++)for(const n of [8,12,24]){
    const m=roomModel({tx:1,tz:0,nx:0,nz:1,x:0,z:0},0,botanicalSheet);
    const az=tile*Math.PI*.618,tilt=.121*tile;
    flower(m,0,0,1,.08,tile,az,tilt,n);
    const g=m.buildGeometry();
    assert.ok(g.index.count<=n*6*3&&g.index.count>=n*2*3);
    const {position,uv}=g.attributes,levels=[];
    assert.ok(position.array.every(Number.isFinite));
    for(let i=0;i<uv.count;i++){
      assert.equal(Math.floor(4*uv.getX(i)),tile%4);
      assert.equal(Math.floor(4*(1-uv.getY(i))),Math.floor(tile/4));
      const offset=position.getX(i)*Math.cos(az)-position.getZ(i)*Math.sin(az);
      levels.push(offset*Math.sin(tilt)+(position.getY(i)-1)*Math.cos(tilt));
    }
    assert.ok(Math.max(...levels)-Math.min(...levels)>.024);
    g.dispose();
  }
});
