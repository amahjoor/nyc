import test from 'node:test';
import assert from 'node:assert/strict';
import {CORE_STORES,coreFront} from '../dist/core-stores.js';
import {planCore} from '../dist/core-layout.js';
import {corePhones,ownedPhone} from '../dist/core-products.js';
import {Shopping} from '../dist/shopping.js';
import {ownedStock,purchaseStock} from '../dist/shop-stock.js';
import {openInventory} from '../dist/food-counter.js';
import {demoSample} from '../dist/demo-samples.js';
import {createHandset} from '../dist/phone-preview.js';

test('Core devices can be put back, paid for at the register and equipped from a saved collection',()=>{
  for(const [i,item] of corePhones.entries()){
    const place=CORE_STORES[i],room=planCore(coreFront(place));
    room.a=0;room.b=.6;
    const sim={player:{},cash:800,room,_say(){}};
    const bag=sim.shopping=new Shopping(sim);
    assert.ok(purchaseStock(sim,place,item));
    assert.equal(sim.player.carry,'sample-'+item.sku);
    assert.equal(ownedPhone(sim,item.sku),undefined);
    assert.ok(!bag.payCharges(place));
    assert.equal(sim.cash,800);
    assert.ok(bag.returnStock(place,item));
    assert.equal(sim.player.carry,null);
    assert.ok(purchaseStock(sim,place,item));
    room.a=room.register.a;room.b=room.register.b-.78;
    assert.ok(bag.payCharges(place));
    assert.equal(sim.cash,800-item.price);
    assert.deepEqual(ownedStock(sim),[item]);
    let menu,saved;
    const ctx={sim,$:()=>({}),interaction:{openList(title,items){menu=items;}},
      save(){saved=JSON.parse(JSON.stringify({purchases:sim.purchases,activePhone:sim.activePhone}));}};
    function choose(option){
      openInventory(ctx);
      menu.find(row=>row.name===item.name).run();
      menu.find(row=>row.name===option).run();
    }
    choose('Use this phone');
    assert.equal(sim.player.carry,null);
    assert.equal(ownedPhone(saved,saved.activePhone),item.sku);
    assert.equal(ownedPhone(saved,corePhones[(i+1)%6].sku),undefined);
    choose('Use original phone');
    assert.equal(saved.activePhone,undefined);
  }
});

test('the physical sample scales by edition and the active handset matches its finish and optics',()=>{
  const {phone,equip,dispose}=createHandset();
  const lenses=()=>phone.children.filter(part=>part.name==='Rear camera' && part.visible);
  try{
    for(const item of corePhones){
      const parts=demoSample(item.sku);
      const g=parts[0].geometry;
      g.computeBoundingBox();
      const h=g.boundingBox.max.y-g.boundingBox.min.y;
      assert.ok(Math.abs(h-.151*item.size)<.003);
      for(const part of parts){part.geometry.dispose();part.material.dispose();}
      equip(item.sku);
      assert.equal(lenses().length,item.lenses);
      assert.equal('#'+phone.children[0].material.color.getHexString(),item.color);
    }
    equip(undefined);
    assert.equal(lenses().length,0);
  }finally{dispose();}
});
