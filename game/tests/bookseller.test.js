import test from 'node:test';
import assert from 'node:assert/strict';
import { Shopping } from '../dist/shopping.js';
import { menuFor } from '../dist/menu.js';
import { bookseller, frontTable } from '../dist/bookseller.js';
import { purchaseStock, fittingStock } from '../dist/shop-stock.js';
import { showroomModel, disposeSample } from '../dist/showroom-models.js';
import { classics } from '../dist/classics.js';
import { jackets } from '../dist/book-catalog.js';

const shop=name=>({name,id:'nyc-1',x:13,z:85,kind:'books',group:'shop'});
test('the covers by the door are the local selection and can be bought again',()=>{
  const all=menuFor({kind:'books'});
  assert.equal(all.at(-1).name,'Tote bag');
  assert.ok(!all.find(item=>item.name==='Paperback'));
  assert.equal(all.length,jackets.length+classics.length+1);
  assert.equal(new Set(all.map(i=>i.name)).size,all.length);
  const seen=new Set();
  for(const [name,family] of Object.entries({'Three Lives':'corner','Books Are Magic':'picture','Strand':'stacks',
    'Mysterious Bookshop':'study','Dashwood':'gallery','Housing Works':'cafe'})){
    const place=shop(name),list=menuFor(place).filter(row=>row.model==='book');
    assert.equal(bookseller(place),family);
    assert.deepEqual(list.slice(0,4).map(item=>item.jacket),frontTable(place));
    assert.deepEqual(list.slice(4).map(({edition:id,author,name:title})=>({id,title,author})),classics);
    assert.equal(new Set(list.map(item=>item.sku)).size,4+classics.length);
    for(const item of list){
      assert.deepEqual(item,all[item.jacket]);
      if(item.jacket<48)seen.add(item.sku);
    }
    const sim={room:{place,x:0,z:0,tx:1,tz:0,nx:0,nz:1,a:0,b:1,register:{a:0,b:4}},
      elapsed:0,cash:80,player:{mode:'walk',y:0},_say(){}};
    const bag=sim.shopping=new Shopping(sim);
    assert.equal(purchaseStock(sim,place,all.find(row=>!list.some(i=>i.sku===row.sku))),null);
    const item=list[0];
    for(let i=0;i<2;i++)assert.deepEqual(purchaseStock(sim,place,item),{paid:0});
    assert.equal(sim.cash,80);
    assert.equal(sim.player.carry,item.sku);
    assert.equal(bag.payCharges(place),false);
    sim.room.b=3;
    assert.ok(bag.payCharges(place));
    assert.match(sim.player.carry,/^parcel-/);
    assert.equal(sim.cash,80-2*item.price);
    assert.equal(sim.purchases[item.sku],2);
  }
  assert.ok(seen.size>=16);
});

test('every jacket has a complete inspection model and leaves the shared print sheet alive',()=>{
  for(const item of fittingStock('books')){
    const display=showroomModel(item);
    assert.equal(display.children.length,1);
    const {geometry,material}=display.children[0];
    const {position,uv,normal}=geometry.attributes;
    assert.ok(position.count===uv.count&&position.count===normal.count);
    assert.ok(uv.array.every(c=>c>0 && c<1));
    assert.ok(position.array.every(Number.isFinite));
    assert.ok(normal.array.every(Number.isFinite));
    assert.ok(geometry.index.array.every(i=>i<position.count));
    let releases=0;
    material.map={dispose(){releases++;}};
    geometry.addEventListener('dispose',()=>releases++);
    material.addEventListener('dispose',()=>releases++);
    disposeSample(display);
    assert.equal(releases,2);
  }
});
