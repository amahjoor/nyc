import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planRoom } from '../dist/interiors.js';
import { shopDetails } from '../dist/shop-detail.js';
import {counterPath} from '../dist/shop-life.js';
import {fittingStock} from '../dist/shop-stock.js';
import { rails, boots, forms, displayLooks, collectionRails, footwear, fittingGlass, fashionBays } from '../dist/display-stock.js';
import { furnishShopScenes } from '../dist/shop-scenes.js';

const shop=(tx,kind='clothes')=>planRoom({
  x:0,z:0,tx,tz:0,nx:0,nz:1,width:6.93,place:{kind,id:'mercer-'+kind,name:'MARLOW',x:175,z:-31},
},(_,z)=>z<=0 && z>-16);

test('fitted rails match the items a shopper approaches on both street windings',()=>{
  for(const direction of [-1,1]){
    const room=shop(direction),snapshot=structuredClone(room.things);
    const scenes=furnishShopScenes(room);
    assert.deepEqual(room.things,snapshot);
    assert.ok(scenes.some(p=>p.id==='mercer-form'));
    for(const [id,...items] of [...rails,boots]){
      const display=scenes.find(s=>s.id===id);
      assert.deepEqual(display.fixtures.map(s=>s.more.sku),items);
      for(const [i,t] of display.fixtures.entries()){
        assert.ok(room.things.includes(t));
        if(id!==boots[0])assert.ok(Math.abs(display.a+(i-1)*.34*direction-t.a)<1e-6);
      }
    }
    const first=scenes.find(p=>p.id===rails[0][0]);
    first.fixtures[1].more.sku='alternate';
    assert.ok(!furnishShopScenes(room).some(s=>s.id===first.id));
  }
});

test('fitted displays keep their metre scale, texture, attributes and triangle budgets',()=>{
  for(const [id] of [...Object.entries(forms),...rails,...collectionRails,...Object.values(footwear)]){
    const data=readFileSync(new URL('../dist/assets/shop-scenes/'+id+'.glb',import.meta.url));
    assert.equal(data.readUInt32LE(8),data.length,id);
    const n=data.readUInt32LE(12),doc=JSON.parse(data.toString('utf8',20,20+n));
    const primitive=doc.meshes[0].primitives[0],attrs=primitive.attributes;
    const bounds=doc.accessors[attrs.POSITION];
    for(const channel of ['NORMAL','COLOR_0','TEXCOORD_0'])
      assert.equal(doc.accessors[attrs[channel]].count,bounds.count,id+' '+channel);
    assert.ok(doc.images[0].bufferView!=null,id);
    assert.ok(doc.bufferViews.every(view=>view.byteOffset+view.byteLength<=data.length-28-n),id);
    const tris=doc.accessors[primitive.indices].count/3;
    assert.ok(tris>1000 && tris<=(id.endsWith('-form')?12500:18000),id);
    if(id.endsWith('-rail')){
      assert.ok(bounds.min[1]>-.08 && Math.abs(bounds.max[1]-.63)<.02,id);
      assert.ok(Math.max(-bounds.min[0],bounds.max[0])<.62,id);
    }else{
      assert.ok(Math.abs(bounds.min[1])<.001,id);
      if(forms[id]){
        for(const [i,span] of forms[id].entries())assert.ok(Math.abs(bounds.max[i]-bounds.min[i]-span)<.001,id);
      }else assert.ok(bounds.max[1]>.091 && bounds.max[1]<(id==='track-shoes'?.147:.39),id);
    }
  }
});

test('all open stemware in a dining room shares one translucent batch',()=>{
  for(const kind of ['italian','clothes']){
    const room=shop(-1,kind),details=shopDetails(room,0);
    for(const t of room.things)details.draw(t);
    const furniture=details.mesh(null);
    assert.equal(furniture.children.length,kind==='italian'?1:0);
    if(kind==='italian'){
      const {geometry,material}=furniture.children[0];
      assert.ok(material.transparent && !material.depthWrite && material.forceSinglePass);
      assert.ok(geometry.index.count>0);
    }
    furniture.traverse(part=>{part.geometry.dispose();part.material.dispose();});
  }
});

test('each clothing house fits its own stock and leaves a way to the cashier',()=>{
  const plans=new Map();
  for(const tx of [-1,1])for(const width of [4,5.4,6,6.3,7])for(const depth of [4,7,10,14]){
    for(const name of ['Test Denim','Sunday Yoga','Couture','MARLOW']){
      const place={kind:'clothes',name,id:name==='MARLOW'?'mercer-clothes':name,x:12,z:23};
      const front={x:0,z:0,nx:0,nz:1,tx,tz:0,width,place,returns:[{side:1,length:2.84}]};
      const r=planRoom(front,(_,z)=>z>=-depth), label=[name,tx,width,depth].join(' ');
      assert.ok(counterPath(r) && r.register,label);
      const stock=new Set(fittingStock(place).map(t=>t.sku));
      for(const t of r.things)if(t.more?.sku)assert.ok(stock.has(t.more.sku),label);
      for(const photo of fashionBays(r)){
        assert.ok(photo.b-photo.h*.331>(photo.side===1?2.84:0),label);
        assert.ok(photo.up+photo.h<3,label);
      }
      if(width>=6 && r.depth>=6){
        assert.ok(r.shopScenes.some(t=>t.id===footwear[r.finish.house][0]),label);
        assert.ok(fittingGlass(r),label);
      }
      if(width===7 && depth===14){
        plans.set(r.finish.house,JSON.stringify(r.things.filter(t=>t.solid).map(t=>[t.a,t.b,t.w,t.d])));
        const detail=shopDetails(r,0);
        for(const t of r.things)detail.draw(t);
        const mesh=detail.mesh(null);
        assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite),label);
        assert.ok(mesh.geometry.index.count<300000,label);
        mesh.geometry.dispose();mesh.material.dispose();
      }
    }
  }
  assert.equal(new Set(plans.values()).size,4);
});

test('the look on each dressed figure is assembled from one piece per slot',()=>{
  const stock=fittingStock('clothes');
  for(const [id,skus] of Object.entries(displayLooks)){
    assert.ok(forms[id],id);
    const slots=skus.map(sku=>stock.find(p=>p.sku===sku)?.slot);
    assert.deepEqual(slots,skus.length===3?['top','bottom','shoes']:['top','bottom'],id);
  }
});
