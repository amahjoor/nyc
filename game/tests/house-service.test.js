import test from 'node:test';
import assert from 'node:assert/strict';
import {roomModel} from '../dist/room-model.js';
import {houseService} from '../dist/house-service.js';

test('service sets fit the counter and share the rest of the room’s glass',()=>{
  for(const spice of ['coffee','phin','tiffin','mortar','steam','chai','bissap','rice','pots']){
    const r={x:0,z:0,tx:1,tz:0,nx:0,nz:1,finish:{spice,wood:'#ad8f55'}};
    for(const side of [false,true]){
      const m=roomModel(r,0),glass=roomModel(r,0);
      const t={a:0,b:0,w:side?.63:.537,d:side?.538:.51,face:side?[1,0]:[0,-1],y:side?0:1.01};
      houseService(m,t,r,glass);
      const detail=m.buildGeometry(),pane=glass.buildGeometry();
      assert.equal(!!pane,spice==='bissap');
      assert.ok(detail.index.count/3<3000,spice);
      for(const g of [detail,pane].filter(Boolean)){
        g.computeBoundingBox();
        const {min,max}=g.boundingBox;
        assert.ok(min.x>=-t.w/2 && max.x<=t.w/2 && min.z>=-t.d/2 && max.z<=t.d/2,spice);
        assert.ok(min.y>=1.009 && max.y<=1.59,spice);
        g.dispose();
      }
    }
  }
});
