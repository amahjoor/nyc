import test from 'node:test';
import assert from 'node:assert/strict';
import {fixtureFrame,roomModel} from '../dist/room-model.js';
import {mezze} from '../dist/mezze.js';

test('each plate fits inside the smallest glass service bay and has a distinct profile',()=>{
  const room={x:0,z:0,nx:0,nz:1,tx:1,tz:0,skew:0,finish:{sheet:17}},profiles=new Set();
  for(const plate of ['salad','hummus','bread','falafel','rice','kebab']){
    const m=roomModel(room,0);
    const f=fixtureFrame(m,{a:0,b:0,face:[0,-1],w:.45,d:.55});
    mezze(m,f,0,.022,1.064,plate,2451);
    const g=m.buildGeometry(),{position:p,uv}=g.attributes;
    try{
      assert.ok(g.index.array.every(i=>i<p.count),plate);
      assert.ok(uv.array.every(x=>Number.isFinite(x)&&x<=1));
      for(let k=0;k<p.count;k++){
        assert.ok(Math.abs(p.getX(k))<.18 && Math.abs(p.getZ(k))<.198,plate);
        assert.ok(p.getY(k)>=1.062 && p.getY(k)<1.373,plate);
      }
      profiles.add([p.count,...new Set(Array.from(uv.array,x=>Math.round(x*4)))].join());
    }finally{g.dispose();}
  }
  assert.equal(profiles.size,6);
});
