import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {blocksShopEntry,roomLocal} from '../dist/room.js';
import {counterPath} from '../dist/shop-life.js';
import {sleepPose} from '../dist/shop-cat.js';

function shop(x,kind='vet',width=7,deep=13){
  return planRoom({x,z:0,nx:0,nz:1,tx:x%2?1:-1,tz:0,width,skew:x%2?.31:-.32,
    place:{kind,name:'Corner',x,z:0}},(_,z)=>z>=-deep);
}

test('a cat stays on the cushion when the waiting area or storefront is reflected',()=>{
  const sides=new Set();
  for(let i=0;i<8;i++){
    const room=shop(i),bed=room.things.find(t=>t.shape==='petStation');
    const anchor=room.finish.cat;
    sides.add(bed.face[0]);
    assert.equal(anchor.b,bed.b+bed.face[0]*(bed.d/2-.472));
    const group=buildRoom(room,3.15,{streetView:true});
    const pet=group.getObjectByName('Sleeping shop cat');
    const g=pet.geometry;
    assert.ok(pet.isMesh && g.index.count/3<11000);
    const p=g.attributes.position,uv=g.attributes.uv;
    for(let j=0;j<p.count;j++){
      const {a,b}=roomLocal(room,p.getX(j),p.getZ(j));
      assert.ok(Math.abs(b-anchor.b)<.34&&Math.abs(a-anchor.a)<.271);
      assert.ok(p.getY(j)>=3.15+.683&&p.getY(j)<=3.15+.921);
      for(const value of [uv.getX(j),uv.getY(j)])assert.ok(value>0&&value<1);
    }
    const w=pet.morphTargetInfluences.slice();
    group.userData.turnFixtures(.41);
    assert.notDeepEqual(pet.morphTargetInfluences,w);
    group.userData.dispose();
  }
  assert.equal(sides.size,2);
  assert.equal(shop(0,'vet',4,4).finish.cat,undefined);
});

test('breathing, ear flicks and the tail return to rest on different cycles',()=>{
  assert.ok(sleepPose(1.816)[0]>.99);
  assert.ok(sleepPose(2.8)[1]>.99);
  assert.ok(sleepPose(9.18)[2]>.99);
  assert.ok(sleepPose(0).every(x=>x<.001));
});

test('corner store cats stay clear of the window cross-aisle and the first refrigerator',()=>{
  let found=0;
  for(let x=0;x<48;x++){
    const room=shop(x,'bodega'),f=room.finish;
    if(!f.cat)continue;
    found++;
    const crate=room.things.find(t=>t.shape==='milkCrates');
    assert.ok(crate&&!blocksShopEntry(room,crate));
    assert.ok(crate.b-crate.d/2>1.55);
    assert.ok(Math.abs(crate.a)>crate.w/2+.4);
    assert.ok(counterPath(room));
    for(const item of room.grocerySlots){
      assert.ok(Math.abs(crate.a-item.a)>crate.w/2+.088||Math.abs(crate.b-item.b)>crate.d/2+.088);
    }
    const group=buildRoom(room);
    assert.ok(group.getObjectByName('Sleeping shop cat'));
    group.userData.dispose();
    assert.ok(!shop(x,'bodega',4).finish.cat&&!shop(x,'bodega',7,5).finish.cat);
  }
  assert.ok(found>0&&found<24);
});
