import test from 'node:test';
import assert from 'node:assert/strict';
import {roastShelves} from '../dist/roast-shelves.js';
import {blindDrop,roomBlockers,shadeMap,useRoomShade} from '../dist/shop-daylight.js';
import {buildRoom,planRoom} from '../dist/interiors.js';
import {wallPhotos} from '../dist/shop-prints.js';
import {blocksShopEntry} from '../dist/room.js';

test('the window shadow map preserves the space below a table and behind a chair',()=>{
  const room={width:6,depth:7,things:[
    {a:-1,b:4,w:1,d:.8,h:.74,y:0,shape:'table',solid:true},
    {a:1,b:4,w:.45,d:.41,h:.45,y:0,shape:'chair',face:[-1,0],solid:true},
    {a:0,b:2,w:.7,d:.38,h:1.3,y:0,solid:false},
  ]};
  const map=roomBlockers(room),{data,width,height,depth}=map.image;
  const at=(x,b,y)=>data[Math.floor((x+3)*width/6)+width*(Math.floor(b*height/7)+Math.floor(y*depth/2.5)*height)];
  assert.equal(data.length,width*height*depth);
  assert.ok(at(-1,4,.31)>0 && at(-.7,4,.73)>0);
  assert.equal(at(-.7,4,.31),0);
  assert.equal(at(1,4,.67),0);
  assert.ok(at(1.19,4,.67)>0);
  assert.equal(at(0,2,1.16),0);
  map.dispose();
  const first=useRoomShade(room),second=useRoomShade(room);
  const light=shadeMap(room);
  let frees=0;
  light.addEventListener('dispose',()=>frees++);
  first();
  assert.equal(shadeMap(room),light);
  assert.equal(frees,0);
  second();
  assert.equal(shadeMap(room),null);
  assert.equal(frees,1);
});

test('the diners share their seats and pass with the simulation and keep corner windows clear',()=>{
  const houses=new Set();
  for(let i=0;i<25;i++){
    const plan=()=>planRoom({x:0,z:0,tx:i%2?1:-1,tz:0,nx:0,nz:1,skew:.17,
      returns:[{side:1,length:5.4}],width:7,place:{name:'Test '+i,x:0,z:0,kind:'american'}});
    const a=plan(),b=plan();
    const photos=wallPhotos(a);
    assert.deepEqual(photos,wallPhotos(b));
    assert.equal(photos.sheet,3);
    assert.ok(photos.prints.length);
    assert.ok(photos.prints.every(p=>p.tile>=0 && p.tile<16 && (p.side<0||p.b-p.h*.75>5.4)));
    assert.ok(blindDrop(a)>.1 && blindDrop(a)<.36);
    assert.ok(a.board.b<a.things.find(t=>t.shape==='passShelf').b);
    assert.ok(a.things.every(t=>!t.solid||!blocksShopEntry(a,t)));
    assert.ok(a.seats.length>=8);
    assert.ok(a.seats.every(s=>a.things.includes(s.fixture)));
    if(houses.has(a.finish.diner))continue;
    houses.add(a.finish.diner);
    const model=buildRoom(a);
    const mesh=model.getObjectByName('Joinery, furniture and merchandise');
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(mesh.geometry.index.count/3<64000);
    const map=shadeMap(a);
    assert.ok(map.image.data.length<300000);
    model.userData.dispose();
    assert.equal(shadeMap(a),null);
  }
  assert.equal(houses.size,6);
});

test('window shadows on a coffee display stop at the edges of stock and shelves',()=>{
  const room={width:6,depth:9,finish:{cafe:'roast',seed:1},returns:[{side:-1,length:2.1}],
    things:[{a:-1.77,b:3.8,w:.64,d:6,h:1,y:0,counter:'coffee',solid:true}]};
  const map=roomBlockers(room),{data,width,height}=map.image;
  const at=(a,b,y)=>data[Math.floor((a+3)*width/6)+width*(Math.floor(b*height/9)+Math.floor(y*10)*height)];
  const [bottom,top]=roastShelves(room);
  assert.ok(at(bottom.a,bottom.b,bottom.y+.02)>0);
  for(const row of [bottom,top]){
    for(const item of row.items)assert.ok(at(item.a,item.b,row.y+row.h+item.h/2)>0,item.kind);
  }
  assert.equal(at(bottom.a,bottom.b,1.36),0);
  assert.equal(at(bottom.a,1.68,1.76),0);
  assert.equal(at(bottom.a,bottom.b+.181,1.92),0);
  assert.equal(at(bottom.a+.33,bottom.b,1.85),0);
  map.dispose();
});
