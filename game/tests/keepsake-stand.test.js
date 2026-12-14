import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group} from '../dist/vendor/three.module.min.js';
import {keepsakeStand} from '../dist/keepsake-stand.js';
import {keptEdition} from '../dist/city-gifts.js';
import {createHousing} from '../dist/property-market.js';
import {homePlan} from '../dist/home-plans.js';

test('even the narrowest residential coffee table has space beside the books on either side',()=>{
  const lots=JSON.parse(readFileSync(new URL('../dist/residential-lots.json',import.meta.url)));
  const tables=createHousing(lots).homes.map(home=>{
    const plan=homePlan(home);
    const t=plan.things.find(t=>t.model?.startsWith('tableCoffee'));
    assert.ok(t);
    return t;
  });
  for(const turn of [1,3]){
    const t=tables.filter(t=>t.turn===turn).sort((a,b)=>a.d-b.d)[0];
    const root=new Group(),display=keepsakeStand({things:[t]},root);
    for(const sku of ['nyc-train','nyc-frame-0','nyc-spire','nyc-folio-8','nyc-ferry','nyc-mug-3']){
      const item=keptEdition(sku);
      display(item);
      assert.equal(root.children.length,1);
      const mesh=root.children[0],g=mesh.geometry;
      assert.equal(mesh.userData.keepsake,sku);
      assert.equal(mesh.layers.mask,2);
      g.computeBoundingBox();
      const {min,max}=g.boundingBox;
      assert.ok(Math.abs(min.y-t.h)<.0001);
      for(const edge of [min,max]){
        assert.ok(Math.abs(edge.x-t.a)<t.w/2);
        assert.ok(Math.abs(edge.z-t.b)>.16 && Math.abs(edge.z-t.b)<t.d/2);
      }
      if(item.form==='frame')assert.ok(g.attributes.uv.array.some(x=>x>0));
    }
    display();
    assert.equal(root.children.length,0);
  }
});
