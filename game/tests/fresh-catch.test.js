import test from 'node:test';
import assert from 'node:assert/strict';
import {fixtureFrame,roomModel} from '../dist/room-model.js';
import {freshFish,counterSheet} from '../dist/fresh-catch.js';
import {fittingSheets,sheetOffset} from '../dist/service-art.js';
import {Vector3,Triangle} from '../dist/vendor/three.module.min.js';

test('the four market fish have volume, a forked tail and distinct UV islands on the same sheet',()=>{
  assert.ok(fittingSheets[counterSheet-sheetOffset].url.pathname.endsWith('/counter-prints.webp'));
  const outlines=new Set();
  for(let kind=0;kind<4;kind++){
    const m=roomModel({tx:1,tz:0,nx:0,nz:1,x:0,z:0},0,counterSheet);
    const f=fixtureFrame(m,{a:0,b:0,face:[0,1],w:.6,d:.4});
    freshFish(m,f,kind,0,0,1,.39,0);
    const g=m.buildGeometry(),{position,uv}=g.attributes;
    assert.ok(position.array.every(Number.isFinite));
    assert.ok(g.index.count<840);
    const tail=[],profile=[];
    for(let i=0;i<position.count;i++){
      assert.equal(Math.floor(4*uv.getX(i)),kind);
      assert.equal(Math.floor(4*(1-uv.getY(i))),0);
      profile.push(position.getZ(i));
      if(position.getX(i)>.19)tail.push(position.getZ(i));
    }
    tail.sort((a,b)=>a-b);
    assert.equal(tail.length,4);
    assert.ok(tail[2]-tail[1]>.004);
    g.computeBoundingBox();
    const size=g.boundingBox.getSize(new Vector3());
    assert.ok(size.y>.027 && size.y<.082);
    assert.ok(Math.abs(size.x-.39)<.001 && size.z>.071 && size.z<.19);
    outlines.add(profile.join(','));
    const tri=new Triangle();
    for(let i=0;i<g.index.count;i+=3){
      for(const [j,corner] of [tri.a,tri.b,tri.c].entries())corner.fromBufferAttribute(position,g.index.getX(i+j));
      assert.ok(tri.getArea()>1e-10);
    }
    g.dispose();
  }
  assert.equal(outlines.size,4);
});
