import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,planUpstairs,buildRoom} from '../dist/interiors.js';
import {pathsFromDoor} from '../dist/room-walk.js';
import {AISLE_RADIUS,walkAisle} from '../dist/room.js';
import {crossClubStairs} from '../dist/club-plan.js';
import {populateShop,counterPath} from '../dist/shop-life.js';

const clubs=['Planet Fitness','Life Time Fitness','Equinox','UFC GYM','Strength Lab','SUI YOGA','Club Pilates','SoulCycle','Gym'];
const gym=(name,width,maxDepth=24,tx=1)=>({
  x:0,z:0,nx:0,nz:1,tx,tz:0,width,maxDepth,building:{height:10},place:{id:'gym-4',name,kind:'gym',x:0,z:0}
});

test('stairs, machines and athletes fit inside the surveyed lease',()=>{
  for(const name of clubs)for(const w of [4,4.83,5.2,6.45,7,9])for(const d of [4,6,9,12,14,15,16,20,24]){
    const front=gym(name,w,d),low=planRoom(front),high=planUpstairs(low),label=[name,w,d].join(' ');
    assert.equal(Boolean(high),d>=16 && w>=5.2,label);
    assert.ok(low.register && low.staff.length && counterPath(low),label);
    if(high){
      assert.equal(high.register,null);
      assert.equal(high.staff.length,0);
      assert.notEqual(high.finish.fitness.zone,low.finish.fitness.zone);
      assert.ok(high.depth===low.depth && high.stairs.end<d-.4);
    }
    for(const r of [low,high].filter(Boolean)){
      const fixtures=r.things.filter(t=>t.solid || t.shape==='exerciseMat');
      for(const [i,t] of fixtures.entries()){
        assert.ok(Math.abs(t.a)-t.w/2>=AISLE_RADIUS,label+' aisle '+t.shape);
        for(let j=0;j<i;j++){
          const u=fixtures[j];
          assert.ok(Math.abs(t.a-u.a)>=(t.w+u.w)/2-.001 || Math.abs(t.b-u.b)>=(t.d+u.d)/2-.001,
            label+' '+u.shape+' overlaps '+t.shape);
        }
      }
      if(d===24){
        const nodes=pathsFromDoor(r,.25,AISLE_RADIUS);
        for(const t of fixtures.filter(t=>t.shape)){
          assert.ok(nodes.some(p=>Math.hypot(Math.max(0,Math.abs(t.a-p.a)-t.w/2),
            Math.max(0,Math.abs(t.b-p.b)-t.d/2))<.83),label+' unreachable '+t.shape);
        }
      }
    }
  }
  const site=gym('Life Time Fitness',9);
  assert.ok(!planRoom({...site,building:{height:6.6}}).stairs);
  assert.ok(!planRoom({...site,skew:-.19}).stairs);
});

test('upper training rooms are reached by both stair windings and lead out again',()=>{
  for(const tx of [-1,1])for(const name of clubs)for(const width of [5.2,9]){
    const plan=planRoom(gym(name,width,width<6?16:24,tx)),s=plan.stairs;
    const lower={plan,floor:3},upper={plan:planUpstairs(plan),floor:3+s.rise,lobby:lower};
    lower.upper=upper;
    const sim={doorway:lower,room:plan,police:{roomChanged(){}}};
    let height=3,at={a:0,b:.5};
    function walk(a,b){
      for(let i=0;i<450;i++){
        const da=a-at.a,db=b-at.b,dist=Math.hypot(da,db);
        if(dist<.002)return;
        const denom=Math.max(1,dist/.06);
        const next=walkAisle(sim.room,at.a,at.b,da/denom,db/denom);
        const y=crossClubStairs(sim,sim.doorway,at,next);
        assert.ok(Math.abs(y-height)<.049);
        height=y;
        at=next;
      }
      assert.fail(JSON.stringify({name,width,at,a,b}));
    }
    for(const dir of [1,-1]){
      const z=plan.depth-1.1,near=s.start-.74,far=s.turn+.65;
      const [out,back]=dir===1?[s.up,s.down]:[s.down,s.up];
      walk(0,z);walk(s.portal,z);walk(s.portal,near);
      walk(out,near);walk(out,far);walk(back,far);walk(back,near);
      walk(s.portal,near);walk(s.portal,z);walk(0,z);walk(0,.5);
      assert.equal(sim.doorway,dir===1?upper:lower);
      assert.equal(height,sim.doorway.floor);
    }
  }
});

test('the large clubs include a staffed lobby and draw the complete stairwell',()=>{
  for(const name of clubs){
    const lower=planRoom(gym(name,9));
    for(const plan of [lower,planUpstairs(lower)]){
      const view={plan,floor:3,actors:[],occupied:new Set()};
      populateShop(view);
      assert.equal(!!view.clerk,plan===lower);
      const built=buildRoom(plan);
      try{
        const geo=built.getObjectByName('Joinery, furniture and merchandise').geometry;
        assert.ok(geo.attributes.position.array.every(Number.isFinite));
        geo.computeBoundingBox();
        if(plan===lower)assert.ok(geo.boundingBox.max.y>6 && -geo.boundingBox.min.z>21);
        assert.ok(geo.index.count/3<90000);
      }finally{built.userData.dispose();}
    }
  }
});

test('a gym has at most one reflecting wall and keeps its corner glass clear',()=>{
  for(const name of ['Strength Lab','Equinox','Club Pilates','UFC GYM','SoulCycle']){
    const front=gym(name,9,20);
    front.returns=[{side:-1,length:4.5},{side:1,length:4.1}];
    const room=planRoom(front),built=buildRoom(room);
    try{
      const glass=built.getObjectsByProperty('name','Training mirrors');
      assert.equal(glass.length,name==='UFC GYM'?0:1);
      for(const pane of glass){
        const points=pane.geometry.attributes.position;
        for(let j=0;j<points.count;j++){
          assert.ok(-points.getZ(j)>=(points.getX(j)<0 ? 4.5 : 4.1));
          assert.ok(-points.getZ(j)<room.depth);
        }
      }
    }finally{built.userData.dispose();}
  }
});
