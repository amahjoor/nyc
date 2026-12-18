import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Shopping,heldFood,pantryItem} from '../dist/shopping.js';
import {servingGeometry} from '../dist/serving-models.js';
import {tidyPerson,DEFAULT_PERSON} from '../dist/human-designs.js';
import {ownedWearables,fittedLook,wearing} from '../dist/shop-stock.js';
import {rice,sauces,cartMenu,blanketStock,vendorWear} from '../dist/street-goods.js';

test('every combination has a distinct takeaway model and a stable recipe after closing the game',()=>{
  const hashes=new Set();
  const shopper=new Shopping({player:{}});
  for(const [meat] of rice)for(const [key] of sauces){
    const id='meal-cart-'+meat+'-'+key;
    const dish=pantryItem(id);
    assert.ok(dish,id);
    shopper.receiveTakeaway(dish);
    const held=shopper.sim.player.carry;
    assert.equal(held,heldFood(pantryItem('togo-'+id)));
    const model=servingGeometry(held);
    const hash=createHash('sha256');
    for(const a of Object.values(model.attributes))hash.update(a.array);
    hashes.add(hash.digest('hex'));
    const restored=new Shopping({player:{}});
    restored.restore(JSON.parse(JSON.stringify(shopper.record())));
    assert.equal(restored.sim.player.carry,held);
    assert.equal(restored.inventory['togo-'+id],1);
  }
  assert.equal(hashes.size,20);
  for(const bad of ['mix-xyz','chicken','rye-hot','soda-both','__proto__'])assert.equal(pantryItem('meal-cart-'+bad),null);
  for(let style=0;style<4;style++)for(const item of cartMenu({style})){
    if(!item.rice)assert.ok(servingGeometry(heldFood(pantryItem('togo-meal-cart-'+item.id))));
  }
});

test('market purchases can go back on in the wardrobe, including every pin design',()=>{
  const sim={purchases:Object.fromEntries(vendorWear.map(w=>[w.sku,1]))};
  assert.deepEqual(ownedWearables(sim),vendorWear);
  for(const w of vendorWear)assert.ok(wearing(tidyPerson(fittedLook(DEFAULT_PERSON,w)),w),w.name);
  for(let i=0;i<4;i++)assert.ok(blanketStock(i).every(t=>vendorWear.includes(t)));
});

test('the bags in the wardrobe keep the seller’s pattern and fit the shoulders',async()=>{
  const {Vector3}=await import('../dist/vendor/three.module.min.js');
  const {wearCanalBag}=await import('../dist/canal-display.js');
  const signatures=new Set();
  for(const item of vendorWear.filter(i=>i.design.bag?.startsWith('canal-'))){
    const look=tidyPerson(fittedLook(DEFAULT_PERSON,item));
    const at=key=>new Vector3(key==='upperarm_l'?.2:key==='upperarm_r'?-.2:0,key==='pelvis'?.93:1.39,0);
    const parts=[];
    wearCanalBag(look.bag,{rig:{height:1.76},pieces:[]},at,(joint,name,g)=>{
      assert.equal(joint,'spine_03');
      g.computeBoundingBox();
      parts.push(g);
    });
    assert.equal(parts.length,3);
    assert.ok(parts[2].boundingBox.max.y>1.42);
    const body=parts[0];
    const center=body.boundingBox.getCenter(new Vector3());
    assert.ok(Math.abs(center.x)>.2 || center.z<-.05);
    signatures.add(createHash('sha256').update(body.attributes.position.array).update(body.attributes.color.array).digest('hex'));
  }
  assert.equal(signatures.size,7);
});
