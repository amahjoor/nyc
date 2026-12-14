import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {shopAisle,pathsFromDoor} from '../dist/room-walk.js';
import {blocksShopEntry} from '../dist/room.js';
import {counterPath,populateShop} from '../dist/shop-life.js';
import {displayStrips} from '../dist/shop-daylight.js';
import {wallPhotos} from '../dist/shop-prints.js';

const hotels={'Hotel Edison':'deco','SoHo Grand Hotel':'mercantile','Wythe Hotel':'warehouse','Moxy':'gallery'};
function lobby(name,x,width=9,depth=13){
  const tx=x%2?-1:1;
  return planRoom({place:{kind:'hotel',x,z:5,name},x,z:0,nx:0,nz:1,tx,tz:0,width,skew:tx*.224,
    returns:[{side:tx,length:2.89}]},(_,z)=>z>=-depth);
}

test('the desk, employee, seats and lift remain accessible on narrow, deep and skewed hotel lots',()=>{
  const layouts=new Set();
  for(const [name,design] of Object.entries(hotels)){
    for(let i=0;i<45;i++){
      const width=[4,4.12,5.1,6,7.25,8.2,9][i%7],depth=4+(i*3.65)%9.5;
      const r=lobby(name,i,width,depth);
      const label=name+' '+width+' x '+r.depth+' #'+i;
      assert.equal(r.finish.hotel,design);
      assert.ok(r.seats.length&&counterPath(r),label);
      assert.ok(r.shopScenes.some(x=>x.id==='reception-desk'),label);
      assert.equal(r.staff.length,1);
      const aisle=shopAisle({plan:r});
      assert.ok(aisle.route(r.staff[0],{a:0,b:.54}),label);
      const solids=r.things.filter(t=>t.solid);
      assert.equal(solids.filter(s=>s.counter==='checkIn').length,1,label);
      for(const [j,t] of solids.entries()){
        assert.ok(!blocksShopEntry(r,t),label);
        for(const other of solids.slice(j+1)){
          assert.ok(Math.abs(t.a-other.a)>=(t.w+other.w)/2||Math.abs(t.b-other.b)>=(t.d+other.d)/2,
            label+' '+t.shape+' intersects '+other.shape);
        }
      }
      const {prints,sheet}=wallPhotos(r);
      assert.equal(sheet,21);
      for(const p of prints){
        const glass=r.returns.find(e=>e.side===p.side)?.length||0;
        assert.ok(p.b-p.h/2>glass&&p.b+p.h/2<r.depth,label);
      }
      const path=pathsFromDoor(r,.16,.36);
      for(const lift of r.finish.lifts)assert.ok(path.some(p=>Math.hypot(p.a-lift.a,p.b-r.depth+.61)<.245),label);
      layouts.add(lobby(name,i).things.map(t=>[t.shape,t.a,t.b].join('/')).join(' '));
    }
  }
  assert.ok(layouts.size>=10);
});

test('a tapered vestibule keeps its check-in desk when there is no space for a lounge',()=>{
  const plan=planRoom({place:{kind:'hotel',x:2,z:1,name:'Bowery'},width:4,x:10,z:30,
    nx:0,nz:1,tx:1,tz:0,maxDepth:4,skew:.33});
  assert.ok(plan.things.some(t=>t.counter==='checkIn'));
  assert.equal(displayStrips(plan).length,4);
  const paths=pathsFromDoor(plan,.125,.4);
  for(const lift of plan.finish.lifts)
    assert.ok(paths.some(p=>Math.hypot(p.a-lift.a,p.b-plan.depth+.61)<.16));
});

test('the hotel light sources follow the actual sconces, desk and reading table',()=>{
  for(const name of Object.keys(hotels))for(let i=0;i<8;i++){
    const room=lobby(name,i);
    const lamps=displayStrips(room);
    assert.equal(lamps.length,4);
    for(const {side,b} of room.finish.lamps){
      const row=lamps[side>0?1:0];
      assert.equal(Math.sign(row.x),side);
      const nearest=row.y+row.w*Math.round((b-row.y)/row.w);
      assert.ok(Math.abs(nearest-b)<.001);
    }
    const desk=room.things.find(t=>t.counter==='checkIn');
    const kit=room.shopScenes.find(e=>e.id==='reception-desk');
    const lamp=lamps[2],table=room.things.find(t=>t.shape==='lobbyLibrary');
    assert.ok((kit.a-desk.a)*(lamp.x-desk.a)<0);
    assert.ok(Math.abs(lamp.x-desk.a)<desk.w/2&&lamp.z>desk.h);
    assert.ok(Math.abs(lamps[3].x-table.a)<table.w/2);
    assert.ok(Math.abs(lamps[3].y-table.b)<table.d/2);
  }
});

test('rooms batch the upholstery, shades, luggage and greenery with no geometry outside the footprint',()=>{
  for(const name of Object.keys(hotels))for(const [x,w,d] of [[1,4,4],[4,6.07,7],[7,9,13],[8,9,13]]){
    const room=lobby(name,x,w,d),view={plan:room,floor:0,actors:[],occupied:new Set()};
    populateShop(view);
    if(w===9){
      assert.ok(view.actors.some(a=>a.reading));
      assert.equal(room.things.filter(t=>t.shape==='floralTable').length,1);
    }
    const built=buildRoom(room);
    const {geometry:g}=built.getObjectByName('Joinery, furniture and merchandise');
    assert.ok(g.index.count/3<38500,name+' '+g.index.count/3);
    assert.ok(g.attributes.uv.array.every(Number.isFinite));
    assert.ok(g.attributes.uv.array.some(v=>v>0&&v<1));
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const b=-pos.getZ(i),a=(pos.getX(i)-x)*room.tx-room.skew*b,y=pos.getY(i);
      if(!(Math.abs(a)<=w/2+.001&&b>=-.001&&b<=room.depth+.001&&y>=-.001&&y<=3.1))
        assert.fail(name+' '+w+' m at '+[a,b,y]);
    }
    built.userData.dispose();
  }
});
