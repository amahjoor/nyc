import test from 'node:test';
import assert from 'node:assert/strict';
import {readRegulars,rememberRound,returningOrder} from '../dist/regular-order.js';

const entry=(id,drink=false,price=5)=>({food:{id:'meal-coffee-'+id},drink,price,state:'table'});
const room={place:{id:'East'},staff:[{},{}]};
const server={spot:room.staff[0]};
const first={place:'East',staff:0,items:['meal-coffee-bagel','meal-coffee-tea'],repeats:1};
test('a repeat order resolves both items at today’s prices and another server offers no personal greeting',()=>{
  const bag={regulars:readRegulars([{...first,price:.01,name:'old menu'}])};
  assert.deepEqual(bag.regulars,[first]);
  const rows=[entry('tea',true,4),entry('bagel',false,8),entry('coffee',true)];
  const last=returningOrder(bag,room,server,rows);
  assert.equal(last.known,true);
  assert.equal(last.usual,false);
  assert.deepEqual(last.items,[rows[1],rows[0]]);
  assert.equal(returningOrder(bag,room,{spot:room.staff[1]},rows).known,false);
  assert.equal(returningOrder(bag,room,server,[rows[0],rows[2]]),undefined);
  assert.equal(returningOrder(bag,{...room,place:{id:'West'}},server,rows),undefined);
  bag.regulars[0].items[0]=rows[2].food.id;
  assert.equal(returningOrder(bag,room,server,rows),undefined);
});

test('only complete, paid rounds can become the usual at the last 24 venues',()=>{
  const bag={};
  const save=(shop,state='eaten',staff=0)=>{
    const food=entry('bagel');food.state=state;
    rememberRound(bag,{shop,paid:true,tender:'cash',firstRound:{staff,items:[food,entry('tea',true)]}});
  };
  rememberRound(bag,{shop:'East',firstRound:{staff:0,items:[entry('tea',true)]}});
  assert.ok(!bag.regulars);
  for(let i=0;i<40;i++)save(i);
  assert.equal(bag.regulars.length,24);
  assert.equal(bag.regulars.at(-1).place,'16');
  save('East','cooking');
  assert.equal(bag.regulars[0].place,'39');
  save('East','packed');
  assert.deepEqual(bag.regulars[0],first);
  save('East');
  assert.equal(bag.regulars[0].repeats,2);
  save('East','eaten',1);
  assert.equal(bag.regulars[0].repeats,1);
  assert.equal(bag.regulars[0].staff,1);
  assert.equal(bag.regulars.filter(row=>row.place==='East').length,1);
});

test('old saves, bad entries and duplicates cannot inject a price, dialogue or a third item',()=>{
  for(const record of [null,undefined,{},8,[false],['x']])assert.deepEqual(readRegulars(record),[]);
  for(const invalid of [{staff:-1},{place:''},{items:[]},{items:[{},1]},{items:[...first.items,'meal-coffee-juice']},
    {items:['<b>bad</b>']},{items:[first.items[0],first.items[0]]}]){
    assert.deepEqual(readRegulars([{...first,...invalid},first,{...first,repeats:99}]),[first]);
  }
});
