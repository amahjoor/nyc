import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {fingerPose} from '../dist/hand-poses.js';
import {createRig} from '../dist/body.js';
import {writeMovements} from '../dist/body-moves.js';
import {limbFit} from '../dist/limb-fit.js';
import {fitManicure,studioBeat} from '../dist/manicure-motion.js';
import {sheetSeats} from '../dist/seating.js';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {counterPath,populateShop} from '../dist/shop-life.js';
import {blocksShopEntry} from '../dist/room.js';

test('compact and full studios have a working checkout, paired seats, a free chair and batched fixtures',()=>{
  const finishes=new Set();
  for(const width of [4,5.1,7])for(const depth of [4,7,13])for(let x=0;x<15;x++){
    const room=planRoom({x,z:0,nx:0,nz:1,tx:x%2?1:-1,tz:0,width,skew:x%2?.29:-.31,
      place:{name:'Studio',x,z:0,kind:'nails'}},(_,z)=>z>=-depth);
    assert.ok(room.register && counterPath(room));
    assert.ok(!room.things.some(t=>t.solid && blocksShopEntry(room,t)));
    const desks=room.things.filter(t=>t.shape==='maniTable');
    assert.ok(desks.length);
    for(const desk of desks){
      const pair=room.seats.filter(s=>s.station===desk);
      assert.deepEqual(pair.map(s=>s.fixture.manicure),['artist','guest']);
    }
    const view={plan:room,floor:4.31,actors:[],occupied:new Set()};
    populateShop(view);
    assert.ok(view.occupied.size<room.seats.length);
    const working=view.actors.filter(a=>a.manicure);
    assert.ok(working.length>=2 && working.length<=4);
    for(const person of working){
      const other=working.find(a=>a!==person && a.spot.station===person.spot.station);
      assert.deepEqual({...person.manicure,artist:!person.manicure.artist},other.manicure);
      assert.ok(person.sitting && person.manicure.y===view.floor+person.spot.station.h);
    }
    if(depth===13&&width===7&&!finishes.has(room.finish.studio)){
      const group=buildRoom(room);
      const {geometry}=group.getObjectByName('Joinery, furniture and merchandise');
      assert.ok(geometry.attributes.position.array.every(Number.isFinite));
      assert.ok(geometry.index.count/3<76000);
      group.userData.dispose();
      finishes.add(room.finish.studio);
    }
  }
  assert.equal(finishes.size,5);
});

test('the brush follows the client through eight nails, even with different limb lengths',()=>{
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const bytes=readFileSync(new URL('../dist/motion.bin',import.meta.url));
  const motion=writeMovements(createMotion(meta,new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)));
  const world=new Matrix4().makeRotationY(.71).setPosition(.44,8,81);
  const point=new Vector3(0,.746,0).applyMatrix4(world);
  for(const artist of [true,false])for(const height of [1.59,1.86]){
    const rig=createRig(meta,{height});
    const saved=rig.bones.map(b=>b.q.slice());
    const rotations=fingerPose(rig,artist?'pinch':'manicure','r');
    const grip=structuredClone(rotations);
    const scratch={q:[],pelvis:[0,0,0]};
    const viewer=new Matrix4().makeRotationY(artist?0:Math.PI).setPosition(0,.457,artist?-.551:.551);
    const transform=world.clone().multiply(viewer);
    for(let j=0;j<8;j++){
      const t=(j+.105)*2.27;
      const pose=fitPose(motion,rig,motion.sample('seatChair',t),scratch,sheetSeats.seatChair);
      const brush=fitManicure(rig,pose,{...point,artist,clock:0},transform,t);
      const chain=limbFit(rig,pose),at=name=>chain.frame(rig.index.get(name)).p.applyMatrix4(viewer);
      assert.ok(Math.abs(at('ball_l').z)>.071 && Math.abs(at('ball_r').z)>.071);
      const {x,y,z}=studioBeat(t),aim=new Vector3(x,.746+y,z);
      if(artist){
        const tip=brush.point.add(new Vector3(0,-.06,0).applyQuaternion(brush.rotation));
        assert.ok(tip.distanceTo(aim.applyMatrix4(world))<.012);
      }else{
        const finger=at(['index','middle','ring','pinky'][j%4]+'_03_'+(j<4?'l':'r'));
        assert.ok(Math.abs(finger.x-aim.x)<.014 && Math.abs(finger.z-aim.z)<.035);
        assert.ok(finger.y<aim.y && finger.y>.773);
      }
    }
    assert.deepEqual(rig.bones.map(b=>b.q),saved);
    fitPose(motion,rig,motion.sample('idle',.2),scratch);
    assert.deepEqual(rotations,grip,'drawing the next actor leaves the grip intact');
  }
  for(let i=1;i<=32;i++){
    const t=i*2.27/4,a=studioBeat(t-.0001),b=studioBeat(t+.0001);
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.001);
  }
});
