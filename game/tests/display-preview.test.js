import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {forms,rails,collectionRails,footwear} from '../dist/display-stock.js';
import {readDisplays,streetDisplays} from '../dist/display-preview.js';
import {planRoom} from '../dist/interiors.js';
import {roomPoint} from '../dist/room.js';

const bin=readFileSync(new URL('../dist/assets/shop-scenes/lookbook.bin',import.meta.url));
const library=readDisplays(Uint8Array.from(bin).buffer);

test('a single compact library covers every fitted model, rail and pair of shoes',()=>{
  assert.ok(bin.byteLength<65536);
  assert.throws(()=>readDisplays(Uint8Array.from(bin.subarray(0,-1)).buffer));
  for(const key of [...Object.keys(forms),...[...rails,...collectionRails,...Object.values(footwear)].map(row=>row[0])]){
    const {vertices,indices,span}=library.get(key);
    assert.ok(vertices.every(Number.isFinite),key);
    assert.ok(indices.length<=430*3&&indices.length>90,key);
    if(!forms[key])continue;
    for(let k=0;k<3;k++)assert.ok(Math.abs(span[k]-forms[key][k])<.001,key);
    const heights=vertices.filter((_,i)=>i%6===1);
    assert.ok(Math.min(...heights)<.05 && Math.max(...heights)>1.64,key);
  }
});

test('preview fittings cover the same footprints in both street directions on a skewed lot',()=>{
  for(const tx of [1,-1])for(const skew of [-.18,.11])for(const name of ['Bridge Denim','Club Couture','Sunday Yoga']){
    const room=planRoom({x:30,z:12,tx,tz:0,nx:0,nz:1,skew,width:7,
      place:{id:name,kind:'clothes',name,x:30,z:12}},(_,z)=>z<=12&&z>-1);
    const points=[],colors=[],draw=streetDisplays(room,9,points,colors,library);
    assert.equal(draw({shape:'table'}),false);
    let slots=0;
    for(const p of room.shopScenes){
      const model=library.get(p.id);
      if(!model)continue;
      const start=points.length;
      for(const t of p.fixtures||[p.fixture])assert.equal(draw(t),true);
      assert.equal(points.length-start,model.indices.length*3,'group of garments drawn once');
      const [x,z]=roomPoint(room,p.a,p.b);
      const radius=Math.hypot(...[0,2].map(k=>model.span[k]))/2+.08;
      for(let i=start;i<points.length;i+=3){
        assert.ok(Math.hypot(points[i]-x,points[i+2]-z)<radius,p.id);
        assert.ok(points[i+1]>9+p.y-.09&&points[i+1]<=9+p.y+model.span[1]+.07,p.id);
      }
      slots++;
    }
    assert.equal(colors.length,points.length);
    assert.ok(colors.every(v=>v>=0&&v<=1));
    assert.ok(slots>=4,name);
  }
});
