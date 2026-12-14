import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoom,planRoom} from '../dist/interiors.js';
import {stationOf,standAt} from '../dist/kitchen-line.js';
import {roomPoint} from '../dist/room.js';

function plan(hand=1,width=7,depth=12){
  return planRoom({x:0,z:0,nx:0,nz:1,tx:hand,tz:0,skew:hand*.52,width,
    place:{kind:'mediterranean',name:'Taverna',x:1,z:2}},(_,z)=>z>=-depth);
}

test('the prep station is clear of the roast and cooks can reach the spit',()=>{
  for(const hand of [-1,1])for(const [width,depth] of [[4,4],[4,7],[5.5,8],[8,12]]){
    const r=plan(hand,width,depth),view={plan:r},spit=stationOf(view,'spit');
    const stand=r.things.find(t=>t.shape==='spitStand');
    assert.equal(spit.thing.shape,'spit');
    assert.equal(spit.thing.y,stand.h);
    assert.equal(spit.a,stand.a);
    assert.equal(spit.b,stand.b);
    assert.ok(stand.w>spit.thing.w && stand.d>spit.thing.d);
    assert.notEqual(stationOf(view,'board').thing,stand);
    const spot=r.staff.find(s=>s.role==='cook')||r.staff.find(s=>s.checkout);
    const [x,z]=roomPoint(r,spot.a,spot.b);
    assert.ok(standAt(view,spit,{x,z,spot}),hand+' '+width+' '+depth);
  }
});

test('only the meat and end caps turn, without stretching even on an angled lot',()=>{
  for(const hand of [-1,1]){
    const room=plan(hand),g=buildRoom(room);
    try{
      const t=room.things.find(t=>t.shape==='spit');
      const [cx,cz]=roomPoint(room,t.a,t.b-.037);
      const {position:attr}=g.getObjectByName('Joinery, furniture and merchandise').geometry.attributes;
      const p=attr.array,before=p.slice();
      g.userData.turnFixtures(2.1);
      let moving=0;
      for(let i=0;i<p.length;i+=3){
        if(p[i]===before[i] && p[i+2]===before[i+2])continue;
        moving++;
        assert.ok(p[i+1]>t.y+.16 && p[i+1]<t.y+t.h-.19);
        assert.equal(p[i+1],before[i+1]);
        const r=a=>Math.hypot(a[i]-cx,a[i+2]-cz);
        assert.ok(r(p)<.2 && Math.abs(r(p)-r(before))<.00001);
      }
      assert.equal(attr.updateRanges.length,1);
      assert.equal(attr.updateRanges[0].count,moving*3);
      assert.ok(moving>800 && moving<1700);
    }finally{g.userData.dispose();}
  }
});
