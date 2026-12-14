import assert from 'node:assert/strict';
import test from 'node:test';
import {roomModel} from '../dist/room-model.js';
import {supperCabinet} from '../dist/supper-cabinets.js';
import {signLine} from '../dist/sign-line.js';

test('counter lettering reads in both directions of the shop frame',()=>{
  for(const right of [-1,1]){
    const char='ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789 $-./';
    const points=[];
    signLine({right,quad:(a,b,c,d)=>points.push(a,b,c,d)},
      {point:(...p)=>p},char,0,.12,1,2,.037);
    assert.ok(points.length>char.length*8);
    assert.ok(points.every(([x,z,h])=>Math.abs(x)<1&&z===.12&&h>.99&&h<1.05));
    assert.ok(points[0][0]*right>points.at(-1)[0]*right);
  }
});

test('crushed ice and stocked cabinets fit the planned footprint on either wall',()=>{
  for(const [shape,supper] of [['iceBar','oyster'],['iceBar','yacht'],['wineHutch','osteria'],['serviceBuffet','zinc']]){
    for(const s of [-1,1]){
      const room={tx:s,tz:0,nx:0,nz:1,x:0,z:0};
      const m=roomModel(room,0,15);
      const t={a:0,b:0,shape,face:[-s,0],w:.71,d:shape==='iceBar'?2.05:1.41,
        h:shape==='iceBar'?1.28:2.44,more:{seed:311}};
      assert.ok(supperCabinet(m,t,{supper,feature:'#443122',accent:'#c57b2a'}));
      const g=m.buildGeometry();
      try{
        assert.ok(g.attributes.position.count>500);
        g.computeBoundingBox();
        for(const edge of [g.boundingBox.min,g.boundingBox.max]){
          assert.ok(Math.abs(edge.x)<=t.w/2+.001,shape+' depth');
          assert.ok(Math.abs(edge.z)<=t.d/2+.001,shape+' width');
          assert.ok(edge.y>=0&&edge.y<=t.h+.001,shape+' height');
        }
      }finally{g.dispose();}
    }
  }
});
