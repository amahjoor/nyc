import test from 'node:test';
import assert from 'node:assert/strict';
import { fittingStock, purchaseStock } from '../dist/shop-stock.js';
import { cityPrints, giftHouse } from '../dist/city-gifts.js';
import { Shopping } from '../dist/shopping.js';
import { menuFor } from '../dist/menu.js';
import { showroomModel, disposeSample } from '../dist/showroom-models.js';
import { citySheet } from '../dist/keepsake-models.js';
import { fittingSheets,sheetOffset } from '../dist/service-art.js';

function shop(kind,name,point={x:0,z:0}){
  return {kind,name,x:point.x,z:point.z,group:'shop',id:name};
}

test('the nearest print leads the local range and editions stay in the collection after checkout',()=>{
  for(const point of cityPrints){
    const place=shop('gifts','NY Souvenirs',point);
    const list=fittingStock(place);
    assert.equal(list[0].tile,point.tile);
    assert.equal(new Set(list.map(i=>i.sku)).size,list.length);
    assert.deepEqual(menuFor(place).filter(i=>i.sku),list.map(row=>({effect:'gift',...row})));
    const sim={room:{place,register:{a:0,b:3},a:0,b:1},player:{},cash:100,_say(){}};
    sim.shopping=new Shopping(sim);
    for(let i=0;i<2;i++)assert.equal(purchaseStock(sim,place,list[0]).paid,0);
    assert.equal(sim.cash,100);
    assert.equal(sim.shopping.payCharges(place),false);
    sim.room.b=2;
    assert.equal(sim.shopping.payCharges(place),true);
    assert.equal(sim.purchases[list[0].sku],2);
    assert.equal(sim.cash,100-list[0].price*2);
    const other=shop('gifts','NY Souvenirs',cityPrints[(point.tile+1)%16]);
    assert.equal(purchaseStock(sim,other,list[0]),null);
    assert.equal(purchaseStock(sim,place,{...list[0],sku:'unavailable'}),null);
  }
});

test('keepsakes have bounded 3D inspection geometry and preserve the shared print sheet',()=>{
  assert.ok(fittingSheets[citySheet-sheetOffset].url.pathname.endsWith('/nyc-prints.webp'));
  const forms=new Set();
  for(const [kind,label,line] of [
    ['gifts','Waterfront Museum Store','museum'],['art','Poster Gallery','gallery'],
    ['gifts','Souvenirs','souvenir'],['stationery','Paper Corner','paper'],
    ['art','Studio Supplies','studio'],['stationery','Exchange Letterpress','press'],
  ]){
    const place=shop(kind,label);
    assert.equal(giftHouse(place),line);
    for(const item of fittingStock(place)){
      if(forms.has(item.form))continue;
      forms.add(item.form);
      const object=showroomModel(item),mesh=object.children[0],g=mesh.geometry;
      assert.ok(g.boundingBox.min.y>=-1e-6 && g.boundingBox.max.y<.6,item.form);
      assert.ok(g.index.count>6 && g.index.count<12000,item.form);
      for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite));
      const {uv}=g.attributes;
      let faces=0;
      for(let i=0;i<uv.count;i++){
        const u=uv.getX(i),v=uv.getY(i);
        if(u<0)continue;
        assert.equal(Math.floor(u*4)+Math.floor((1-v)*4)*4,item.tile);
        faces++;
      }
      assert.equal(faces>0,['frame','card','folio','journal','mug'].includes(item.form));
      disposeSample(object);
      const next=showroomModel(item);
      assert.notEqual(next.children[0].geometry,g);
      disposeSample(next);
    }
  }
  assert.equal(forms.size,12);
});
