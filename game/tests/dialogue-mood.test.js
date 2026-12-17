import test from 'node:test';
import assert from 'node:assert/strict';
import {reactToLine} from '../dist/dialogue-mood.js';
import {createConversation} from '../dist/conversation-motion.js';
import {createExpressions} from '../dist/face-motion.js';

function response(turn,rate=60,menu=false){
  const motion=createConversation(),face=createExpressions(),viewer={x:0,z:1.75};
  const actor={x:0,z:0,heading:0,phase:.48,state:'rest'};
  if(menu)actor.talkingTo=viewer;
  else actor.conversationBeat={target:viewer};
  reactToLine(actor,{...turn,text:'I heard you the first time.'});
  const frames=[];
  for(let i=0;i<rate*5;i++){
    if(!menu && i>=rate)actor.conversationBeat.answering=true;
    motion.begin(1/rate,viewer,-1);face.begin(1/rate);
    const cue=motion.cue(actor,8,-1);
    const expression=face.pose(actor,8,{attention:.27},cue,null,0,false,0);
    frames.push({...cue,brow:expression.brow,smile:expression.smile});
  }
  return frames;
}

test('an insult, a threat and a compliment read differently before the response, even with audio disabled',()=>{
  for(const fps of [24,30,60,120]){
    const warm=response({event:'connection'},fps),cool=response({event:'hurt'},fps),fear=response({event:'hurt',intent:'intimidate'},fps);
    const i=Math.floor(fps*.7);
    assert.ok(warm[i].smile>cool[i].smile+.5);
    assert.ok(fear[i].brow>cool[i].brow+.3);
    assert.ok(warm[i].lean>fear[i].lean);
    assert.ok(cool.some(r=>Math.abs(r.shake)>.06));
    assert.ok(warm.some(r=>r.nod>.4));
    for(const frames of [cool,warm,fear]){
      assert.ok(frames.slice(0,fps).every(r=>!r.mouth));
      assert.ok(frames.slice(fps,2*fps).some(r=>r.mouth>.3));
      assert.ok(frames.at(-1).guarded<.12 && frames.at(-1).warm<.12);
      assert.ok(frames.every(r=>[r.smile,r.brow,r.lift,r.lean,r.mouth].every(Number.isFinite)));
    }
  }
});

test('a long conversation can play a brief reply without looping the reaction',()=>{
  const frames=response({event:'repair'},60,true);
  assert.ok(frames.some(r=>r.mouth>.3));
  assert.ok(frames.slice(-60).every(r=>!r.mouth && !r.shake && !r.nod));
});
