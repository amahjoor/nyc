import test from 'node:test';
import assert from 'node:assert/strict';
import {dress,seeded} from '../dist/crowd.js';
import {clothesFor,chooseVariant} from '../dist/human-cast.js';
import {streetOutfit,separateOutfits} from '../dist/street-wardrobe.js';

test('dyes vary a shared sports kit without taking more draws from the street simulation',()=>{
  const actual=seeded(914),reference=seeded(914),pairs=new Set();
  for(let i=0;i<240;i++){
    const look={outfit:'athletic',member:19,height:1.5+i/680,top:0xb23a31,bottom:0x26232f};
    streetOutfit(look,actual,.65);
    assert.equal(look.variant,chooseVariant(19,reference,.65));
    pairs.add(look.top+'/'+look.bottom);
  }
  assert.equal(actual(),reference());
  assert.ok(pairs.size>=8);
});

test('new arrivals avoid an identical outfit without changing passersby or their own gait and voice',()=>{
  const random=seeded(321);
  let changed=0;
  for(let i=0;i<180;i++){
    const look=dress('athletic',random,null,.7,9);
    const twin={look:Object.freeze({...look})};
    separateOutfits(look,[twin],.7);
    const to=clothesFor(look.member,look.variant),from=clothesFor(twin.look.member,twin.look.variant);
    if(look.variant!==twin.look.variant){
      changed++;
      if(from&&to)assert.ok(from.top!==to.top || from.bottom!==to.bottom);
    }
    for(const key of ['member','voiceKey','height','kit','pace'])assert.equal(look[key],twin.look[key]);
    const chosen={...look};
    separateOutfits(look,[],.7);
    assert.deepEqual(look,chosen);
  }
  assert.ok(changed>145);
});
