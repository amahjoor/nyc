import test from 'node:test';
import assert from 'node:assert/strict';
import {fittingStock} from '../dist/shop-stock.js';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {counterPath} from '../dist/shop-life.js';
import {shopAisle} from '../dist/room-walk.js';
import {blocksShopEntry} from '../dist/room.js';
const shops=['Foot Locker','Stadium Goods','Vans','New Balance','Thursday Boot','Bared Footwear','Aldo','DSW'];
function shop(name,width=7,deep=12,skew=0,side=1,windows=[{side:1,length:3.1}]){
  const place={kind:'shoes',group:'shop',name,x:0,z:0,id:name};
  return planRoom({x:0,z:0,tx:side,tz:0,nx:0,nz:1,skew,width,returns:windows,place},(_,z)=>z>=-deep);
}

test('fitting benches and checkout stay accessible across both windings, corner glass and shallow shops',()=>{
  for(const name of shops)for(const [width,depth,skew] of [[4,4.08,0],[4.55,8,.23],[5,10,-.62],[6,8,.62],[9,12,0]]){
    for(const winding of [-1,1]){
      const r=shop(name,width,depth,skew,winding),aisle=shopAisle({plan:r});
      const label=[name,width,skew,winding].join(' ');
      assert.ok(counterPath(r) && aisle.route(r.staff[0],{a:0,b:.78}),label);
      assert.ok(r.register && !r.register.podium && r.things.some(t=>t.counter==='shoes'),label);
      assert.ok(r.seats.length && r.things.some(t=>t.shape==='sneaker'),label);
      for(const s of r.seats){
        assert.ok(s.fixture.tryOn && aisle.route(r.staff[0],{a:s.a+s.da*.89,b:s.b}),label);
      }
      const solid=r.things.filter(t=>t.solid);
      for(const [i,t] of solid.entries()){
        assert.ok(!blocksShopEntry(r,t),label);
        for(const u of solid.slice(0,i)){
          assert.ok(Math.abs(t.a-u.a)>=(t.w+u.w)/2-.001 || Math.abs(t.b-u.b)>=(t.d+u.d)/2-.001,label);
        }
      }
    }
  }
});

test('walls and islands use models from the shop inventory with a live mirror at a solid wall',()=>{
  const lines=new Set();
  for(const name of shops){
    const r=shop(name,7,12,0,1,[]),group=buildRoom(r,0,{streetView:true});
    lines.add(r.finish.footwear);
    try{
      const stock=new Map(fittingStock(r.place).map(item=>[item.sku,item.design.shoes]));
      const samples=r.things.flatMap(t=>t.samples||[]);
      assert.ok(samples.length>=50 && r.things.some(t=>t.shape==='shoeTable'),name);
      for(const s of samples){
        assert.ok(s.id && s.base>0 && s.clearance>0,name);
        assert.equal(s.id,stock.get(s.sku),name);
      }
      const pairs=r.things.filter(t=>t.shape==='sneaker');
      assert.ok(pairs.some(t=>t.more.wall) && pairs.some(t=>!t.more.wall),name);
      for(const shoe of pairs)assert.equal(shoe.more.profile,stock.get(shoe.more.sku),name);
      assert.ok(group.getObjectByName('Fitting mirror'),name);
      group.traverse(n=>{
        if(n.geometry)assert.ok(n.geometry.attributes.position.array.every(Number.isFinite),name);
      });
    }finally{group.userData.dispose();}
  }
  assert.equal(lines.size,shops.length);
});
