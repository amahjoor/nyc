import assert from 'node:assert/strict';
import test from 'node:test';
import {amountDue,guestCheck,gratuity,checkPrice} from '../dist/guest-check.js';

test('the guest copy combines refills but separates different prices and excludes unserved food',()=>{
  const table={bar:true},room={place:{name:'Sullivan'},seats:[{}, {counterPlace:{}}, {counterPlace:table}]};
  const order=(name,price,state)=>({item:{name},state,price});
  const items=[order('Cider',5.11,'eaten'),order('Fries',7.17,'packed'),order('Cider',5.11,'eating'),
    order('Cider',6.15,'table'),order('Rarebit',8.7,'pass'),order('Side',4,'ordered'),order('Cake',8,'cooking')];
  const check=guestCheck({room,table,items},'Mei');
  assert.deepEqual(check,{place:'Sullivan',seat:'Bar 02',server:'Mei',total:23.54,lines:[
    {name:'Cider',count:2,amount:10.22},{name:'Fries',count:1,amount:7.17},{name:'Cider',count:1,amount:6.15}
  ]});
  assert.equal(amountDue(items),check.total);
  assert.equal(gratuity(check.total,.18),4.24);
  assert.equal(checkPrice(check.total+gratuity(check.total,.18)),'$27.78');
  assert.equal(gratuity(10.25,.18),1.85);
  assert.equal(gratuity(10.10,.15),1.52);
  assert.equal(checkPrice(2),'$2.00');
  items[0].state='cooking';
  assert.equal(amountDue(items),18.43);
  assert.equal(check.total,23.54,'printed ticket is a snapshot');
});
