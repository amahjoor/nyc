import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixtureFrame,roomModel} from '../dist/room-model.js';
import {roomPoint} from '../dist/room.js';
import {fittingSheets,sheetOffset,shelfSheet} from '../dist/service-art.js';

test('the print sheet ships with the game and wraps left to right across curved packages on all four walls',()=>{
  const sheet=fittingSheets[shelfSheet-sheetOffset];
  assert.ok(sheet.url.pathname.endsWith('shelf-prints.webp'));
  assert.equal(readFileSync(sheet.url).toString('ascii',8,12),'WEBP');
  for(const tx of [1,-1])for(const skew of [0,.5,-.5]){
    const room={x:0,z:0,nx:0,nz:1,tz:0,tx,skew};
    for(const face of [[0,1],[1,0],[0,-1],[-1,0]]){
      const m=roomModel(room,0),f=fixtureFrame(m,{a:0,b:0,w:1,d:1,face});
      f.wrap(0,0,.4,.2,.3,13);
      const g=m.buildGeometry(),{position:p,uv}=g.attributes;
      const [x,z]=roomPoint(room,...face);
      assert.equal(uv.count,16);
      for(let j=0;j<uv.count;j+=4){
        const dx=p.getX(j+1)-p.getX(j),dz=p.getZ(j+1)-p.getZ(j);
        assert.ok(z*dx-x*dz>0);
        assert.ok(uv.getX(j+1)>uv.getX(j)&&uv.getY(j+2)>uv.getY(j));
        if(j)assert.equal(uv.getX(j-3),uv.getX(j));
      }
      g.dispose();
    }
  }
});
