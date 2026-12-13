import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMotion,sitDown} from '../dist/body-motion.js';
import {createRig,restWorld} from '../dist/body.js';
import {writeMovements} from '../dist/body-moves.js';
import {previewSeats,seatHeight,reserveSeatEntry,stepSeating} from '../dist/seating.js';

test('a reserved booth is entered at the aisle end before sliding to the middle',()=>{
  for(const sign of [1,-1]){
    const seat={heading:0,fromAngle:1.84,turn:-1.84,x:0,z:0,y:0,fromX:sign*.78,fromZ:-1.55,fromY:0,
      alignAtSeat:true,progress:0,weight:0,seatKind:'booth',seatWidth:1.22,
      path:{length:1.55,points:[{x:sign*.78,z:0,distance:1.55}]}};
    reserveSeatEntry(seat,1.3);
    const guest={x:seat.fromX,z:seat.fromZ};
    const steps=[];
    for(let i=0;i<100;i++){
      const start=guest.x;
      stepSeating(guest,seat,seat.duration/100);
      steps.push([guest.x,guest.z,guest.angle,seat.weight]);
      if(seat.weight>0)assert.ok(Math.abs(guest.z)<1e-6 && Math.abs(guest.angle)<1e-6);
      if(seat.weight<.45)assert.ok(Math.abs(guest.x)>.636);
      assert.ok(Math.abs(start-guest.x)<.06);
    }
    assert.equal(seat.weight,1);
    assert.equal(guest.x,0);
    seat.leaving=true;
    for(let i=0;i<99;i++){
      stepSeating(guest,seat,seat.duration/100);
      const again=[guest.x,guest.z,guest.angle,seat.weight];
      assert.ok(again.every((v,j)=>Math.abs(v-steps[98-i][j])<.0001));
    }
  }
});

const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
const data=readFileSync(new URL('../dist/motion.bin',import.meta.url));
const motion=writeMovements(createMotion(meta,new Int16Array(data.buffer,data.byteOffset,data.byteLength/2)));
test('guests bend at the knees and clear the floor while moving into every seat pose',()=>{
  const work={q:[],pelvis:[0,0,0]},sample=motion.newPose(),next=motion.newPose();
  for(const height of [1.56,1.76,1.964]){
    const rig=createRig(meta,{height});
    for(const seat of Object.values(previewSeats)){
      const last=new Map();
      for(let i=0;i<=320;i++){
        const weight=i/320;
        const fit=sitDown(motion,rig,{...seat,weight},0,0,sample,next,work);
        const world=restWorld(rig.bones.map((b,j)=>({...b,q:fit.q[j],t:j===motion.pelvis?fit.pelvis:b.t})));
        for(const n of ['foot_l','foot_r','ball_l','ball_r']){
          const f=rig.index.get(n);
          const h=world[f].p[1]-(rig.bind||rig.world)[f].p[1]+seatHeight(seat)*weight;
          const before=last.get(n),point=world[f].p;
          if(before)assert.ok(Math.hypot(...point.map((v,j)=>v-before[j]))<.021);
          last.set(n,point);
          assert.ok(h>-.005,seat.seatKind+' '+n+' '+weight+' '+h);
        }
        if(weight===1)assert.ok(Math.abs(world[motion.pelvis].p[1]-.086*rig.stride)<.005);
      }
    }
  }
});
