import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {counterPath,populateShop} from '../dist/shop-life.js';
import {shopAisle} from '../dist/room-walk.js';
import {blocksShopEntry} from '../dist/room.js';
import {menuFor} from '../dist/menu.js';
import {displayInReach} from '../dist/shop-preview.js';
import {frontTable} from '../dist/bookseller.js';
import {coverInk} from '../dist/book-model.js';

const shops=['Three Lives','Strand','Mysterious Bookshop','Books Are Magic','Dashwood','Housing Works'];
function plan(name,width=7,deep=12,skew=0,side=1){
  const place={kind:'books',group:'shop',name,x:0,z:0,id:name};
  return planRoom({x:0,z:0,tx:side,tz:0,nx:0,nz:1,skew,width,returns:[{side:1,length:3.1}],place},(_,z)=>z>=-deep);
}

test('all six booksellers keep their featured editions, till and access in shallow and corner stores',()=>{
  for(const name of shops)for(const [width,depth] of [[4,4.08],[4.25,4.4],[4.3,5.6],[5.42,5.68],[6,12],[7,12],[9,12],[9,4.53],[4.55,8]]){
    for(const skew of [0,.227,-.311])for(const side of [-1,1]){
      const r=plan(name,width,depth,skew,side);
      const id=[name,width,r.depth,skew,side].join(' ');
      assert.ok(counterPath(r),id+' customer');
      assert.ok(shopAisle({plan:r}).route(r.staff[0],{a:0,b:.77}),id+' clerk');
      assert.ok(r.register && !r.register.podium && r.things.some(t=>t.counter==='books'),id+' checkout');
      assert.ok(r.shopScenes.some(s=>s.id==='book-display'),id+' collector display');
      assert.deepEqual(r.things.find(t=>t.selection)?.selection,frontTable(r.place),id);
      const solids=r.things.filter(t=>t.solid);
      for(const [i,t] of solids.entries()){
        assert.ok(!blocksShopEntry(r,t));
        for(const p of r.staff)assert.ok(Math.abs(t.a-p.a)>=t.w/2+.28 || Math.abs(t.b-p.b)>=t.d/2+.28,id+' clerk clearance');
        for(const q of solids.slice(0,i))assert.ok(Math.abs(t.a-q.a)>=(t.w+q.w)/2-.001 || Math.abs(t.b-q.b)>=(t.d+q.d)/2-.001,id+' '+t.shape+' '+q.shape);
      }
    }
  }
});

test('illustrated jacket fronts are upright in both room orientations and share one draw',()=>{
  const seen=new Set();
  for(const name of shops)for(const [width,depth,side] of [[7,12,1],[7,12,-1],[4,4.08,1]]){
    const room=plan(name,width,depth,0,side),g=buildRoom(room);
    try{
      const {geometry}=g.getObjectByName('Joinery, furniture and merchandise');
      const {position,uv}=geometry.attributes;
      assert.ok(geometry.index.count/3<49000);
      assert.ok(position.array.every(Number.isFinite) && uv.array.every(Number.isFinite));
      geometry.computeBoundingBox();
      const {max,min}=geometry.boundingBox;
      assert.ok(min.y>=-.01 && max.y<3.2 && max.x<=room.width/2+.02 && min.x>=-room.width/2-.02);
      assert.ok(min.z>=-room.depth-.02 && max.z<=.02);
      for(const id of frontTable(room.place)){
        const [x,y,z,w]=coverInk(id);
        let found=false;
        for(let i=0;i+3<uv.count;i++){
          if(uv.getX(i)!==x||uv.getY(i)!==y||uv.getX(i+2)!==z||uv.getY(i+2)!==w)continue;
          if(position.getY(i+2)-position.getY(i)<.141)continue;
          if(width===7 && !(position.getX(i+1)>position.getX(i) && position.getZ(i)>-3.4))continue;
          found=true;break;
        }
        assert.ok(found,name+' #'+id+' facing the customer');
      }
      if(width===7)seen.add(room.finish.bookshop);
    }finally{g.userData.dispose();}
  }
  assert.equal(seen.size,6);
});

test('readers turn pages at real desks while a chair remains available to the player',()=>{
  for(const name of shops){
    const room=plan(name);
    if(name==='Strand')continue;
    const view={plan:room,floor:6.11,actors:[],occupied:new Set()};
    populateShop(view);
    const readers=view.actors.filter(a=>a.reading);
    assert.ok(readers.length>0 && view.occupied.size<room.seats.length);
    for(const actor of readers){
      assert.ok(actor.sitting && view.occupied.has(actor.spot));
      const desk=actor.spot.reading;
      assert.ok(room.things.includes(desk));
      assert.ok(Math.abs(actor.reading.y-view.floor-desk.h-.005)<.0001);
    }
  }
});

test('each featured jacket can be selected from its own position in either handed shop',()=>{
  const fixtures=new Set();
  for(const side of [-1,1])for(const skew of [0,.3,-.22])for(const [width,depth] of [[4,4.08],[4.25,12],[7,12]]){
    const r=plan('Three Lives',width,depth,skew,side);
    const menu=menuFor(r.place,r);
    for(const t of r.things.filter(t=>t.selection)){
      const table=t.shape==='bookTable',[da,db]=t.face,w=da?t.d:t.w,d=da?t.w:t.d;
      fixtures.add(table?(da?'cart':'table'):'bay');
      for(const [i,id] of t.selection.entries()){
        const gap=(w-(table?.117:.108))/4;
        const u=-side*(i-1.5)*gap;
        const v=table?Math.min(d*.411,.348):Math.min(d,.362)-d*.5-.067;
        const a=t.a+db*u+da*v,b=t.b-da*u+db*v;
        const dx=side*(da+skew*db),dz=-db;
        const p={x:side*(a+b*skew)+dx*.61,z:-b+dz*.61};
        const chosen=displayInReach(r,p,Math.atan2(-dx,-dz));
        assert.equal(chosen?.sku,'folio-'+id,[side,width,skew,t.shape,i]);
        assert.ok(menu.some(row=>row.sku===chosen.sku));
      }
    }
  }
  assert.deepEqual([...fixtures].sort(),['bay','cart','table']);
});
