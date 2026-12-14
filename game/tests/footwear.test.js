import {readFileSync} from 'node:fs';
import {ARCHIVE_PIECES} from '../dist/archive-stock.js';
import {readFootwear,shoeDisplay,fillShoes} from '../dist/shoe-displays.js';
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

test('specialty stores offer appropriate samples and keep apparel out of shoe fittings',()=>{
  for(const [name,style] of [['Foot Locker',/geobasket|dunks/],['New Balance',/new-balance/],
    ['Vans',/ramones|dunk|bape/],['Bared Footwear',/flats/],['Aldo',/heel/],
    ['Thursday Boot',/welt/],['Stadium Goods',/geobasket/]]){
    const stock=fittingStock({kind:'shoes',name});
    assert.ok(stock.every(t=>t.slot==='shoes' && models.has(t.design.shoes)),name);
    assert.ok(stock.some(t=>style.test(t.sku)),name);
    assert.deepEqual(stock,fittingStock({kind:'shoes',registeredName:name,name:'Alias'}));
  }
});

const bytes=Uint8Array.from(readFileSync(new URL('../dist/assets/footwear.bin',import.meta.url)));
const models=readFootwear(bytes.buffer);

test('one grounded, textured left shoe for every style, including the full archive',()=>{
  const ids=[...fittingStock('shoes').map(i=>i.design.shoes),...ARCHIVE_PIECES.filter(p=>p.slot==='shoes').map(p=>p.id)];
  assert.deepEqual([...models.keys()],ids);
  assert.throws(()=>readFootwear(bytes.slice(0,-1).buffer));
  for(const [name,shoe] of models){
    const {position,uv,index,width,height}=shoe;
    assert.ok(index.length/3<=760 && index.length/3>=450,name);
    assert.ok(width>.09 && width<.18 && height>.06 && height<.48,name);
    assert.ok(uv.every(v=>v>0 && v<1),name);
    assert.equal(uv.length/2,position.length/3);
    assert.equal(new Set(index).size,position.length/3);
    assert.equal(Math.min(...position.filter((_,k)=>k%3===1)),0);
    const z=position.filter((_,k)=>k%3===2);
    assert.ok(Math.abs(Math.max(...z)-Math.min(...z)-.278)<.0002,name);
  }
});

test('shelf samples keep their true length and stand on their soles on either street winding',async()=>{
  const slots=[{id:'shoes01',a:1,b:2,up:.84,face:[-1,0],angle:1.4}];
  for(const tx of [1,-1])for(const skew of [-.66,0,.66]){
    const room={x:0,z:0,tx,tz:0,nx:0,nz:1,skew,width:7,depth:12};
    const mesh=shoeDisplay(room,1,slots,models);
    const p=mesh.geometry.attributes.position;
    let low=Infinity,radius=0;
    for(let i=0;i<p.count;i++){
      radius=Math.max(radius,Math.hypot(p.getX(i)-tx*(1+skew*2),p.getZ(i)+2));
      low=Math.min(low,p.getY(i));
    }
    assert.ok(Math.abs(low-1.84)<.0001);
    assert.ok(radius>=.139 && radius<.153);
    assert.equal(mesh.geometry.index.count,models.get('shoes01').index.length);
    const late=fillShoes(mesh,room,0,slots,null,Promise.resolve(models));
    mesh.geometry.dispose();mesh.material.dispose();
    await late;
    assert.equal(mesh.children.length,0);
  }
});
