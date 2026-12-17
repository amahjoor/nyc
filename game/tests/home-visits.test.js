import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHousing} from '../dist/property-market.js';
import {homePlan} from '../dist/home-plans.js';
import {stagedPieces,starterPieces} from '../dist/home-decor.js';
import {visitTogether,leaveMeetingSeat} from '../dist/companion-seat.js';
import {roomPoint,roomLocal,roomOccupants} from '../dist/room.js';
import {availableHomes,restoreHomeVisit} from '../dist/home-visits.js';
import {invitationKind} from '../dist/social-outings.js';

const housing=createHousing(JSON.parse(readFileSync(new URL('../dist/residential-lots.json',import.meta.url))));

test('visits use the homes the player has keys for, with the current unit first',()=>{
  const [near,far]=[housing.homes[0],housing.homes.at(-1)];
  const keys={homes:new Map([[far.id,{}],['stale',{}],[near.id,{}]])};
  const list=availableHomes(housing,keys,near);
  assert.equal(list.length,2);
  assert.equal(list[0].id,'home-'+near.id+'-0');
  assert.equal(availableHomes(housing,keys,near,{home:far})[0].id,list[1].id);
  assert.equal(invitationKind('Want to come over?'),'home');
  assert.equal(invitationKind('I decided to come over.'),null);
  const raw={place:list[1],admitted:true,wait:-3};
  assert.equal(restoreHomeVisit(raw).admitted,undefined);
  assert.equal(restoreHomeVisit(raw).wait,0);
  for(const invalid of [{id:'garage-22'},{id:'home-unit-1'},{z:null},{kind:'bar'}])
    assert.equal(restoreHomeVisit({...raw,place:{...raw.place,...invalid}}),null);
});

test('guests enter from the hall and settle in a living area with starter, full and empty homes',()=>{
  let seated=0,standing=0;
  for(const i of [0,4,28,73,158,631])for(const furnish of [stagedPieces,starterPieces,()=>[]]){
    const home=housing.homes[i];
    const plan=Object.assign(homePlan(home,0,furnish(homePlan(home))),{
      x:10,z:20,nx:0,nz:-1,tx:1,tz:0,place:{kind:'residence',id:'home-'+home.id+'-0'}});
    const [x,z]=roomPoint(plan,-.18,1.4);
    const player={mode:'walk',x,z,y:2.3};
    const view={plan,floor:2.3,occupied:new Set()},guest={plan:{kind:'home'},look:{pace:1.28,height:1.73}};
    const tick=()=>visitTogether(view,guest,player,null,1/30);
    tick();
    assert.ok(roomLocal(plan,guest.x,guest.z).b>plan.depth-.9);
    assert.equal(roomOccupants(view)[0],guest);
    for(let t=0;t<960 && (guest.backToSeat || guest.toSide);t++)tick();
    const pos=roomLocal(plan,guest.x,guest.z);
    assert.ok(!guest.backToSeat && !guest.toSide && pos.b<plan.entry.b,home.name);
    if(guest.sitting){
      seated++;
      assert.ok(view.occupied.has(guest.spot));
      assert.notEqual(guest.spot,view.companionPlace);
    }else standing++;
    leaveMeetingSeat(guest);
    assert.equal(view.occupied.size,0);
    assert.equal(roomOccupants(view).length,0);
  }
  assert.ok(seated && standing);
});
