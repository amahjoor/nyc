import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planRoom } from '../dist/interiors.js';
import { KIND } from '../dist/places.js';
import { blocksShopEntry } from '../dist/room.js';

const plan=(kind,width=7,deep=10,skew=0)=>planRoom({
  x:0,z:0,tx:1,tz:0,nx:0,nz:1,skew,width,place:{kind,group:KIND[kind].group,name:'',x:0,z:0},
},(_,z)=>z>=-deep);
const ids=room=>new Set(room.shopScenes.map(p=>p.id));

test('shop scenes follow their trade, furniture and service surfaces',()=>{
  const cases={
    grocery:['market-scale','market-baskets'], barber:['barber-chair','barber-tools'],
    american:['diner-booth','service-pass'], florist:['florist-stand','florist-wrap'],
    books:['reading-shelf','book-display'], hardware:['repair-bench'], tailor:['tailor-table'], hotel:['reception-desk'],
  };
  for(const [kind,expected] of Object.entries(cases)){
    const room=plan(kind);
    assert.deepEqual(ids(room),new Set(expected),kind);
    for(const p of room.shopScenes.filter(p=>p.fixture)){
      assert.ok(room.things.includes(p.fixture));
      if(['barber-chair','diner-booth'].includes(p.id))assert.ok(room.seats.some(s=>s.fixture===p.fixture));
      assert.ok(!blocksShopEntry(room,p.fixture));
    }
  }
  const narrow=plan('grocery',4.4,6,.12), r=narrow.register;
  assert.ok(r && narrow.grocerySlots.length);
  for(const p of narrow.shopScenes.filter(p=>p.id==='market-scale')){
    const width=p.face[0]?p.size[2]:p.size[0], depth=p.face[0]?p.size[0]:p.size[2];
    assert.ok(Math.abs(p.a-r.a)>=(width+.53)/2 || Math.abs(p.b-r.b)>=(depth+.48)/2);
  }
});

test('every catalog entry ships a grounded textured mesh at its declared game size',()=>{
  const catalog=JSON.parse(readFileSync(new URL('../data/prop-references/shop-scenes/models.json',import.meta.url)));
  for(const [id,spec] of Object.entries(catalog)){
    const bytes=readFileSync(new URL('../dist/assets/shop-scenes/'+id+'.glb',import.meta.url));
    assert.equal(bytes.toString('ascii',0,4),'glTF');
    const header=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    const primitive=header.meshes[0].primitives[0], bounds=header.accessors[primitive.attributes.POSITION];
    assert.ok(primitive.attributes.TEXCOORD_0!==undefined && header.images[0].bufferView!==undefined,id);
    assert.ok(Math.abs(bounds.min[1])<.001,id+' floor');
    spec.size_m.forEach((value,i)=>assert.ok(Math.abs(bounds.max[i]-bounds.min[i]-value)<.001,id+' scale'));
    const triangles=header.accessors[primitive.indices].count/3;
    assert.ok(triangles>1000 && triangles<=spec.faces,id+' mesh budget');
  }
});
