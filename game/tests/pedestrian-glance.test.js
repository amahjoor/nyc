import test from 'node:test';
import assert from 'node:assert/strict';
import { DataUtils } from '../dist/vendor/three.module.min.js';
import { turnHead,createGlances } from '../dist/pedestrian-glance.js';

import {createExpressions,expressionCode} from '../dist/face-motion.js';

test('a listener looks to their partner before the turn, then holds the eyeline through a nod',()=>{
  const face=createExpressions(),glances=createGlances();
  const actor={x:4,y:0,z:9,talkingTo:{x:5,y:.1,z:10}};
  const frame=(dt,nod=0)=>{
    face.begin(dt);
    glances.begin(dt,null,-1);
    const social={nod,beat:0,hello:0,talk:0,target:actor.talkingTo};
    const look=glances.pose(actor,71,'idle',4,0,9,0,1.7,0,social);
    const expression=face.pose(actor,71,look,social,null,0,false,0);
    return {...look,...expression};
  };
  const first=frame(1/60);
  assert.ok(first.x>first.yaw*2 && first.x<.38);
  let steady;
  for(let i=0;i<49;i++)steady=frame(1/60);
  assert.ok(steady.yaw>.61 && Math.abs(steady.x+steady.yaw-Math.PI*.25)<.05);
  for(let i=0;i<18;i++)steady=frame(1/60,1);
  assert.ok(steady.y>0 && steady.brow>.15);
  assert.equal(frame(0).code,steady.code);
});

test('somebody keeping an eye on a gun turns their head to it, and only glances at it over a shoulder',()=>{
  const settle=(actor,heading,seconds=1.5)=>{
    const glances=createGlances();
    let pose,turned=0,frames=0;
    for(let i=0;i<Math.round(seconds*60);i++){
      glances.begin(1/60,null,-1);
      pose=glances.pose(actor,3,'walk',0,0,0,heading,1.7,0,null);
      frames++;if(Math.abs(pose.yaw)>.5)turned++;
    }
    return {pose,share:turned/frames};
  };
  // Twelve metres off to one side of somebody walking north: further than anybody looks at a passer-by.
  const beside=settle({eyesOn:{x:9,y:0,z:8}},0).pose;
  assert.ok(beside.yaw>.6 && beside.yaw<=.95 && Math.abs(beside.yaw+beside.eyeYaw-Math.atan2(9,8))<.12,'head and eyes together reach it');
  const other=settle({eyesOn:{x:-9,y:0,z:8}},0).pose;
  assert.ok(other.yaw<-.6);
  // Nothing to keep an eye on: the head stays near the line of the walk.
  assert.ok(Math.abs(settle({},0).pose.yaw)<.3);
  // Behind them: over the shoulder for a moment now and then, and eyes front for most of the walk.
  const behind=settle({eyesOn:{x:1,y:0,z:-9}},0,20);
  assert.ok(behind.share>.08 && behind.share<.45,'looked back for '+behind.share.toFixed(2)+' of the time');
});

test('eye contact follows different heights and the cushion under a seated visitor',()=>{
  const glances=createGlances(),a={talkingTo:{x:0,y:0,z:1.4,look:{height:1.96}}};
  const angle=()=>{
    let pose;
    for(let i=0;i<60;i++){
      glances.begin(1/60,null,1);
      pose=glances.pose(a,4,'idle',0,0,0,0,1.69,1,null);
    }
    return pose.pitch-pose.eyePitch;
  };
  assert.ok(angle()<-.16);
  a.talkingTo.look.height=1.52;
  assert.ok(angle()>.1);
  Object.assign(a.talkingTo,{sitting:true,seat:{seatHeight:.4}});
  const chair=angle();
  a.talkingTo.seat.seatHeight=.717;
  assert.ok(chair>.27 && angle()<chair-.17);
});

test('two people wearing the same outfit blink independently and react to a speaker, a phone and a startle',()=>{
  const face=createExpressions(),a={x:1,z:0},b={x:-1,z:2};
  let shutA=0,shutB=0,separate=0;
  const sample=(who,focus=0,alarm=false,words=null)=>face.pose(who,1,null,null,words,focus,alarm,0);
  for(let i=0;i<600;i++){
    face.begin(1/60);
    const first=sample(a),second=sample(b);
    if(first.lids>.86)shutA++;
    if(second.lids>.86)shutB++;
    if(Math.abs(first.lids-second.lids)>.6)separate++;
  }
  assert.ok(shutA && shutB && separate>3);
  for(let i=0;i<12;i++){face.begin(1/60);sample(a,1);sample(b,0,false,[.63,.21,0,0]);}
  assert.ok(sample(a).y<-.185 && sample(a).brow<-.16);
  assert.ok(sample(b).brow>.21);
  for(let i=0;i<10;i++){face.begin(1/60);sample(a,0,true);}
  assert.ok(sample(a).brow>.54);
});

test('the four expression fields round trip through a signed float without changing the haircut flag',()=>{
  for(const x of [-.38,0,.38])for(const y of [-.32,.13,.32])for(const z of [-.83,.27,.83])for(const w of [0,.51,1]){
    const code=expressionCode(x,y,z,w);
    for(const sign of [1,-1]){
      const sent=Math.fround(sign*code);
      assert.equal(Math.sign(sent),sign);
      const fields=[1,64,4096,262144].map(k=>Math.floor((Math.abs(sent)-1)/k)%64);
      for(const [i,v] of [x,y,z,w].entries()){
        const scale=[80,88,36,63][i];
        assert.ok(Math.abs(v*scale+(i===3?0:31)-fields[i])<=.501);
      }
    }
  }
});

test('a shop worker greets somebody on their side of the window, then looks away',()=>{
  const gaze=createGlances(),visitor={x:1.43,y:0,z:1.33},a={spot:{}},b={spot:{}};
  const step=(dt,worker,room)=>{
    gaze.begin(dt,visitor,4);
    return gaze.pose(worker,73,'idle',0,0,0,0,1.68,room);
  };
  for(let i=0;i<12;i++){
    const prior=step(0,a,4)?.yaw || 0;
    step(.05,a,4);
    assert.ok(Math.abs(step(0,a,4).yaw-prior)<=.146);
    step(0,b,3);
  }
  const seen=step(0,a,4).yaw;
  assert.ok(seen>.38);
  assert.equal(step(0,a,4).yaw,seen);
  assert.equal(step(0,b,3),null);
  visitor.z=-2;
  for(let i=0;i<16;i++)step(.05,a,4);
  assert.ok(Math.abs(step(0,a,4).yaw)<.36);
  visitor.z=1.33;
  for(let i=0;i<16;i++)step(.05,b,3);
  assert.ok(Math.abs(step(0,b,3).yaw)<.36);
  assert.equal(gaze.pose(b,73,'cutHair',0,0,0,0,1.68,4),null);
});

test('turns stay attached at the neck and never alter a neighbour or either hand',()=>{
  const {toHalfFloat:write,fromHalfFloat:read}=DataUtils;
  const names=['hand_l','neck_01','Head','hand_r'];
  const rig={index:new Map(names.map((k,i)=>[k,i])),bind:[{}, {p:[0,1.5,.022]}, {p:[0,1.61,.04]},{}]};
  const identity=[1,0,0,0,0,1,0,0,0,0,1,0],data=Uint16Array.from(Array(8).fill(identity).flat(),write);
  const original=data.slice();
  turnHead(data,48,rig,[0,1,2,3],{yaw:.67,pitch:.17});
  assert.deepEqual(data.slice(0,60),original.slice(0,60));
  assert.deepEqual(data.slice(84),original.slice(84));
  const map=(at,p)=>[0,4,8].map(k=>[...p,1].reduce((sum,x,i)=>sum+x*read(data[at+k+i]),0));
  const diff=(x,y)=>Math.hypot(...x.map((v,i)=>v-y[i]));
  assert.ok(diff(map(60,rig.bind[1].p),rig.bind[1].p)<.002);
  assert.ok(diff(map(60,rig.bind[2].p),map(72,rig.bind[2].p))<.003);
  assert.ok(map(72,[0,1.61,.14])[0]>.057);
});
