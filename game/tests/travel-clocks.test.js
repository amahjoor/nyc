import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {roomPoint} from '../dist/room.js';
import {populateShop} from '../dist/shop-life.js';
import {cities,clockFaces,clockMotion} from '../dist/travel-clocks.js';
import {roomModel} from '../dist/room-model.js';

function agency(tx){
  return planRoom({x:1512,z:-623,nx:0,nz:1,tx,tz:0,skew:tx*.472,width:7,
    place:{kind:'travel',name:'Far Away',x:tx,z:0}});
}

test('the travel clocks follow jumps across midnight and both windings preserve clockwise movement',()=>{
  for(const side of [-1,1]){
    const room=agency(side);
    const model=roomModel(room,17),marks=[];
    clockFaces(model,room,marks);
    const g=model.buildGeometry(),p=g.attributes.position;
    const set=clockMotion(room,17,g,marks);
    const dials=cities(room);
    assert.equal(dials.length,3);
    assert.equal(marks.length,6);
    for(const time of [1.25,23.991,24,4.5,2,14.75,1.25]){
      set(time);
      for(const [i,mark] of marks.entries()){
        const {hand,a,b,y,start,minute}=mark;
        const [x,z]=roomPoint(room,a,b);
        const offset=[-3,-1,0][Math.floor(i/2)];
        const angle=(Math.floor(time*60)+offset*60)*Math.PI/(minute?30:360);
        // The second ring is the far end of each hand.
        let u=0,v=0;
        for(let k=4;k<8;k++){
          u+=((p.getX(start/3+k)-x)*room.tx+(p.getZ(start/3+k)-z)*room.tz)*hand;
          v+=p.getY(start/3+k)-17-y;
        }
        assert.ok(Math.cos(Math.atan2(u,v)-angle)>.99995);
      }
    }
    const version=p.version;
    set(1.251);
    assert.equal(p.version,version);
    assert.ok(p.updateRanges.length<=4);
    g.dispose();
    const group=buildRoom(room);
    assert.equal(typeof group.userData.setHours,'function');
    group.userData.dispose();
  }
});

test('the guidebook rests on the table in front of a reader and a seat stays free',()=>{
  for(const x of [-1,1]){
    const room=agency(x),table=room.things.find(t=>t.shape==='travelTable');
    const view={plan:room,floor:2,actors:[],occupied:new Set()};
    populateShop(view);
    const actor=view.actors.find(a=>a.reading);
    assert.ok(actor&&actor.sitting&&actor.spot.reading===table);
    assert.ok(room.things.some(t=>t.shape==='carryOn'));
    assert.ok(room.seats.some(seat=>!view.occupied.has(seat)));
    assert.equal(actor.reading.y,2+table.h+.005);
  }
});
