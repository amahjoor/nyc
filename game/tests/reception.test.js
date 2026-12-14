import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {counterPath,populateShop} from '../dist/shop-life.js';
import {shopAisle,pathsFromDoor} from '../dist/room-walk.js';
import {displayStrips} from '../dist/shop-daylight.js';
import {wallPhotos} from '../dist/shop-prints.js';
import {blocksShopEntry} from '../dist/room.js';

const kinds=['clinic','vet','dentist','massage','travel'];
function branch(kind,x,width=7,depth=13){
  const tx=x%2?1:-1;
  return planRoom({place:{kind,x,z:0,name:'Office'},width,x,z:0,nx:0,nz:1,tx,tz:0,
    returns:x%3?[{side:tx,length:2.96}]:[],skew:x%2?.19:-.16},(_,z)=>z>=-depth);
}

test('an address keeps its own reception, clear of the door, other furniture and corner windows',()=>{
  for(const kind of kinds){
    const layouts=new Set();
    for(let x=0;x<14;x++){
      const full=branch(kind,x);
      assert.deepEqual(full.finish,branch(kind,x).finish);
      layouts.add(JSON.stringify(full.things.filter(t=>t.solid).map(t=>[t.a,t.b])));
      for(const room of [full,branch(kind,x,4+x%5*.31,4+x%9)]){
        const solids=room.things.filter(t=>t.solid);
        const label=kind+' #'+x+' '+room.width+' × '+room.depth;
        for(const [i,a] of solids.entries()){
          assert.ok(!blocksShopEntry(room,a),label);
          for(const b of solids.slice(i+1))
            assert.ok(Math.abs(a.a-b.a)>=(a.w+b.w)/2||Math.abs(a.b-b.b)>=(a.d+b.d)/2,
              label+' '+a.shape+' overlaps '+b.shape);
        }
        assert.ok(room.seats.length&&counterPath(room),label);
        const aisle=shopAisle({plan:room});
        for(const spot of room.staff)assert.ok(aisle.route(spot,{a:0,b:.5}),label);
        const {sheet,prints}=wallPhotos(room);
        assert.equal(sheet,20);
        assert.ok(prints.length,label);
        for(const p of prints){
          const start=room.returns.find(e=>e.side===p.side)?.length||0;
          assert.ok(p.b-p.h/2>start&&p.b+p.h/2<room.depth&&p.tile>=0&&p.tile<16,label);
        }
      }
    }
    assert.ok(layouts.size>=3,kind);
  }
});

test('a populated reception batches the shelves, printed material and seats with the other joinery',()=>{
  for(const kind of kinds)for(const x of [1,2,3]){
    const room=branch(kind,x),view={plan:room,floor:0,actors:[],occupied:new Set()};
    populateShop(view);
    assert.ok(view.actors.some(a=>room.staff.includes(a.spot)));
    assert.deepEqual(room.things.find(t=>t.shape==='deskMonitor').face,[0,-1]);
    const built=buildRoom(room);
    const {geometry:g}=built.getObjectByName('Joinery, furniture and merchandise');
    assert.ok(g.index.count/3<19000,kind+' '+g.index.count/3);
    for(const arr of [g.attributes.position.array,g.attributes.uv.array])assert.ok(arr.every(Number.isFinite));
    assert.ok(g.attributes.uv.array.some(u=>u>0&&u<1));
    built.userData.dispose();
  }
});

test('a full-size partition leaves a continuous player-width path beside the equipment and back to the counter',()=>{
  for(const [kind,type] of Object.entries({clinic:'examTable',dentist:'dentalChair',vet:'vetTable',massage:'massageBed'})){
    for(let i=0;i<24;i++){
      const room=branch(kind,i,[5.8,6.2,7,9][i%4],7+i%7);
      const {area,side}=room.finish;
      assert.equal(area.type,type);
      assert.equal(room.things.filter(t=>t.shape==='privacyScreen').length,2);
      const q=room.things.find(t=>t.shape===type);
      const path=pathsFromDoor(room,.125,.4);
      const reaches=(a,b)=>path.some(p=>Math.hypot(a-p.a,b-p.b)<.201);
      const target=side*(area.width-room.width/2-.507);
      assert.ok(reaches(target,q.b),kind+' blocked at '+room.width+' × '+room.depth);
      assert.ok(reaches(room.finish.desk,room.depth-2.4),kind+' check-in blocked');
      assert.ok(reaches(room.staff[0].a,room.staff[0].b),kind+' employee trapped');
    }
    assert.equal(branch(kind,4,5.2,13).finish.area,undefined);
    assert.equal(branch(kind,3,6,6).finish.area,undefined);
  }
});

test('both the small linen rack and larger spa cabinet cast light onto their own shelves',()=>{
  for(const deep of [6,13]){
    const room=branch('massage',0,7,deep);
    const strip=displayStrips(room).filter(l=>l.w!==0);
    assert.equal(strip.length,deep===6?1:2);
    for(const l of strip){
      const prop=room.things.find(t=>t.shape===(l.w>0?'linenRack':'workCabinet'));
      assert.ok(Math.abs(l.x-prop.a)<prop.w*.5&&Math.abs(l.y-prop.b)<prop.d*.5);
    }
  }
});
