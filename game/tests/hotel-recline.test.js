import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {createRig,restWorld} from '../dist/body.js';
import {writeMovements} from '../dist/body-moves.js';
import {bedSeat,stepBed} from '../dist/hotel-bed.js';
import {roomLocal} from '../dist/room.js';

const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
const data=readFileSync(new URL('../dist/motion.bin',import.meta.url));
const motion=writeMovements(createMotion(meta,new Int16Array(data.buffer,data.byteOffset,data.byteLength/2)));

test('a foot or side entry across a skewed wall returns to the same spot when reversed',()=>{
  for(const side of [1,-1])for(const skew of [-.22,.139])for(const offset of [-1.1,1.1,0]){
    const room={side,skew,tx:.8,tz:.6,nx:-.6,nz:.8,floor:15,x:12,z:7,a:offset?0:-1.5*side,b:3+offset,
      bed:{a:0,b:3,w:2.11,d:1.86}};
    const seat=bedSeat(room),p={};
    assert.equal(seat.bed.foot,!offset);
    Object.assign(seat,{fromX:14,fromZ:3,fromY:room.floor,fromAngle:.43,turn:seat.heading-.43});
    function go(t){
      seat.progress=t;
      stepBed(p,seat,1/60);
      return {...p};
    }
    const path=Array.from({length:61},(_,i)=>go(i/60));
    const at=roomLocal(room,p.x,p.z);
    assert.ok(Math.abs(at.a+.042*side)<1e-6);
    assert.ok(Math.abs(Math.abs(at.b-3)-.43)<1e-6);
    assert.ok(Math.abs(Math.sin(p.angle)+room.tx*side)<1e-6);
    assert.ok(Math.abs(Math.cos(p.angle)+room.tz*side)<1e-6);
    for(let i=60;i>=0;i--)assert.deepEqual(go(i/60),path[i]);
    assert.equal(seat.weight,0);
  }
});

test('different sized guests keep their head above the linen, ankles down and one hand on their stomach',()=>{
  for(const height of [1.56,1.76,1.964])for(const swing of [-Math.PI/2,0,Math.PI/2]){
    const rig=createRig(meta,{height});
    for(const clock of [1,3]){
      const seat={seatHeight:.638,weight:1,progress:1,bed:{lean:1,swing,clock}};
      const fit=fitPose(motion,rig,motion.sample('seatChair',0),undefined,seat);
      const world=restWorld(rig.bones.map((b,j)=>({...b,q:fit.q[j],t:j===motion.pelvis?fit.pelvis:b.t})));
      const [head,arm,hand,finger,ankle,other]=['Head','lowerarm_l','hand_l','middle_03_l','foot_l','foot_r'].map(name=>world[rig.index.get(name)].p);
      assert.ok(head[1]>.84 && head[1]<.94 && head[2]<-.51 && head[2]>-.73);
      assert.ok(arm[1]>.71 && arm[1]<.81 && arm[0]>hand[0]);
      assert.ok(hand[1]>.88 && hand[1]<.99 && hand[2]<-.09);
      assert.ok(finger[0]<0 && Math.abs(finger[1]-hand[1])<.049);
      for(const a of [ankle,other])assert.ok(a[1]>.674 && a[1]<.726 && a[2]>.62);
    }
  }
});
