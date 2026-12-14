import test from 'node:test';
import assert from 'node:assert/strict';
import {roomModel,fixtureFrame} from '../dist/room-model.js';
import {saladBowl} from '../dist/salad-bowl.js';
import {lunchTray} from '../dist/lunch-tray.js';

test('deli rolls and hot orders stay on their trays whichever way the counter faces',()=>{
  for(const kind of ['bbq','burgers','chicken','sandwiches','kosher'])for(const hand of [-1,1]){
    for(const face of [[0,-1],[1,0]]){
      const m=roomModel({x:0,z:0,tx:hand,tz:0,nx:0,nz:1},0,16);
      lunchTray(m,fixtureFrame(m,{a:0,b:0,face,w:1,d:1}),kind,0,0,0,1261,'#cc4422');
      const geo=m.buildGeometry(),{position}=geo.attributes;
      assert.ok(geo.index.count/3<1300);
      assert.ok(geo.index.array.every(i=>i<position.count));
      for(let i=0;i<position.count;i++){
        const x=position.getX(i),z=position.getZ(i),h=position.getY(i);
        assert.ok(Math.abs(face[0]?z:x)<.154);
        assert.ok(Math.abs(face[0]?x:z)<.109);
        assert.ok(h>=0 && h<.177);
      }
      geo.dispose();
    }
  }
});

test('the salad, torn leaves and toppings fit within the cold case',()=>{
  for(const material of ['blue','kraft','ceramic']){
    const m=roomModel({x:0,z:0,tx:1,tz:0,nx:0,nz:1},0);
    saladBowl(m,fixtureFrame(m,{a:0,b:0,w:1,d:1}),0,0,0,3003,material);
    const g=m.buildGeometry(),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      assert.ok(Math.hypot(p.getX(i),p.getZ(i))<.112);
      assert.ok(p.getY(i)>=0 && p.getY(i)<.115);
    }
    assert.ok(g.index.count/3<1600);
    g.dispose();
  }
});
