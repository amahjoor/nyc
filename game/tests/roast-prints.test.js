import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {fixtureInBatch,prepareFurnishings,unpackFurnishings} from '../dist/shop-prep.js';
import {shopDetails} from '../dist/shop-detail.js';
import {roastGallery,houseBlend,roastEdition} from '../dist/roast-prints.js';

function layout(name='DUSK ROASTERS',id='dusk',tx=1,width=6.05,depth=6.6){
  return planRoom({
    place:{kind:'coffee',name,id,x:175,z:-31},
    x:175,z:-31,tx,tz:0,nx:0,nz:1,skew:.15,width,
  },(_,z)=>z>=-31-depth);
}

test('the sign on the awning selects the house blend on the bags and the wall',()=>{
  assert.equal(houseBlend(layout('EAST COFFEE','mercer-coffee')),null);
  assert.equal(houseBlend(layout('BLUE MATCHA')),null);
  const original=layout('EAST COFFEE','mercer-coffee');
  assert.equal(roastGallery(original)[0],12);
  const other=layout();
  assert.ok(!roastGallery(other).includes(12));
  const changed=layout('Spring Roasters','mercer-coffee');
  assert.deepEqual(houseBlend(changed).edition,roastEdition(changed.name));
  assert.deepEqual(roastEdition(' Dusk   Roasters '),roastEdition('DUSK ROASTERS'));
  assert.equal(roastEdition('Dusk Roasters').plate,0);
  assert.equal(roastEdition('Rail Coffee').plate,1);
  assert.equal(roastEdition('Second Cuppa').plate,2);
});

test('the room worker keeps the same print on the clear wall and both sets of shelves',()=>{
  for(const tx of [-1,1])for(const depth of [6.6,13.4]){
    const plan=layout('DUSK ROASTERS','dusk',tx,6.05,depth);
    const detail=shopDetails(plan,0);
    for(const item of plan.things)if(fixtureInBatch(item))detail.draw(item);
    const {transfer,result}=prepareFurnishings(structuredClone(plan));
    const ready=unpackFurnishings(plan,structuredClone(result,{transfer}));
    assert.deepEqual(ready.blend,detail.blend);
    assert.equal(ready.blend.edition.line,'DUSK');
    const {labels}=ready.blend;
    assert.equal(labels.filter(p=>p.w>.9 && p.side===1).length,1);
    assert.ok(labels.some(p=>p.w<.2 && p.side===-1));
    assert.ok(labels.some(p=>p.w<.2 && p.side===0));
    for(const {a,b,up} of labels)assert.ok(Math.abs(a)<plan.width*.5 && b>0 && b<plan.depth && up>0);
  }
});
