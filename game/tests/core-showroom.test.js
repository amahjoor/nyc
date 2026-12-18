import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from '../dist/vendor/three.module.min.js';
import {CORE_STORES,coreFront} from '../dist/core-stores.js';
import {planCore} from '../dist/core-layout.js';
import {prepareFurnishings,shopWorkshop} from '../dist/shop-prep.js';
import {mountCore} from '../dist/core-materials.js';
import {disposeStation} from '../dist/station-signs.js';

test('each Core showroom transfers its geometry and bounded display atlas through the shop worker',()=>{
  let worker;
  const shop=shopWorkshop(()=>worker={terminate(){},postMessage(room){
    const {result,transfer}=prepareFurnishings(structuredClone(room));
    assert.equal(result.stamps.filter(s=>s.key==='phones').length,room.things.filter(t=>t.shape==='phone').length);
    worker.onmessage({data:structuredClone(result,{transfer})});
    assert.ok(transfer.every(buffer=>buffer.byteLength===0));
  }});
  for(const place of CORE_STORES){
    const room=planCore(coreFront(place)),root=new Group();
    assert.equal(shop.ready(room),false);
    assert.equal(shop.ready(room),true);
    const packed=shop.take(room);
    assert.ok(packed);
    assert.equal(shop.take(room),null);
    const {closed}=mountCore(root,room,packed);
    closed(true);closed(false);
    assert.equal(root.children.length,5);
    for(const mesh of root.children){
      const g=mesh.geometry;
      g.computeBoundingBox();
      if(g.index.count===0)continue;
      assert.ok(g.boundingBox.max.y<55 && g.boundingBox.min.y>-12,place.name);
      assert.ok(g.boundingBox.max.x<room.width && g.boundingBox.min.x>-room.width,place.name);
      assert.ok(g.boundingBox.min.z>-room.depth-5,place.name);
    }
    disposeStation(root);
  }
  shop.dispose();
});
