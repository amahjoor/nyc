import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHuman} from '../dist/human.js';
import {designOf} from '../dist/human-cast.js';
import {lookOf} from '../dist/human-looks.js';
import {createMotion,fitPose,sitDown} from '../dist/body-motion.js';
import {createRig,restWorld,qmul,qinv,qrot} from '../dist/body.js';
import {writeMovements} from '../dist/body-moves.js';
import {previewSeats,seatSupport,seatHeight,stepTop,stepDepth,reserveSeatEntry,stepSeating} from '../dist/seating.js';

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

test('shoe soles stay on the floor after an outfit and its wearer are scaled around a fixed bench',async()=>{
  const bin=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),
    bin('body.bin'),bin('parts.bin'),meta,async name=>bin(name+'.bin'));
  const seat={seatKind:'bench',seatHeight:.465,footHeight:.015};
  for(const [id,tall] of [[165073,1.653],[66017,1.573],[1008,1.726],[1079,1.635],[72,1.598]]){
    const design=designOf(id,human),{wear}=lookOf(design,human);
    await human.ready(wear);
    const {pieces,rig,height}=human.build({...design,wear},{detail:'near'});
    const shoe=pieces.find(p=>p.kind==='shoes'),scale=tall/height;
    const pose=fitPose(motion,rig,motion.sample('seatBench',.1),undefined,seatSupport(seat,scale));
    const world=restWorld(rig.bones.map((b,j)=>({...b,q:pose.q[j],t:j===motion.pelvis?pose.pelvis:b.t})));
    const turns=world.map((b,j)=>qmul(b.q,qinv(rig.bind[j].q)));
    // Test the bottom of each skinned shoe. An ankle at the right height
    // can still put half a trainer below the floor when a knee turns out.
    const soles=[Infinity,Infinity];
    for(let i=0;i<shoe.position.length/3;i++){
      const p=shoe.position.subarray(i*3,i*3+3);
      let y=seat.seatHeight-seat.footHeight;
      for(let k=i*4;k<i*4+4;k++){
        const weight=shoe.skinWeight[k];
        if(!weight)continue;
        const j=shoe.skinIndex[k],off=qrot(turns[j],p.map((v,a)=>v-rig.bind[j].p[a]));
        y+=weight*(world[j].p[1]+off[1])*scale;
      }
      const side=p[0]>0?1:0;
      soles[side]=Math.min(soles[side],y);
    }
    for(const h of soles)assert.ok(h>-.006 && h<.015,shoe.id+' sole at '+h);
  }
});

test('bar guests of different heights put both shoes on the rung and keep knees behind the recessed panels',()=>{
  for(const height of [1.55,1.76,1.96]){
    const rig=createRig(meta,{height});
    for(const scale of [.94,1,1.05]){
      for(const h of [.72,.756]){
        const seat=seatSupport({seatKind:'stool',seatHeight:h},scale,true);
        const pose=fitPose(motion,rig,motion.sample('seatStool',.28),undefined,seat);
        const world=restWorld(rig.bones.map((b,j)=>({...b,q:pose.q[j],t:j===motion.pelvis?pose.pelvis:b.t})));
        for(const side of ['l','r']){
          const ankle=rig.index.get('foot_'+side),toe=rig.index.get('ball_'+side);
          const sole=world[ankle].p[1]-rig.world[ankle].p[1];
          assert.ok(Math.abs(sole*scale+h-stepTop(h))<.01,'feet stay on the rung');
          assert.ok(Math.abs(world[ankle].p[0]*scale)<.16);
          assert.ok(world[ankle].p[2]*scale<stepDepth && world[toe].p[2]*scale>stepDepth);
          const knee=world[rig.index.get('calf_'+side)].p;
          assert.ok(knee[2]*scale+.084<.757-.613/2+.144,'knee clearance');
        }
      }
    }
  }
});
