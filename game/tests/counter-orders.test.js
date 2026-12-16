import test from 'node:test';
import assert from 'node:assert/strict';
import {counterChoice} from '../dist/counter-orders.js';
import {counterOrder} from '../dist/cafe-houses.js';
import {beverage} from '../dist/shopping.js';
import {menuFor} from '../dist/menu.js';

test('drinks on every café board can go to a table or leave in the customer’s hand',()=>{
  const houses={roast:'Roasters',espresso:'Espresso',pearl:'Bubble Tea',matcha:'Matcha',
    morning:'Brunch',press:'Daily Press'};
  for(const [cafe,name] of Object.entries(houses))for(let site=0;site<12;site++){
    const finish={cafe,signature:counterOrder[cafe]};
    const menu=menuFor({kind:cafe==='press'?'juice':'coffee',name,id:name+site,x:site,z:12});
    const drinks=menu.filter(beverage),orders=[new Set(),new Set()];
    for(let n=0;n<drinks.length*6;n++){
      const item=counterChoice(menu,finish,'cafe',n);
      if(['pearl','matcha','press'].includes(cafe) && n%3!==2)assert.equal(item.name,finish.signature);
      orders[n%2].add(item);
    }
    for(const side of orders)assert.deepEqual(side,new Set(drinks),name);
  }
});

test('a bar or pastry board with three choices avoids tying one to the takeaway queue',()=>{
  const food=['Croissant','Blueberry muffin','Black and white cookie'];
  const drinks=['Coffee','Latte','Iced coffee'];
  const menu=[...food,...drinks].map(name=>({name}));
  for(const mode of ['bar','cafe']){
    const bakery=mode==='cafe',out=new Set(),here=new Set();
    for(let number=0;number<18;number++){
      const {name}=counterChoice(menu,{bakery},mode,number);
      const toGo=bakery?number%6>=4:number%3===1;
      (toGo?out:here).add(name);
    }
    const expected=new Set(bakery?[...food,...drinks]:drinks);
    assert.deepEqual(here,expected);
    assert.deepEqual(out,expected);
  }
});
