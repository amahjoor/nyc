import test from 'node:test';
import assert from 'node:assert/strict';
import {apparelLine} from '../dist/apparel-identity.js';
import {fittingStock,wearable} from '../dist/shop-stock.js';
import {KIND,unpackPlace} from '../dist/places.js';

test('a fashion label keeps its line across districts, registers and both name modes',()=>{
  for(const [expected,trade] of [
    ['basics','UNIQLO'],['gallery','Zara'],['loft','J.Crew'],['workroom',"Levi’s"],
    ['resale','L Train Vintage'],['trail','The North Face'],['track','Alo Yoga'],
    ['basics','H&M'],['gallery','Hermès'],['workroom','Rag & Bone'],['trail',"ARC’TERYX"],
  ]){
    for(const x of [-441,2604])for(const parody of [false,true]){
      const p=unpackPlace([x,-613,KIND.clothes.index,trade],'place-'+x,parody);
      assert.equal(apparelLine(p),expected,trade);
    }
  }
});

test('everyday colours and washes fit off the rack and survive wardrobe lookup',()=>{
  for(const [name,prefix,count] of [['UNIQLO','cotton-',12],['LEVI’S','straight-',4]]){
    const shop={name,kind:'clothes'};
    const inventory=fittingStock(shop);
    const display=inventory.filter(item=>item.sku.startsWith(prefix));
    assert.equal(new Set(display.map(row=>row.color??row.design.topColour)).size,count);
    assert.equal(inventory.length,new Set(inventory.map(row=>row.sku)).size);
    for(const item of display)assert.equal(wearable(item.sku),item);
  }
  for(const name of ["LEVI'S",'THE NORTH FACE','ADIDAS']){
    const stock=fittingStock({name,kind:'clothes'});
    assert.ok(stock.some(item=>item.archive),name);
    assert.ok(stock.filter(item=>item.slot==='top').length>=9,name);
  }
});
