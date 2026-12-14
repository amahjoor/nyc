import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {hotelTower,hotelLevel,guestPlan,liftLanding} from '../dist/hotel-plan.js';
import {createRoomCamera} from '../dist/shop-view.js';
import {PerspectiveCamera} from '../dist/vendor/three.module.min.js';
import {pathsFromDoor} from '../dist/room-walk.js';
import {crossesFixture,roomLocal,roomPoint} from '../dist/room.js';

function lobby(x,width,maxDepth,skew,height=26.6){
  const front={place:{id:'h'+x,kind:'hotel',name:'Wythe',x,z:1,bin:3335591},x,z:3,
    nx:0,nz:1,tx:x%2?1:-1,tz:0,width,maxDepth,skew,building:{baseElevation:5.4,height}};
  return {front,plan:planRoom(front),floor:5.6};
}

test('count only full storeys, limit heights to the surveyed shell and number rooms by floor',()=>{
  const view=lobby(4,8,11,0),tower=hotelTower(view);
  assert.equal(tower.recorded,true);
  assert.equal(tower.last,8);
  assert.equal(hotelLevel(tower,1,0),null);
  assert.equal(hotelLevel(tower,1.5,0),null);
  assert.equal(guestPlan(view,9),null);
  for(const height of [4,6,6.47,6.8,9,11,13,19,24.7,26.6,32,46,68,125,170.9]){
    view.front.building.height=height;
    const model=hotelTower(view);
    const bottom=hotelLevel(model,model.first,view.plan.finish.seed);
    assert.equal(bottom.floor,model.first>1?view.floor+3.35:view.floor);
    for(let story=model.first;story<=model.last;story++){
      const r=guestPlan(view,story);
      assert.equal(Math.floor(r.number/100),story);
      assert.ok(r.floor+r.ceiling<=5.4+height-.29);
      if(story<model.last)assert.ok(guestPlan(view,story+1).floor>r.floor+r.ceiling);
    }
  }
  delete view.front.building;
  assert.equal(hotelTower(view).last,8);
  delete view.plan.place.bin;
  assert.equal(hotelTower(view).recorded,false);
});

test('a walking body can reach the hall, bed, window and basin on both sides of a corner building',()=>{
  for(let i=0;i<6;i++)for(const width of [4,4.32,5.04,5.83,7.6,9])for(const depth of [4,6,7,10]){
    const view=lobby(i,width,depth,[0,-.255,.33][i%3]);
    const r=guestPlan(view,2+i%2),{bed,bath,side}=r;
    const landing=liftLanding(view);
    assert.ok(landing.b>view.plan.depth-1.41);
    assert.ok(!view.plan.things.some(t=>t.solid&&crossesFixture(landing,landing,t,.4)));
    for(const [j,t] of r.things.entries()){
      assert.ok(Math.abs(t.a)+t.w/2<=r.width/2+.001&&t.b+t.d/2<=r.depth+.001&&t.b-t.d/2>=0,t.shape);
      assert.ok(!crossesFixture(r.entry,r.entry,t,.4),t.shape);
      for(const s of r.things.slice(j+1)){
        assert.ok(Math.abs(t.a-s.a)>=(t.w+s.w)/2-.002||Math.abs(t.b-s.b)>=(t.d+s.d)/2-.002,t.shape+' / '+s.shape);
      }
    }
    for(const edge of [-1,1])for(const b of [0,r.depth]){
      const p=roomLocal(view.plan,...roomPoint(r,edge*r.width/2,b));
      assert.ok(Math.abs(p.a)<=view.plan.width/2+.001);
    }
    const [x,z]=roomPoint(r,r.entry.a,r.entry.b),camera=new PerspectiveCamera();
    createRoomCamera()(camera,{...r,...r.entry},{x,y:r.floor,z},Math.atan2(r.nx,r.nz),1.28,0,.016);
    assert.ok(Math.hypot(camera.position.x-x,camera.position.z-z)>1.03,'clear arrival view');
    const cells=pathsFromDoor(r,.125,.4);
    const near=point=>cells.some(c=>Math.hypot(c.a-point.a,c.b-point.b)<.17);
    assert.ok(near(r.entry));
    assert.ok(near({b:bed.b,a:bed.a-side*(bed.w/2+.48)}));
    if(bath)assert.ok(near({a:side*(r.width/2-1.04),b:bath.start+.59}));
  }
});

test('a person at the lift keeps their space when someone comes back downstairs',()=>{
  const l=lobby(5,9,12,0),p=liftLanding(l);
  const [x,z]=roomPoint(l.plan,p.a,p.b);
  l.actors=[{x,z}];
  const q=liftLanding(l);
  assert.ok(Math.hypot(q.a-p.a,q.b-p.b)>.76);
});
