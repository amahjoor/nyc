import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {createRig} from '../dist/body.js';
import {writeMovements} from '../dist/body-moves.js';
import {limbFit} from '../dist/limb-fit.js';
import {sheetSeats} from '../dist/seating.js';
import {seatedRest} from '../dist/seated-rest.js';
import {drinkAtSeat} from '../dist/service-timing.js';
import {seatedCheck} from '../dist/seated-phone.js';
import {createGlances} from '../dist/pedestrian-glance.js';
import {tableSip} from '../dist/drink-motion.js';

const look={height:1.77,member:6};
const guest={x:0,z:0,heading:0,seat:sheetSeats.seatChair,spot:{},sitting:true,look};

test('the same guest looks into the café and down at their coffee between sips and messages',()=>{
  let down=0,door=0,resting=0,sips=0,phones=0;
  const eyes=createGlances();
  const actor={...guest,tableGlass:drinkAtSeat({x:.03,z:.44,street:{x:-3,z:1}})};
  const {tableGlass}=actor;
  let last;
  for(let i=0;i<8100;i++){
    const time=i/30,check=seatedCheck(actor,look,time);
    const rest=seatedRest(actor,time,3,check);
    eyes.begin(1/30,null,0);
    const gaze=eyes.pose(actor,6,'seatChair',0,0,0,0,1.77,0,null,rest);
    const amount=rest?.amount||0;
    if(last!=null)assert.ok(Math.abs(last-amount)<.175);
    if(check?.lift===1){phones++;assert.equal(amount,0);}
    if(tableSip(tableGlass,time)){sips++;assert.equal(amount,0);}
    if(amount===1){
      resting++;
      if(gaze.pitch>.33)down++;
      if(gaze.yaw<-.66)door++;
    }
    last=amount;
  }
  assert.ok(down && door && resting>480 && sips>500 && phones>500,
    JSON.stringify({down,door,resting,sips,phones}));
});

test('seated idles are independent of the camera path and give up the pose before a task',()=>{
  const view={lastServiceTime:21};
  const glass={timed:true,x:.022,z:.52};
  const actor={...guest,carry:'mug',tableGlass:glass,visit:{view,recess:{start:20,end:30}}};
  const sample=(overrides={},distance=3)=>seatedRest({...actor,...overrides},7.01,distance);
  const a=sample();
  assert.equal(a.amount,1);
  assert.equal(sample({},9).amount,.5);
  assert.equal(sample({},10),undefined);
  for(const name of ['serviceOwner','rising','reaction','piano','escape','reading','talkingTo','suspendCarry']){
    assert.equal(sample({[name]:true}),undefined,name);
  }
  assert.equal(sample({tableGlass:null}),undefined);
  assert.equal(sample({seat:{weight:.99}}),undefined);
  assert.equal(sample({seat:{leaving:true}}),undefined);
  assert.equal(seatedRest(actor,7.01,3,null,{lean:.7}),undefined);
  view.lastServiceTime=29.72;
  assert.ok(Math.abs(sample().amount-.5)<.00001);
  view.lastServiceTime=30;
  assert.equal(sample(),undefined);
  view.lastServiceTime=21;
  assert.deepEqual(sample(),a);
});

const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
const data=readFileSync(new URL('../dist/motion.bin',import.meta.url));
const motion=writeMovements(createMotion(meta,new Int16Array(data.buffer,data.byteOffset,data.byteLength/2)));
test('weight shifts vary across guests while the hips, feet and wrists stay supported',()=>{
  for(const [clip,seat] of Object.entries(sheetSeats)){
    const rig=createRig(meta,{height:1.74});
    const frame=motion.sample(clip,.73);
    const at=(i,time)=>{
      const rest=seatedRest({...guest,look:{height:1.74,member:i},seat},time,4);
      const chain=limbFit(rig,fitPose(motion,rig,frame,undefined,{...seat,rest}));
      return ['Head','pelvis','foot_l','foot_r','hand_l','hand_r'].map(n=>chain.frame(rig.index.get(n)).p);
    };
    const rest=at(1,0);
    let side=0,depth=0;
    for(let i=1;i<32;i++){
      const points=at(i,i*.33);
      for(let k=1;k<6;k++)assert.ok(rest[k].distanceTo(points[k])<.001,[clip,i,k,rest[k].distanceTo(points[k])].join(' '));
      side=Math.max(side,Math.abs(points[0].x-rest[0].x));
      depth=Math.max(depth,Math.abs(points[0].z-rest[0].z));
    }
    assert.ok(side>.04 && depth>.051,[clip,side,depth].join(' '));
    let prev=at(1,0);
    for(let i=1;i<350;i++){
      const next=at(1,i/20);
      assert.ok(next[0].distanceTo(prev[0])<.014);
      prev=next;
    }
  }
});
