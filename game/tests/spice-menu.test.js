import test from 'node:test';
import assert from 'node:assert/strict';
import {menuFor,plateStyle,legacyDish} from '../dist/menu.js';
import {spiceHouse} from '../dist/spice-house.js';
import {placeSeed} from '../dist/places.js';
const houses={
  asian:{'Pho 87':'pho','Bánh Mì':'baguette','Wok work':'wok','Momo':'baskets'},
  indian:{'Dosa Delight':'dosa','Hyderabadi':'biryani','Punjabi Kitchen':'tandoor','Chai Samosa':'chaat'},
  thai:{'Zaab Zaab':'somTam','Boat noodles':'noodles','Curry House':'curry','Night Market':'market'},
  african:{'Joloff':'jollof','Brooklyn Suya':'suya','Bunna Cafe':'injera','Lagos':'egusi'}
};
for(const [kind,shops] of Object.entries(houses)){
  test(kind+' counter specialties correspond to purchasable servings without renumbering the saved menu',()=>{
    const rows=menuFor({kind});
    for(const [registeredName,expected] of Object.entries(shops))for(let x=1;x<64;x++){
      const place={id:x,kind,name:'Short name',registeredName,x,z:0};
      const {key,plates}=spiceHouse(place,placeSeed(place));
      assert.equal(key,expected);
      const options=menuFor(place);
      assert.equal(options.length,8);
      assert.deepEqual(options.slice(0,3),rows.slice(0,3));
      const dishes=new Set(options.map(row=>plateStyle(row.name)));
      for(const plate of plates)assert.ok(dishes.has(plate),expected+' '+plate);
      assert.equal(new Set(options.map(t=>t.name)).size,options.length);
    }
    rows.forEach((row,i)=>assert.deepEqual(legacyDish(kind,String(i)),row));
  });
}
