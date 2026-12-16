import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {fixtureInBatch,prepareFurnishings,unpackFurnishings} from '../dist/shop-prep.js';
import {displayStrips} from '../dist/shop-daylight.js';
import {shopDetails} from '../dist/shop-detail.js';
import {roastShelves} from '../dist/roast-shelves.js';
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

test('each shelf stocks the house blend and leaves room beside every bag',()=>{
  const counts=new Set();
  for(const width of [4.2,4.5,4.78,5.72,6.05,8.82]){
    const plan=layout('DUSK ROASTERS','coffee-'+width,-1,width,7.2);
    const shelves=plan.things.filter(t=>t.counter==='display');
    assert.equal(shelves.length,2);
    const lights=displayStrips(plan);
    assert.equal(lights.length,4);
    assert.ok(lights.some(p=>p.w>0),'the pastry case keeps its own light');
    for(const row of shelves){
      const light=lights.find(p=>p.w<0 && Math.abs(p.z-row.y)<.02);
      assert.ok(light && Math.abs(light.y-row.b+row.d*.5)<.02);
      assert.ok(-light.w<row.w*.5 && -light.w>row.w*.44);
      const bags=plan.things.filter(t=>t.shape==='coffeeBag' && Math.abs(t.y-row.y-row.h)<.0001);
      counts.add(bags.length);
      assert.ok(bags.some(b=>b.blend===0));
      for(const [j,p] of bags.entries()){
        assert.ok(Math.abs(p.a-row.a)+p.w*.5<row.w*.5);
        assert.ok(Math.abs(p.b-row.b)+p.d*.5<row.d*.5);
        for(const q of bags.slice(j+1))
          assert.ok(Math.abs(p.a-q.a)>(p.w+q.w)*.5+.007);
      }
    }
  }
  assert.ok(counts.size>2);
});

test('brew gear and printed stock share a stable shelf without covering the brackets',()=>{
  const room=layout('DUSK ROASTERS','dusk',-1,6.12,12);
  const arrangements=new Set(),kinds=new Set();
  for(let i=0;i<64;i++){
    room.finish.seed=Math.imul(i,0x45d9f3b)>>>0;
    const rows=roastShelves(room);
    assert.deepEqual(rows,roastShelves(structuredClone(room)));
    assert.equal(rows.length,4);
    arrangements.add(rows.flatMap(row=>row.items.map(p=>p.kind==='bag'?p.label:p.kind)).join());
    for(const row of rows){
      assert.equal(row.items.filter(p=>p.label===0).length,2);
      for(const [j,t] of row.items.entries()){
        kinds.add(t.kind);
        assert.ok(Math.abs(t.a-row.a)+t.w*.5<row.w*.5);
        assert.ok(Math.abs(t.b-row.b)+t.d*.5<row.d*.5);
        for(const q of row.items.slice(j+1))
          assert.ok(Math.abs(t.b-q.b)>(t.d+q.d)*.5+.005);
        if(row.y<2 && Math.abs(t.b-row.b)+t.d*.5>.798)
          assert.ok(row.y+row.h+t.h<2.16-.176);
      }
    }
  }
  assert.ok(arrangements.size>48);
  assert.deepEqual([...kinds].sort(),['bag','cups','dripper','kettle','moka','pitcher','plant','tin']);
});

test('roast shelves begin in the first solid bay beyond a corner window',()=>{
  const room=layout('Dusk Roasters','open-corner',1,6.05,12);
  for(const [length,bays] of [[1.9,2],[4,1],[room.depth,0]]){
    room.returns=[{side:-1,length}];
    const rows=roastShelves(room);
    assert.equal(rows.length,2*bays);
    for(const row of rows)assert.ok(row.b-row.d/2>length+.25);
    const fronts=shopDetails(room,0).blend.labels.filter(t=>t.side===-1);
    assert.equal(fronts.length,2*rows.length);
    for(const t of fronts)assert.ok(t.b-t.w/2>length+.25);
  }
  room.returns=[{side:1,length:room.depth}];
  assert.equal(roastShelves(room).length,4);
});
