import test from 'node:test';
import assert from 'node:assert/strict';
import {planDecks,deckSpaces,garageSurface,rampProfile} from '../dist/garage-decks.js';

const hall=(width,depth,extra={})=>({lo:-width/2,hi:width/2,width,depth,lane:0,id:'A',x:0,z:0,
  tx:1,tz:0,nx:0,nz:-1,building:{height:26},street:1.5,floor:1.58,ceiling:3.6,ramp:5.5,
  joint:0,seed:12,...extra});

test('shared-use towers stay on one floor and a capacity figure never implies extra storeys',()=>{
  for(const record of [undefined,{cars:2000},{floors:0,cars:860},{floors:1,cars:91}]){
    const f=hall(32,42);
    planDecks(f,record);
    assert.equal(f.levels,1);
    assert.ok(!f.lift && !f.incline);
  }
});
test('ramp grade blends into both landings and the wheel plane uses the same gradient',()=>{
  const f=hall(37,40,{lane:-15});
  planDecks(f,{floors:9});
  assert.equal(f.levels,8);
  const q=f.incline;
  assert.ok(q && !f.lift);
  assert.deepEqual(rampProfile(q,q.start),{fraction:0,slope:0});
  assert.deepEqual(rampProfile(q,q.end),{fraction:1,slope:0});
  for(let b=q.start;b<=q.end;b+=.05){
    const {fraction,slope}=rampProfile(q,b);
    const y=f.floor+f.rise*(fraction+3);
    const s=garageSurface(f,f.lane,b,y-.27,f.floor);
    assert.ok(Math.abs(s.elevation-y)<1e-7);
    assert.ok(slope*f.rise<=.202001);
    assert.ok(Math.abs(s.normal.z/s.normal.y+f.rise*slope)<1e-7);
  }
});
test('bays leave the elevator, turning strip and ramp clear across narrow and wide parcels',()=>{
  for(const w of [6.91,14,18,20,32,48,54])for(const d of [10.5,16,26,41,56]){
    for(const lane of [0,Math.max(0,w/2-3)]){
      const f=hall(w,d,{lane});
      planDecks(f,{floors:4});
      const q=f.incline||f.lift,spaces=deckSpaces(f),labels=new Set();
      for(const s of spaces){
        assert.ok(s.a-s.along/2>=f.lo && s.a+s.along/2<=f.hi && s.b+s.deep/2<=f.depth);
        assert.ok(!labels.has(s.label));labels.add(s.label);
        assert.ok(s.a+s.along/2<=q.l || s.a-s.along/2>=q.r || s.b+s.deep/2<=q.start);
        assert.equal(s.y,f.floor+s.level*f.rise);
      }
    }
  }
});
