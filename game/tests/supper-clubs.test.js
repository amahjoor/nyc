import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {blocksShopEntry,roomPoint} from '../dist/room.js';
import {shutIn} from '../dist/service-way.js';
import {counterPath} from '../dist/shop-life.js';
import {shopAisle} from '../dist/room-walk.js';
import {diningTable} from '../dist/shopping.js';
import {diningPlace,servingEdge,tabletop} from '../dist/dining-place.js';

const houses=[
  ['italian',"John's of 12th Street",'trattoria'],['italian','Osteria','osteria'],
  ['italian','Amalfi','riviera'],['italian','Enoteca','enoteca'],
  ['french','Brasserie','zinc'],['french','Bistro','bistro'],['french','Provence','provence'],
  ['seafood','Oyster Bar','oyster'],['seafood','Lure Fishbar','yacht'],['seafood','The Crab','wharf'],
  ['steakhouse','Keens Steakhouse','chophouse'],['steakhouse','Porter','porter'],['steakhouse','Jazz Club','lounge']
];
function plan(kind,name,width,depth,tx=1,skew=-.57,returns=[]){
  return planRoom({x:0,z:0,nx:0,nz:1,tx,skew,tz:0,width,returns,place:{kind,name,x:12,z:13}},(_,b)=>b>=-depth);
}

test('a service route, a till and a place at the table survive shallow and skewed dining rooms',()=>{
  for(const [kind,name,house] of houses)for(const [w,d] of [[4,4],[5.41,4.4],[4.42,6],[5.68,8],[6.43,10],[7,13],[9,13]]){
    for(const tx of [1,-1]){
      const r=plan(kind,name,w,d,tx,.57*tx),v={plan:r},id=[name,w,d,tx].join(' ');
      assert.equal(r.finish.supper,house,id);
      assert.ok(r.register&&counterPath(r),id);
      assert.deepEqual(shutIn(r),[],id);
      const from=r.staff.find(s=>s.role==='server'),aisle=shopAisle(v);
      const tables=r.things.filter(t=>t.shape==='table');
      assert.ok(tables.length&&r.seats.length,id);
      const occupied=new Set();
      for(const seat of r.seats){
        const [x,z]=roomPoint(r,seat.a,seat.b),t=diningTable({seat:{x,z}},v);
        assert.ok(t,id);
        assert.ok(tables.includes(tabletop(t)),id);
        occupied.add(tabletop(t));
        const mark=diningPlace(r,0,t,seat,{name:'Spaghetti pomodoro'});
        assert.ok(Math.abs(mark.a-t.a)<=t.w/2-.18&&Math.abs(mark.b-t.b)<=t.d/2-.18,id);
        assert.ok(servingEdge(aisle,r,from,t,seat,mark),id+' '+seat.a+' '+seat.b);
        const setting=r.things.find(p=>p.shape==='placeSetting'&&p.a===t.a&&p.b===t.b);
        assert.equal(setting.y,t.h,id);
        assert.equal(setting.more.across,!!seat.da,id);
      }
      assert.equal(tables.length,occupied.size,id);
      const solids=r.things.filter(t=>t.solid);
      for(let i=0;i<solids.length;i++){
        const t=solids[i];
        assert.ok(!blocksShopEntry(r,t),id);
        for(const u of solids.slice(i+1)){
          assert.ok(Math.abs(u.a-t.a)>=(t.w+u.w)/2-.005||Math.abs(u.b-t.b)>=(t.d+u.d)/2-.005,id);
        }
      }
    }
  }
});

test('a stable address chooses a stocked service fixture, china and a single stemware batch',()=>{
  const seen=new Set();
  for(const [kind,name] of houses){
    const r=plan(kind,name,7,14);
    const t=r.things.find(p=>p.shape==='wineHutch'||p.shape==='serviceBuffet'||p.shape==='iceBar');
    assert.ok(t,name);seen.add(t.shape);
    assert.deepEqual(r.things,plan(kind,name,7,14).things);
    assert.equal(r.finish.sheet,15);
    const group=buildRoom(r);
    try{
      const batch=group.getObjectByName('Joinery, furniture and merchandise');
      assert.ok(batch&&batch.children.length===1&&batch.children[0].name==='Stemware');
      for(const child of [batch,...batch.children]){
        const g=child.geometry;
        for(const key of ['position','uv'])assert.ok(g.attributes[key].array.every(Number.isFinite),name+' '+key);
        assert.ok(g.index.array.every(i=>i<g.attributes.position.count),name);
      }
    }finally{group.userData.dispose();}
  }
  assert.equal(seen.size,3);
});

test('glazed returns stay visible behind the tables',()=>{
  for(const [kind,name] of houses){
    const r=plan(kind,name,7,14,-1,.42,[{side:1,length:3.23},{side:-1,length:2.16}]);
    for(const t of r.things.filter(t=>['wineHutch','serviceBuffet'].includes(t.shape))){
      assert.ok(t.b-t.d/2>=r.returns.find(e=>e.side===Math.sign(t.a)).length);
    }
  }
});
