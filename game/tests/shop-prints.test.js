import test from 'node:test';
import assert from 'node:assert/strict';
import {Texture,TextureLoader} from '../dist/vendor/three.module.min.js';
import {buildShopPrint} from '../dist/shop-prints.js';
import {counterMenu} from '../dist/counter-menu.js';
import {fittingSheets,sheetOffset} from '../dist/service-art.js';

test('shop walls and menu board share one image, even if a preview closes while it is pending',async t=>{
  const original=globalThis.Image;
  globalThis.Image=class {};
  t.after(()=>{if(original)globalThis.Image=original;else delete globalThis.Image;});
  const images=[];
  t.mock.method(TextureLoader.prototype,'load',(_url,done,_progress,fail)=>{
    const map=new Texture();
    images.push({done:()=>{map.image={naturalWidth:1280,naturalHeight:1280};done(map);},fail});
    return map;
  });
  for(const sheet of [18,19]){
    const stock=fittingSheets[sheet-sheetOffset];
    const old={map:stock.map,ready:stock.ready,loaded:stock.loaded,url:stock.url};
    Object.assign(stock,{ready:{value:false},map:null,url:new URL(old.url)});
    t.after(()=>Object.assign(stock,old));
    const room={x:0,z:0,tx:1,tz:0,nx:0,nz:1,name:'Lunch',place:{kind:'indian'},
      finish:{quick:'dosa',sheet,feature:'#177',cover:[5],prints:[{h:.67,b:3,a:1,up:1,tile:3}]},
      board:{lines:[['Dosa',12]]}};
    const photo=buildShopPrint(room,0);
    assert.equal(photo.visible,false);
    let drawn=0;
    const board=()=>counterMenu({width:540,height:240},
      {fillRect(){},fillText(){},drawImage(){drawn++;}},room,{});
    const gone=board(),active=board();
    gone.release();
    assert.equal(images.length,1);
    const ok=sheet===18;
    const one=images.pop();
    if(ok)one.done();else one.fail();
    await Promise.all([gone.ready,active.ready,photo.userData.printReady]);
    assert.equal(photo.visible,ok);
    assert.equal(stock.ready.value,ok);
    assert.equal(drawn,Number(ok));
    active.release();
    photo.material.forEach(m=>m.dispose());
    photo.geometry.dispose();
    stock.map.dispose();
  }
});
