import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,planUpstairs,buildRoom} from '../dist/interiors.js';
import {roomPoint,walkAisle} from '../dist/room.js';
import {crossClubStairs} from '../dist/club-plan.js';
import {populateShop,counterPath} from '../dist/shop-life.js';
import {activeDJ} from '../dist/record-player.js';

const entry=(name='Public Records',width=9,depth=12,hand=1)=>({
  x:0,z:0,nx:0,nz:1,tx:hand,tz:0,width,building:{height:12},
  place:{kind:'club',name,x:5,z:0,id:'club-x'},maxDepth:depth+1,
});
function visit(plan,floor=3){
  const view={plan,actors:[],floor,occupied:new Set()};
  populateShop(view);
  return view;
}

test('a low roof, a courtyard or a tenant behind the bar rules out extra space',()=>{
  const f=entry(),g=planRoom(f),s=g.stairs;
  assert.ok(s);
  const other={...f,place:{...f.place,id:'neighbor'},nx:0,nz:-1,x:s.mid,z:-26,width:4};
  assert.ok(!planRoom(f,()=>true,[f,other]).venue);
  assert.ok(planRoom(f,()=>true,[f,{...other,x:-8}]).venue);
  assert.ok(!planRoom(f,(x,z)=>z>-15 || x<2).venue);
  assert.ok(!planRoom({...f,building:{height:6.6}}).venue);
  assert.ok(!planRoom({...f,width:4.7}).venue);
  assert.equal(planUpstairs(planUpstairs(g)),null);
});

test('both rooms have distinct staff and working decks with the right elevation',()=>{
  const r=planRoom(entry()),t=planUpstairs(r),lobby=visit(r),upper=visit(t,lobby.floor+r.venue.rise);
  assert.equal(t.venue.level,1);
  assert.equal(r.finish.night,'listening');
  assert.equal(t.finish.dance,true);
  assert.equal(t.returns.length,0);
  assert.equal(new Set([...upper.actors,...lobby.actors].map(a=>a.shopIdentity)).size,
    upper.actors.length+lobby.actors.length);
  for(const v of [upper,lobby]){
    const group=buildRoom(v.plan);
    try{
      const deck=activeDJ(v);
      assert.ok(deck && v.clerk && counterPath(v.plan));
      assert.ok(Math.abs(deck.y-v.floor-.99)<.005);
      const geo=group.getObjectByName('Joinery, furniture and merchandise').geometry;
      assert.ok(geo.attributes.position.array.every(Number.isFinite));
      geo.computeBoundingBox();
      if(v===lobby)assert.ok(geo.boundingBox.max.y>6 && -geo.boundingBox.min.z>16);
      assert.ok(geo.index.count/3<90000);
    }finally{group.userData.dispose();}
  }
});

test('walk to the booth, upstairs and back through either winding without a height or position jump',()=>{
  for(const name of ['Public Records','Disco','Irish League','Jazz Club','Social Club','Wine Cellar'])
    for(const [width,depth] of [[6.3,6],[7,8],[7,10],[9,10],[9,12]])for(const hand of [-1,1]){
      const plan=planRoom(entry(name,width,depth,hand)),s=plan.stairs;
      const lower={plan,floor:2},upper={plan:planUpstairs(plan),floor:2+s.rise,lobby:lower};
      lower.upper=upper;
      let levelChanges=0;
      const sim={doorway:lower,room:plan,police:{roomChanged(){levelChanges++;}}};
      let height=2,at={a:0,b:.5};
      function walk(a,b){
        for(let i=0;i<250;i++){
          const da=a-at.a,db=b-at.b,dist=Math.hypot(da,db);
          if(dist<.002)return;
          const denom=Math.max(1,dist/.067);
          const move=walkAisle(sim.room,at.a,at.b,da/denom,db/denom);
          const y=crossClubStairs(sim,sim.doorway,at,move);
          assert.ok(Math.abs(y-height)<.049);
          assert.deepEqual(roomPoint(plan,move.a,move.b),roomPoint(sim.room,move.a,move.b));
          height=y;
          at=move;
        }
        assert.fail(JSON.stringify({name,width,depth,at,a,b}));
      }
      for(const direction of [1,-1]){
        const z=plan.depth-2,near=s.start-.74,far=s.turn+.65;
        const [out,back]=direction===1?[s.up,s.down]:[s.down,s.up];
        walk(0,z);walk(s.portal,z);walk(s.portal,near);
        walk(out,near);walk(out,far);walk(back,far);walk(back,near);
        walk(s.portal,near);walk(s.portal,z);walk(0,z);walk(0,.5);
        assert.equal(sim.doorway,direction===1?upper:lower);
        assert.equal(height,sim.doorway.floor);
      }
      assert.equal(levelChanges,2);
    }
});
