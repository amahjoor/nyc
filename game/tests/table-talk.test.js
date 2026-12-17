import test from 'node:test';
import assert from 'node:assert/strict';
import {modelSpeakers} from '../dist/npc-voices.js';
import {TableTalk,overheard} from '../dist/table-talk.js';
import {sipElapsed} from '../dist/service-timing.js';
import {createConversation} from '../dist/conversation-motion.js';

const nextFrame=()=>new Promise(ok=>setImmediate(ok));
function fixture(){
  const diningTable={},seat={weight:1};
  const a={x:0,y:1,z:.61,heading:0,seat,diningTable,sitting:true,tableGlass:{interval:12,duration:3.4,offset:0}};
  const b={...a,z:1.975,heading:Math.PI,seat:{...seat},tableGlass:{interval:9.77,duration:3.52,offset:2.96}};
  const view={hasDiningSeat:true,actors:[a,b]};
  const motion=createConversation();
  for(let i=0;i<11;i++){
    motion.begin(1/30,null,2);
    motion.cue(a,20,2);motion.cue(b,78,2);
  }
  const plays=[],synthesis=[],stopped=[];
  const parameter={setTargetAtTime(){}};
  const world={
    listener:{x:-.93,z:1.41},playing:true,
    speakerFor:p=>p===a?{voice:10,rate:.94}:{voice:12,rate:1.05},
    synthesis:{async render(id,line){
      synthesis.push({id,line});
      return {pcm:new Float32Array(22050*2),cues:[600,'A',900,'M',2000,'O']};
    }},
    c:{currentTime:0,createBuffer:(n,length,sampleRate)=>({duration:length/sampleRate,copyToChannel(){}})},
    position:()=>({gain:.75,pan:.27,cutoff:11400}),
    play(name,actor,level,range,rate,exterior,bank){
      const started=this.c.currentTime;
      plays.push({actor,level,range,rate,exterior,started,length:bank.buffer.duration/rate});
      return {started,source:{stop:t=>stopped.push(t)},gain:{gain:parameter},pan:{pan:parameter},filter:{frequency:parameter}};
    }
  };
  const talk=new TableTalk(world);
  const step=(time,room=view)=>{world.c.currentTime=time;talk.update(room,motion.tableMate,time);};
  step(0);
  return {world,talk,motion,a,b,view,step,plays,synthesis,stopped};
}

test('two different guests, their voices and lips, between their own sips',async()=>{
  for(const hz of [12,30,60]){
    const {talk,step,plays,synthesis,a,b}=fixture();
    step(1.73);
    await nextFrame();
    assert.deepEqual(synthesis.map(x=>x.id),[modelSpeakers[10],modelSpeakers[12]]);
    assert.ok(overheard.some(lines=>lines[0]===synthesis[0].line && lines[1]===synthesis[1].line));
    const talking=new Set();
    for(let i=2*hz;i<=17*hz;i++){
      const t=i/hz;step(t);
      for(const actor of [a,b]){
        const other=actor===a?b:a;
        const pose=talk.mouth(actor);
        if(!pose)continue;
        assert.equal(talk.mouth(other),null);
        assert.equal(talk.partner(actor),other);
        const mark=actor.tableGlass,u=sipElapsed(mark,t);
        assert.ok(u>mark.duration-.15 || u<.2);
        if(pose[0]>.6)talking.add(actor);
      }
    }
    assert.deepEqual([...talking],[a,b]);
    assert.equal(plays.length,2);
    assert.ok(plays[1].started>=plays[0].started+plays[0].length+.41);
    assert.equal(talk.partner(a),null);
  }
});

test('never chatter at a vacated table, on the phone or over the customer’s order',async()=>{
  for(const change of [
    ({b})=>{b.seat.leaving=true;},
    ({world})=>{world.pendingSpeech={};},
    ({world})=>{world.listener.x=11;},
    ({motion})=>{motion.begin(.04,null,-1);},
    ({a})=>{a.onPhone=true;},
    ({a})=>{a.laptop={};},
    ({a})=>{a.diningTable={};},
    ({a})=>{a.reaction={};}
  ]){
    const f=fixture();
    change(f);f.step(2);await nextFrame();
    assert.equal(f.synthesis.length,0);
  }
});

test('walking out or starting an order interrupts a line and never queues the answer',async()=>{
  for(const cancel of ['leave','call','switch','rise','audio']){
    const {world,talk,step,plays,b,view,stopped}=fixture();
    step(1.81);
    await nextFrame();
    let t=2;
    for(;t<15 && !talk.voice;t+=.04)step(t);
    assert.equal(plays.length,1);
    if(cancel==='call')world.pendingSpeech={deliberate:true};
    if(cancel==='rise')b.seat.leaving=true;
    if(cancel==='audio')world.playing=false;
    step(t,cancel==='leave'?null:cancel==='switch'?{...view}:view);
    assert.equal(talk.voice,null);
    assert.equal(stopped.length,1);
    assert.ok(stopped[0]>t && stopped[0]<t+.14);
    assert.equal(talk.partner(b),null);
    assert.equal(talk.mouth(b),null);
    assert.equal(plays.length,1);
  }
});

test('a delayed render cannot play from the next room or enqueue the other speaker',async()=>{
  const {world,talk,step,plays}=fixture();
  let count=0,finish;
  world.synthesis.render=()=>new Promise(resolve=>{count++;finish=resolve;});
  step(1.8);
  step(1.95,null);
  finish({pcm:new Float32Array(22050),cues:[1000,'F']});
  await nextFrame();
  assert.equal(count,1);
  assert.equal(plays.length,0);
  assert.equal(talk.pair,null);
});

test('the full set plays before any repeat, even across two consecutive sets',()=>{
  const {talk}=fixture();
  let previous;
  for(let pass=0;pass<6;pass++){
    const set=new Set();
    for(let i=0;i<overheard.length;i++){
      const lines=talk.line();
      assert.notEqual(lines,previous);
      for(const line of lines){
        assert.ok(line && !set.has(line));
        set.add(line);
      }
      previous=lines;
    }
    assert.equal(set.size,2*overheard.length);
  }
});

test('a nearby table goes first and the conversation moves around a busy café',async()=>{
  const {world,view,talk,motion,a,b,step}=fixture();
  const table={};
  const c={...a,x:1.8,diningTable:table},d={...b,x:1.8,diningTable:table};
  view.actors.unshift(c,d);
  const mate=p=>p===c?d:p===d?c:motion.tableMate(p);
  assert.equal(talk.nearby(view,mate,world.listener).a,a);
  step(1.8);
  await nextFrame();
  for(let t=2;t<14 && !talk.voice;t+=.04)step(t);
  assert.equal(talk.speaker,a);
  assert.equal(talk.nearby(view,mate,world.listener).a,c);
  view.actors=[a,b];
  assert.equal(talk.nearby(view,mate,world.listener).a,b);
});

test('stay by a table for a complete story, one exchange ahead, spoken in the same two voices',async()=>{
  for(const opener of overheard){
    const {a,b,talk,step,plays,synthesis}=fixture();
    talk.line=()=>opener;
    step(1.8);
    const story=talk.pair.lines;
    assert.deepEqual(story.slice(0,2),opener);
    assert.ok(story.length>=4 && story.length%2===0);
    await nextFrame();
    for(let i=40;i<1300 && talk.pair;i++){
      step(i/20);
      if(synthesis.length%2)await nextFrame();
      assert.ok(synthesis.length<=plays.length+2);
    }
    assert.equal(plays.length,story.length,story[0]);
    assert.deepEqual(synthesis.map(line=>line.line),story);
    assert.ok(plays.every((line,i)=>line.actor===(i%2?b:a)));
    assert.ok(plays.slice(1).every((line,i)=>line.started>=plays[i].started+plays[i].length+.41));
    assert.ok(!talk.pair);
  }
});

test('leaving while a follow-up is rendering drops the rest of the story',async()=>{
  const {talk,world,step,plays}=fixture();
  step(1.8);await nextFrame();
  let finish;
  world.synthesis.render=()=>new Promise(done=>finish=done);
  for(let t=2;t<22 && !finish;t+=.05)step(t);
  assert.equal(plays.length,2);
  world.listener.x=20;step(22);assert.ok(!talk.pair);
  finish({pcm:new Float32Array(22050),cues:[1000,'F']});
  await nextFrame();step(25);
  assert.equal(plays.length,2);assert.equal(talk.voice,null);
});
