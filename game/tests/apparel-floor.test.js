import test from 'node:test';
import assert from 'node:assert/strict';
import {displayInReach} from '../dist/shop-preview.js';
import {roomPoint} from '../dist/room.js';
import {planRoom} from '../dist/interiors.js';
import {shopDetails} from '../dist/shop-detail.js';
import {counterPath} from '../dist/shop-life.js';
import {fittingStock} from '../dist/shop-stock.js';
import {displayLooks} from '../dist/display-stock.js';
import {KIND,unpackPlace} from '../dist/places.js';

const tenants=[
  ['UNIQLO','cottonWall'],['GAP','cottonTable'],['THE NORTH FACE','packDisplay'],
  ["LEVI'S",'alterations'],['L TRAIN VINTAGE','listeningCabinet'],['ADIDAS','runningWall'],
  ['ZARA','mannequin'],['J.CREW','garmentRail'],
];
function plan(trade,w,d,skew=0,tx=1,parody=true){
  const place=unpackPlace([23,33,KIND.clothes.index,trade],trade,parody);
  return planRoom({place,x:0,z:0,tx,tz:0,nx:0,nz:1,width:w,skew,
    returns:skew?[{side:-1,length:4}]:[]},(_,z)=>z>=-d);
}

test('the player can choose each colour without taking the closer shirt behind their back',()=>{
  for(const tx of [-1,1])for(const skew of [0,-.23,.32]){
    const r=plan('UNIQLO',7,12,skew,tx);
    const columns=r.things.filter(t=>t.shape==='foldColumn' && t.b<2);
    assert.equal(columns.length,4);
    for(const t of columns){
      const [x,z]=roomPoint(r,t.a,t.b+.97);
      const [u,v]=roomPoint(r,t.a,t.b);
      const yaw=Math.atan2(u-x,v-z);
      assert.equal(displayInReach(r,{x,z},yaw)?.sku,t.more.sku);
      assert.notEqual(displayInReach(r,{x,z},yaw+Math.PI)?.sku,t.more.sku);
      assert.equal(displayInReach({ ...r,things:[t] },{x,z},yaw+Math.PI),null);
    }
  }
});

test('the terminal stays to one side of the cashier on both ends of the room',()=>{
  for(const [name] of tenants)for(const skew of [0,.31,-.24]){
    const r=plan(name,7,12,skew);
    const till=r.register,clerk=r.staff[till.clerk];
    const separation=till.a-clerk.a+skew*(till.b-clerk.b);
    assert.ok(Math.abs(separation)>.36,name);
    assert.ok(Math.abs(separation)<.6,name);
    assert.equal(till.db,1);
  }
});

test('store collections have different merchandise, usable displays and finite batched models',()=>{
  const placements=new Set();
  for(const [name,shape] of tenants){
    const room=plan(name,7,12);
    assert.ok(room.things.some(t=>t.shape===shape),name);
    assert.deepEqual(room.things,plan(name,7,12,0,1,false).things,name);
    const figures=room.things.filter(t=>t.shape==='mannequin');
    const solid=room.things.filter(t=>t.solid);
    placements.add(JSON.stringify(solid.map(t=>[t.shape,t.a,t.b])));
    const stock=new Map(fittingStock(room.place).map(item=>[item.sku,item]));
    for(const t of figures){
      const top=displayLooks[t.more.model]?.[0];
      if(stock.has(top))assert.equal(t.more.sku,top,name);
    }
    if(room.finish.house==='basics'){
      const stacks=room.things.filter(t=>t.shape==='foldColumn');
      assert.equal(new Set(stacks.map(t=>t.color)).size,12);
      for(const stack of stacks)assert.equal(stock.get(stack.more.sku).design.topColour,stack.color);
    }
    const models=shopDetails(room,0);
    for(const t of room.things)models.draw(t);
    const mesh=models.mesh(null);
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite),name);
    assert.ok(mesh.geometry.index.count<180000,name);
    mesh.geometry.dispose();mesh.material.dispose();
  }
  assert.ok(placements.size>=7);
});

test('an angled door, shallow floor or long glass return cannot split a display or block checkout',()=>{
  for(const [name] of tenants)for(const [width,depth] of [[4,4],[4.5,6],[5.4,6],[5.54,6.5],[6,7.25],[6,8],[7.2,12]]){
    for(const skew of [-.24,0,.32]){
      const r=plan(name,width,depth,skew,skew<0?-1:1),label=[name,width,depth,skew].join(' ');
      assert.ok(r.register&&counterPath(r),label);
      assert.ok(r.things.some(t=>t.shape==='mannequin'),label);
      const stock=new Set(fittingStock(r.place).map(item=>item.sku));
      for(const [index,t] of r.things.entries()){
        const sku=t.sku??t.more?.sku;
        if(sku)assert.ok(stock.has(sku),label+' '+sku);
        if(t.shape==='shirt')assert.ok(r.things.some(u=>u.shape==='garmentRail'&&
          Math.abs(t.a-u.a)<.43 && Math.abs(t.b-u.b)<.064),label);
        if(!t.solid)continue;
        if(skew && t.a<0 && t.h>1.90)assert.ok(t.b-t.d/2>=4,label);
        for(const u of r.things.slice(index+1))if(u.solid)
          assert.ok(Math.abs(t.a-u.a)>=(t.w+u.w)/2-.004||Math.abs(t.b-u.b)>=(t.d+u.d)/2-.004,label);
      }
    }
  }
});
