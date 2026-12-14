import test from 'node:test';
import assert from 'node:assert/strict';
import {fittingStock,fittedLook,ownedWearables,purchaseStock,wearing} from '../dist/shop-stock.js';
import {DEFAULT_PERSON,tidyPerson} from '../dist/human-designs.js';

test('dress shoes, sneakers, boots and flats can all be tried, bought and put back on',()=>{
  const place={kind:'shoes'},stock=fittingStock(place);
  const sim={room:{place},buy(){return true;}};
  assert.deepEqual(stock.slice(0,3).map(i=>i.sku),['low-chalk','high-oxblood','runner-graphite']);
  assert.equal(new Set(stock.map(item=>item.design.shoes)).size,9);
  for(const item of stock){
    const look=tidyPerson(fittedLook({...DEFAULT_PERSON,shoeColour:'#bb5533'},item));
    assert.ok(wearing(look,item),item.sku);
    assert.equal(purchaseStock(sim,place,item).paid,item.price);
    assert.equal(purchaseStock(sim,place,item).paid,0);
  }
  assert.deepEqual(ownedWearables(sim),stock);
});
