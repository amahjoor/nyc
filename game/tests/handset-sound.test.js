import test from 'node:test';
import assert from 'node:assert/strict';
import {RoomSounds} from '../dist/room-sounds.js';
import {messages,typeReply} from '../dist/handset-text.js';
import {handsetSounds} from '../dist/handset-sound.js';

const c={createBuffer(channels,n,rate){
  const data=new Float32Array(n);
  return {sampleRate:rate,duration:n/rate,getChannelData:()=>data};
}};

test('the phone shares a short, click-free buffer of contact and vibration sounds',()=>{
  const {buffer,regions}=handsetSounds(c);
  const data=buffer.getChannelData(0),rate=buffer.sampleRate;
  assert.ok(buffer.duration<.3);
  for(const [start,len] of Object.values(regions)){
    const sound=data.subarray(Math.round(start*rate),Math.round((start+len)*rate));
    const peak=Math.max(...sound.map(Math.abs));
    assert.ok(peak>.3 && peak<.96);
    assert.ok(Math.abs(sound[0])<.001 && Math.abs(sound.at(-1))<.001);
  }
});

test('nearby phones tick once per press, buzz once on arrival, and wait during eye contact',()=>{
  for(const hz of [10,15,30,60,120])for(const [thread,message] of messages.entries()){
    const events=[],actor={},room=new RoomSounds({c,playing:true,play:(...call)=>events.push(call)});
    let display=0;
    for(let frame=0;frame<10*hz;frame++){
      const time=frame/hz;
      const screenTime=time-Math.max(0,Math.min(.953,time-2));
      const {contact}=typeReply(screenTime,thread);
      const cue={time,screenTime,thread,mode:'text',seed:.79,rhythm:.35,typing:1,lift:1};
      const count=events.length;
      for(let j=0;j<2;j++)room.handset(actor,cue,time);
      if(events.length===count)continue;
      const [name,where,gain,range,rate,exterior,bank]=events.at(-1);
      assert.equal(events.length,count+1);
      assert.equal(where,actor);
      assert.ok(range<4 && gain<.1 && rate>.83 && rate<1.1 && !exterior);
      assert.equal(bank,events[0][6]);
      const target=message.taps[count]?.at??(message.taps.at(-1).at+message.delay);
      assert.equal(name,count<message.taps.length?'tap':'buzz');
      assert.ok(screenTime>=target && screenTime-target<=1/hz+1e-6);
      if(name==='tap' && hz>=30)assert.ok(contact>.96);
      assert.ok(screenTime>display);
      display=screenTime;
    }
    assert.equal(events.length,message.taps.length+1);
  }
});

test('quiet settings, a new break, a closed keyboard and missed frames cannot replay contact',()=>{
  const events=[],actor={},world={c,playing:true,play:name=>events.push(name)},room=new RoomSounds(world);
  const send=messages[0].taps.at(-1).at,receive=send+messages[0].delay;
  function at(time,change){
    room.handset(actor,{time,mode:'text',thread:0,seed:.89,rhythm:.54,typing:1,lift:1,...change},time);
  }
  at(send-.12);
  at(send+.01,{rhythm:.7});
  at(receive+.01);
  at(send-.11);
  at(send+.01,{mode:'read',reread:true});
  at(send+.02,{lift:.72});
  at(receive-.1);
  world.playing=false;
  at(receive+.01);world.playing=true;
  at(receive+.02);
  for(const seed of [.21,.56]){
    at(send-.11,{seed});at(send+.01,{seed});
    at(receive-.11,{seed});at(receive+.01,{seed});
  }
  assert.deepEqual(events,['buzz']);
});

test('at a sidewalk table both taps and the reply use the outdoor mix',()=>{
  const calls=[],room=new RoomSounds({c,playing:true,play:(...args)=>calls.push(args)});
  const actor={tableGlass:{patio:true}};
  const {taps,delay}=messages[0];
  const at=t=>room.handset(actor,{mode:'text',thread:0,seed:.89,rhythm:.54,time:t,typing:1,lift:1},t);
  for(const t of [taps[0].at,taps.at(-1).at+delay]){at(t-.02);at(t+.01);}
  assert.deepEqual(calls.map(call=>[call[0],call[5]]),[['tap',true],['buzz',true]]);
});

test('a resting phone resonates at the table and retains the owner’s quiet setting',()=>{
  const events=[],room=new RoomSounds({c,playing:true,play:(...event)=>events.push(event)});
  const phone={x:1.03,y:.75,z:2.75},guest={x:1.12,z:2.3,tablePhone:phone};
  const thread=1,{taps,delay}=messages[thread];
  for(const seed of [.18,.52]){
    const check=(t,typing=1)=>room.handset(guest,{
      seed,rhythm:seed,time:t,mode:'text',thread,lift:1,typing,
    },t);
    for(const {at} of taps){check(at-.04);check(at);}
    const arrival=taps.at(-1).at+delay;
    check(arrival-.05,0);check(arrival,0);
    if(seed<.42)assert.equal(events.length,0);
  }
  assert.equal(events.length,taps.length+1);
  const bank=events[0][6];
  for(const [i,[name,source,,,,external,sample]] of events.entries()){
    assert.equal(source,phone);
    assert.equal(external,false);
    assert.equal(sample,bank);
    assert.equal(name,i===taps.length?'buzz':'tap');
  }
  const {buffer,regions}=bank;
  const raw=buffer.getChannelData(0);
  const held=handsetSounds(c).buffer.getChannelData(0);
  for(const [start,len] of Object.values(regions)){
    const a=Math.round(start*buffer.sampleRate),b=Math.round((start+len)*buffer.sampleRate);
    const segment=raw.subarray(a,b);
    assert.ok(Math.abs(segment[0])<.001 && Math.abs(segment.at(-1))<.001);
    assert.ok(segment.some((v,i)=>Math.abs(v-held[a+i])>.04));
    assert.ok(Math.max(...segment.map(Math.abs))<.96);
  }
});
