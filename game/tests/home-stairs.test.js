import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHousing} from '../dist/property-market.js';
import {homePlan} from '../dist/home-plans.js';
import {homeFlight,stairCrossing,stairOffset} from '../dist/home-stairs.js';
import {stairDetail} from '../dist/home-detail.js';
import {walkAisle} from '../dist/room.js';

const data=JSON.parse(readFileSync(new URL('../dist/residential-lots.json',import.meta.url)));
const houses=createHousing(data).homes.filter(h=>h.stories>1);
const clamp=n=>Math.max(-.12,Math.min(.12,n));

test('every multi-story house has a walkable route to every floor and back without jumping or snapping',()=>{
  assert.ok(houses.length>200);
  for(const home of houses){
    const plans=Array.from({length:home.stories},(_,i)=>homePlan(home,i));
    let level=0,at=plans[0].entry,y=0;
    function go(a,b){
      for(let i=0;i<120;i++){
        if(Math.hypot(a-at.a,b-at.b)<.00001)return;
        const r=plans[level],s=r.stairs;
        const moved=walkAisle(r,at.a,at.b,clamp(a-at.a),clamp(b-at.b));
        level+=stairCrossing(s,at,moved);
        const next=level*home.rise+stairOffset(plans[level].stairs,moved.a,moved.b);
        assert.ok(Math.abs(next-y)<.09,home.name+' step at '+moved.b);
        y=next;at=moved;
      }
      assert.fail(home.name+' could not reach '+[a,b]+' from '+[at.a,at.b]);
    }
    for(const dir of [1,-1])for(let i=1;i<plans.length;i++){
      const r=plans[level],s=r.stairs,into=level+dir;
      const out=dir===1?s.up:s.down,back=dir===1?s.down:s.up;
      go(r.entry.a,r.depth-.72);go(s.portal,r.depth-.72);
      go(s.portal,s.start-.7);go(out,s.start-.7);
      go(out,s.turn+.7);go(back,s.turn+.7);
      assert.equal(level,into);
      go(back,s.start-.7);go(s.portal,s.start-.7);
      const dest=plans[into];
      go(s.portal,dest.depth-.72);go(dest.entry.a,dest.depth-.72);go(dest.entry.a,dest.entry.b);
      assert.ok(Math.abs(y-level*home.rise)<1e-8);
    }
    assert.equal(level,0);
  }
});

test('the folded run has a fixed divider, foot contacts match the stair model and the final floor is closed',()=>{
  for(const home of houses){
    const first=homePlan(home),last=homePlan(home,home.stories-1);
    for(const r of [first,last]){
      const s=r.stairs,dir=s.low?1:-1,x=s.low?s.up:s.down,blocked=s.low?s.down:s.up;
      const hit=walkAisle(r,blocked,s.start-.62,0,.95);
      assert.ok(hit.b<s.start);
      const mid=walkAisle(r,x,s.start+.49,blocked-x,0);
      assert.ok(Math.sign(mid.a-s.mid)===Math.sign(x-s.mid));
      for(let i=0;i<s.count;i++){
        const b=s.start+(i+.5)*s.run/s.count;
        const flight=homeFlight({stairs:s,nx:0,nz:1,a:x,b});
        assert.equal(flight.index,i);
        assert.ok(Math.abs(flight.offset)<1e-8);
        assert.ok(Math.abs((i+.5)*flight.rise-stairOffset(s,x,b))<1e-8);
        assert.equal(Math.sign(flight.rise),dir);
      }
    }
  }
});

test('the stair meshes span rise and landing length, including both mirror directions',()=>{
  for(const parity of [0,1]){
    const home=houses.find(h=>h.stories>=3 && h.variant%2===parity);
    for(let i=0;i<home.stories;i++){
      const r=homePlan(home,i),geometry=stairDetail(r);
      geometry.computeBoundingBox();
      const {min,max}=geometry.boundingBox;
      assert.ok(min.x>=-r.width/2-.01 && max.x<=r.width/2+.01);
      assert.ok(min.z>=r.depth && max.z>=r.stairs.end);
      assert.ok(max.y>=r.ceiling && min.y>=-.23);
      assert.ok(geometry.index.count/3<18000);
      geometry.dispose();
    }
  }
});
