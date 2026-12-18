import test from 'node:test';
import assert from 'node:assert/strict';
import {booklet,openBooklet} from '../dist/shop-reading.js';
import {bookIndex} from '../dist/library-pages.js';
import {jackets} from '../dist/book-catalog.js';
import {classics} from '../dist/classics.js';
import {booksForSale} from '../dist/bookseller.js';
import {ownedStock} from '../dist/shop-stock.js';
import {browseShop} from '../dist/shop-preview.js';
import {corePhones} from '../dist/core-products.js';
import {Shopping} from '../dist/shopping.js';
import {openInventory} from '../dist/food-counter.js';

test('the physical SKU, inventory, reader and bookmarks identify one edition',async()=>{
  const all=booksForSale('books');
  const counts=Object.fromEntries(all.map(({sku})=>[sku,1]));
  assert.deepEqual(ownedStock({purchases:counts}),all.toReversed());
  assert.equal(new Set(all.map(b=>b.edition)).size,jackets.length+classics.length);
  assert.ok(!booklet('folio-01')&&!booklet('folio-48')&&!booklet('folio-../01'));
  const openings=new Set(),plates=new Set();
  for(const item of all){
    const entry=booklet(item.edition);
    if(!entry){
      assert.deepEqual(classics[item.jacket-48],{id:item.edition,title:item.name,author:item.author});
      continue;
    }
    assert.equal(entry.title,item.name);
    assert.equal(entry.author,item.author);
    const book=await openBooklet(entry),index=bookIndex(book);
    assert.ok(book.chapters.length>=2);
    let words=0;
    for(const [i,section] of book.chapters.entries()){
      assert.ok(section.title && section.blocks.length>1);
      if(entry.section===3&&!i){
        assert.ok(section.caption&&typeof section.illustrate==='function');
        plates.add(section.caption);
      }
      for(const [kind,text] of section.blocks){
        assert.ok(['paragraph','verse'].includes(kind));
        assert.ok(text.trim()&&!/undefined|placeholder|\ufffd/i.test(text));
        words+=text.match(/\S+/g).length;
      }
      assert.equal(index.locate({chapter:i,block:1,offset:1}).chapter,i);
    }
    openings.add(book.chapters[0].blocks[0][1]);
    assert.ok(words>150,item.name);
  }
  assert.equal(openings.size,jackets.length);
  assert.equal(plates.size,12);
});

test('reading the same copy at the display, before paying and after paying never triggers another sale',()=>{
  const place={kind:'books',group:'shop',id:'sample',name:'Three Lives',x:4,z:0};
  const room={place,x:0,z:0,tx:1,tz:0,nx:0,nz:1,a:0,b:1,register:{a:0,b:4}};
  const sim={room,player:{mode:'walk',y:0},elapsed:0,cash:92,_say(){}};
  const bag=sim.shopping=new Shopping(sim),menu=booksForSale(place),item=menu[0];
  let pick,reads=0;
  const interaction={
    openList(title,rows,select,opts){
      pick=name=>{
        const row=rows.find(row=>row.name===name);
        assert.ok(row&&!row.disabled,title+' / '+name);
        opts?.onClose?.();select(row);
      };
    },
    openBook(world,book,back,available){
      assert.equal(world,sim);
      assert.equal(book.edition,item.edition);
      assert.ok(available());
      reads++;
      back();
    }
  };
  const ctx={sim,interaction,menu,title:place.name,available:()=>true,$:key=>{
    if(key==='shop-mirror')throw Error('no 3D context');
    return {};
  },getLook:()=>({}),save(){}};
  browseShop({...ctx,start:item.sku});
  pick('Read a few pages');
  assert.equal(sim.cash,92);
  assert.equal(bag.charges(place),0);
  pick('Take to register');
  openInventory(ctx);pick(item.name);pick('Read');
  assert.equal(bag.charges(place),item.price);
  assert.equal(sim.player.carry,item.sku);
  room.b=3;
  assert.ok(bag.payCharges(place));
  openInventory(ctx);pick(item.name);pick('Read');
  assert.equal(reads,3);
  assert.equal(sim.purchases[item.sku],1);
  assert.equal(sim.cash,92-item.price);
  assert.equal(bag.charges(place),0);
});

test('an edition label on a Core phone never offers a reading action',()=>{
  const place={core:true,kind:'electronics',id:'core',name:'Core'},item=corePhones[0];
  const sim={room:{place},player:{mode:'walk'},cash:2000,purchases:{[item.sku]:1}};
  sim.shopping=new Shopping(sim);
  const $=key=>{if(key==='shop-mirror')throw Error('no 3D context');return {};};
  let rows,pick;
  const interaction={openList(title,items,onPick){
    rows=items;pick=name=>onPick(items.find(row=>row.name===name));
  }};
  const ctx={sim,interaction,$,getLook:()=>({}),available:()=>true};
  browseShop({...ctx,menu:corePhones,title:place.name});
  pick(item.name);
  assert.ok(rows.some(row=>row.action==='unpaid'));
  assert.ok(!rows.some(row=>row.action==='read'));
  openInventory(ctx);
  pick(item.name);
  assert.ok(rows.some(row=>row.name==='Use this phone'));
  assert.ok(!rows.some(row=>row.name==='Read'));
});
