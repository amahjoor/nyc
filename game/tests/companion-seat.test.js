import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {populateShop} from '../dist/shop-life.js';
import {visitTogether,meetingSeats,leaveMeetingSeat} from '../dist/companion-seat.js';
import {roomPoint,roomLocal,roomOccupants} from '../dist/room.js';
import {peopleInRoom} from '../dist/room-walk.js';

function fixture(kind,index){
  const x=17*index,z=41*index;
  const plan=planRoom({x,z,tx:1,tz:0,nx:0,nz:-1,width:6+index%9,depth:9,
    place:{kind,name:kind+' Shop',id:'shop'+index,x,z,area:1300}});
  const player={x:x-.52,z:z+.82,y:1.3,mode:'walk'};
  const view={player,plan,floor:1.3,actors:[],occupied:new Set()};
  populateShop(view);
  const guest={plan:{kind:'coffee'},look:{pace:1.28,height:1.73}};
  return {view,guest,player,plan,tick:(seat=null)=>visitTogether(view,guest,player,seat,1/30)};
}

test('the companion walks into a reachable chair and keeps the other chair for the player',()=>{
  let sat=0;
  for(const kind of ['coffee','bakery','american','bar'])for(const index of [0,3,8,16,39,61,78,87]){
    const {view,guest,player,plan,tick}=fixture(kind,index);
    const occupied=new Set(view.occupied);
    if(!meetingSeats(view).length)continue;
    tick();
    const left=view.companionPlace;
    assert.ok(guest.backToSeat);
    assert.ok(left && !view.occupied.has(left));
    assert.ok(!occupied.has(guest.spot) && guest.spot!==left);
    assert.ok(peopleInRoom(view,player).includes(guest));
    assert.ok(roomOccupants(view).includes(guest));
    for(let k=0;k<450 && guest.backToSeat;k++){
      const {x,z}=guest;
      tick();
      assert.ok(Math.hypot(x-guest.x,z-guest.z)<.23,'no teleport into the seat');
    }
    assert.ok(guest.sitting && !guest.backToSeat,kind+index);
    const at=roomLocal(plan,guest.x,guest.z);
    assert.ok(Math.hypot(at.a-guest.spot.a,at.b-guest.spot.b)<.04);
    tick();
    assert.equal(guest.carry,'drink-cappuccino');
    assert.ok(guest.tableGlass && guest.diningTable);
    leaveMeetingSeat(guest);
    assert.deepEqual(view.occupied,occupied);
    assert.ok(!view.companionPlace && !view.companion && !guest.sitting && !guest.carry);
    sat++;
  }
  assert.ok(sat>=24);
});

test('a player seated first gets a companion at the same table',()=>{
  const {view,guest,player,plan,tick}=fixture('coffee',7);
  const pair=meetingSeats(view)[0];
  [player.x,player.z]=roomPoint(plan,pair.player.a,pair.player.b);
  for(let i=0;i<450;i++)tick(player);
  assert.equal(view.companionPlace,pair.player);
  assert.equal(guest.diningTable,pair.table);
  assert.equal(guest.sitting,true);
});

test('a full room means no seat claim or overlapping chair, and cancellation during entry releases the reservation',()=>{
  const {view,guest,tick}=fixture('coffee',7);
  const occupied=new Set(view.occupied);
  tick();leaveMeetingSeat(guest);assert.deepEqual(view.occupied,occupied);
  for(const seat of view.plan.seats)view.occupied.add(seat);
  for(let i=0;i<275;i++)tick();
  assert.ok(!guest.sitting && !guest.spot && !view.companionPlace);
  assert.ok(Math.abs(roomLocal(view.plan,guest.x,guest.z).a)>.5);
  leaveMeetingSeat(guest);
  assert.equal(view.occupied.size,view.plan.seats.length);
});
