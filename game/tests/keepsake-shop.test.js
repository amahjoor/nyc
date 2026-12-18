import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {counterPath} from '../dist/shop-life.js';
import {shopAisle} from '../dist/room-walk.js';
import {blocksShopEntry,roomPoint} from '../dist/room.js';
import {giftsForSale} from '../dist/city-gifts.js';

import {giftMount} from '../dist/gift-mount.js';
import {keepsakeMesh} from '../dist/keepsake-models.js';
import {Quaternion,Vector3} from '../dist/vendor/three.module.min.js';

const shops=[['gifts','NY Souvenir'],['gifts','Museum Store'],['stationery','Paper Shop'],['stationery','Letterpress'],['art','Gallery'],['art','Art Supplies']];
function plan([kind,name],width=7,depth=12,skew=0,side=1,returns=[{side:1,length:3.1}]){
  const place={kind,group:'shop',name,x:0,z:0,id:name};
  return planRoom({x:0,z:0,tx:side,tz:0,nx:0,nz:1,skew,width,returns,place},(_,z)=>z>=-depth);
}

test('six shops fit stock, customer routes, usable registers and door clearance on both sides of corner lots',()=>{
  const shapes=new Set();
  for(const shop of shops)for(const [w,d] of [[4,4.08],[4.25,4.4],[4.3,5.6],[5.42,5.68],[6,12],[7,12],[9,12],[9,4.53],[4.55,8],[4.92,6.3],[5.92,10]]){
    for(const skew of [0,.227,-.311])for(const side of [-1,1]){
      const r=plan(shop,w,d,skew,side),id=[shop[1],w,d,skew,side].join(' ');
      const stock=giftsForSale(r.place);
      assert.deepEqual(r.finish.items,stock);
      assert.ok(counterPath(r),id+' customer');
      assert.ok(shopAisle({plan:r}).route(r.staff[0],{a:0,b:.77}),id+' clerk');
      assert.ok(r.register && !r.register.podium && !r.register.mounted && r.things.some(t=>t.counter==='gifts'),id);
      const solids=r.things.filter(t=>t.solid);
      for(const [i,t] of solids.entries()){
        assert.ok(!blocksShopEntry(r,t),id+' entry');
        if(t.featured){
          shapes.add(t.shape);
          assert.equal(t.featured.sku,t.sku,id);
          assert.deepEqual(t.featured,stock.find(item=>item.sku===t.sku),id+' stock');
        }
        for(const p of r.staff)assert.ok(Math.abs(t.a-p.a)>=t.w/2+.28 || Math.abs(t.b-p.b)>=t.d/2+.28,id+' clerk clearance');
        for(const q of solids.slice(0,i)){
          assert.ok(Math.abs(t.a-q.a)>=(t.w+q.w)/2-.001 || Math.abs(t.b-q.b)>=(t.d+q.d)/2-.001,id+' '+t.shape+' '+q.shape);
        }
      }
    }
  }
  for(const type of ['cardWheel','giftWindow','printBin','plinth','glassCase','platenPress','typeCase',
    'easel','galleryBay','giftBay','lowCase','writingTable','modelTable','workTable'])assert.ok(shapes.has(type),type);
});

test('local editions face out, have finite batched geometry and stay within the building',()=>{
  const seen=new Set();
  for(const shop of shops)for(const [width,depth,side] of [[9,12,1],[7,12,-1],[4,4.08,1]]){
    const room=plan(shop,width,depth,0,side),group=buildRoom(room);
    try{
      const {geometry}=group.getObjectByName('Joinery, furniture and merchandise');
      seen.add(room.finish.gift);
      const {position,uv}=geometry.attributes;
      assert.ok(geometry.index.count/3<72000 && position.count<65535);
      assert.ok(position.array.every(Number.isFinite) && uv.array.every(Number.isFinite));
      geometry.computeBoundingBox();
      const {max,min}=geometry.boundingBox;
      assert.ok(min.y>=-.003 && max.y<3.2 && max.x<=room.width/2+.02 && min.x>=-room.width/2-.02);
      assert.ok(min.z>=-room.depth-.02 && max.z<=.02);
      if(width>6){
        const tile=room.finish.edition;
        let visible=false;
        for(let i=0;i+3<uv.count;i++){
          const u=uv.getX(i),v=uv.getY(i);
          if(u<0 || Math.floor(u*4)+Math.floor((1-v)*4)*4!==tile)continue;
          if(position.getZ(i)<-.691 || position.getY(i+2)-position.getY(i)<.079)continue;
          if(uv.getX(i+1)-u>.15 && uv.getY(i+2)-v>.15 && position.getX(i+1)>position.getX(i))visible=true;
        }
        assert.ok(visible,room.finish.gift+' has local art facing the street');
      }
    }finally{group.userData.dispose();}
  }
  assert.equal(seen.size,6);
});

test('a turning rack leaves the floor, sign, price and neighbouring furniture fixed in skewed rooms',()=>{
  const room=plan(shops[0],7,12,.213,-1);
  const rack=room.things.find(t=>t.shape==='cardWheel'),[x,z]=roomPoint(room,rack.a,rack.b);
  const group=buildRoom(room);
  try{
    const {geometry}=group.getObjectByName('Joinery, furniture and merchandise');
    const after=geometry.attributes.position.array,before=after.slice();
    group.userData.turnFixtures(.5);
    let moved=0;
    for(let i=0;i<after.length;i+=3){
      assert.equal(after[i+1],before[i+1]);
      if(after[i]===before[i] && after[i+2]===before[i+2])continue;
      assert.ok(after[i+1]>.31 && after[i+1]<1.49);
      const distance=a=>Math.hypot(a[i]-x,a[i+2]-z);
      assert.ok(Math.abs(distance(after)-distance(before))<1e-5 && distance(after)<.42);
      moved++;
    }
    assert.ok(moved>500 && moved<3000);
  }finally{group.userData.dispose();}
});

test('every handled object covers exactly its shelf copy even on a skewed wall',()=>{
  for(const shop of shops)for(const side of [1,-1]){
    const room=plan(shop,7,12,.279,side,[]),floor=5.76,group=buildRoom(room,floor);
    const {giftAt}=group.userData;
    try{
      const {geometry}=group.getObjectByName('Joinery, furniture and merchandise');
      const position=geometry.attributes.position;
      const indices=geometry.index.array,original=indices.slice();
      for(const t of room.things){
        const mount=giftMount(room,t);
        if(!mount)continue;
        const {x,y,z,item,fit,angle,options}=mount;
        const copy=keepsakeMesh(item);
        try{
          giftAt(t,false);
          const begin=original.findIndex((n,i)=>n!==indices[i])-1;
          assert.ok(begin>=0);
          assert.equal(indices[begin],indices[begin+1]);
          const base=indices[begin];
          const rot=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),angle);
          rot.multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-options.lean));
          const vertices=copy.geometry.attributes.position;
          const near=new Vector3(),shelf=new Vector3(),p=new Vector3(x,y+floor,z);
          for(let j=0;j<vertices.count;j++){
            near.fromBufferAttribute(vertices,j).multiplyScalar(fit.scale).applyQuaternion(rot).add(p);
            shelf.fromBufferAttribute(position,base+j);
            assert.ok(near.distanceTo(shelf)<.000003,t.shape+' '+item.form);
          }
          const count=copy.geometry.index.count;
          for(let j=begin;j<begin+count;j++)assert.equal(indices[j],base);
          assert.equal(indices[begin+count],original[begin+count]);
          giftAt(t,false);
          giftAt(t,true);
          assert.ok(indices.every((k,i)=>k===original[i]));
        }finally{copy.geometry.dispose();copy.material.dispose();}
      }
    }finally{group.userData.dispose();}
  }
});

test('an inspection borrows the mounted edition exactly once and releasing it restores the same triangles',async()=>{
  const {displayHeld,liftDisplay}=await import('../dist/stock-hand.js');
  const room=plan(['art','Gallery'],7.4,12,.173,1,[]),group=buildRoom(room,0);
  try{
    const view={plan:room,group,claims:new Map()};
    const {geometry}=group.getObjectByName('Joinery, furniture and merchandise');
    const indices=geometry.index.array;
    const t=room.things.find(t=>t.shape==='easel')||room.things.find(t=>t.featured && giftMount(room,t));
    assert.ok(t);
    const original=indices.slice();
    view.claims.set(t,{});
    assert.ok(!liftDisplay(view,t,t.featured));
    view.claims.clear();
    const giveBack=liftDisplay(view,t,t.featured);
    assert.ok(displayHeld(t) && !liftDisplay(view,t,t.featured));
    assert.ok(indices.some((n,i)=>original[i]!==n));
    giveBack();giveBack();
    assert.ok(!displayHeld(t));
    assert.deepEqual(original,indices);
  }finally{group.userData.dispose();}
});
