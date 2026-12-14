import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {KIND} from '../dist/places.js';
import {counterPath} from '../dist/shop-life.js';
import {shopAisle} from '../dist/room-walk.js';
import {blocksShopEntry} from '../dist/room.js';
const names={butcher:['Florence Prime Meat Market','Ottomanelli Prime','Pinos','Dicksons Farmstand'],fishmarket:['Ocean Fish','Greenpoint Wholesale','Xin Wan Da','Carlos Fish Market']};
const plan=(kind,name,width=7,deep=12,skew=0,side=1)=>planRoom({x:0,z:0,tx:side,tz:0,nx:0,nz:1,skew,width,returns:[{side:1,length:Math.min(3.1,deep)}],place:{kind,group:KIND[kind].group,name,x:0,z:0,id:kind}},(_,z)=>z>=-deep);

test('both sides of the service counter have a route to the street even on corners',()=>{
  for(const [kind,list] of Object.entries(names))for(const name of list){
    for(const [w,d] of [[4,4.08],[4.25,4.4],[4.3,5.6],[5.05,7.6],[6,12],[7,12],[9,12],[9,4.53],[4.55,8]]){
      for(const side of [1,-1])for(const skew of [0,.227,-.311]){
        const r=plan(kind,name,w,d,skew,side);
        const id=[name,r.width,r.depth,side,skew].join(' ');
        assert.ok(counterPath(r),id+' customer');
        assert.ok(shopAisle({plan:r}).route(r.staff[0],{a:0,b:.77}),id+' staff');
        assert.ok(r.register && !r.register.podium,id+' checkout');
        const {a,b}=r.register,staff=r.staff[r.register.clerk];
        assert.ok(Math.hypot(a-staff.a,b-staff.b)<.8,id+' clerk reach');
        assert.ok(r.things.some(t=>t.counter==='market')&&r.shopScenes.some(s=>s.id==='market-scale'));
        assert.ok(r.things.some(t=>t.shape==='showcase' && t.more.items===(kind==='fishmarket'?'fish':'meat')));
        const solids=r.things.filter(t=>t.solid);
        for(const [i,t] of solids.entries()){
          assert.ok(!blocksShopEntry(r,t));
          for(const p of r.staff)assert.ok(Math.abs(t.a-p.a)>=t.w/2+.28 || Math.abs(t.b-p.b)>=t.d/2+.28,id+' clerk clearance');
          for(const q of solids.slice(0,i))assert.ok(Math.abs(t.a-q.a)>=(t.w+q.w)/2-.001 || Math.abs(t.b-q.b)>=(t.d+q.d)/2-.001,id+' '+t.shape+' '+q.shape);
        }
      }
    }
  }
});

test('eight market families build distinct displays with glass and solids batched separately',()=>{
  const signatures=new Set();
  for(const [kind,list] of Object.entries(names))for(const name of list)for(const [w,d] of [[7,12],[4,4.08]]){
    const room=plan(kind,name,w,d);
    const g=buildRoom(room);
    try{
      for(const part of ['Joinery, furniture and merchandise','Stemware']){
        const geo=g.getObjectByName(part).geometry;
        assert.ok(geo.attributes.position.array.every(Number.isFinite));
        assert.ok(geo.attributes.uv.array.every(Number.isFinite));
        geo.computeBoundingBox();
        const {max,min}=geo.boundingBox;
        assert.ok(min.y>=-.01 && max.y<3.2 && max.x<=room.width/2+.02 && min.x>=-room.width/2-.02);
        assert.ok(min.z>=-room.depth-.02 && max.z<=.02);
        assert.ok(geo.index.count>0 && geo.index.count/3<49000);
        if(w===7 && part.startsWith('Joinery'))signatures.add(geo.index.count);
      }
    }finally{g.userData.dispose();}
  }
  assert.equal(signatures.size,8);
});
