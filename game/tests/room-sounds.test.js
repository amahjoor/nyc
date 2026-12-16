import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cafeDraft,drafts} from '../dist/cafe-draft.js';
import {drinkAtSeat,cupDown} from '../dist/service-timing.js';
import {tableSip,coffeeVessel} from '../dist/drink-motion.js';
import {RoomSounds} from '../dist/room-sounds.js';
import {noteOrder} from '../dist/facility-visits.js';
import {pourBeat} from '../dist/wine-motion.js';

const read=name=>readFileSync(new URL('../dist/assets/audio/rooms.'+name,import.meta.url));
const regions=JSON.parse(read('json'));

function fixture(){
  const calls=[],c={currentTime:0};
  const world={c,readBank:async()=>({regions}),
    play:(...args)=>calls.push(args),effect:(...args)=>calls.push(args)};
  return {calls,world,room:new RoomSounds(world)};
}

test('room effects have non-overlapping ranges inside the shipped mono FLAC',()=>{
  const file=read('flac');
  assert.equal(file.toString('ascii',0,4),'fLaC');
  const info=file.readBigUInt64BE(18);
  assert.equal(info>>44n,24000n);
  assert.equal((info>>41n)&7n,0n);
  const duration=Number(info&((1n<<36n)-1n))/24000;
  let end=0;
  for(const [name,[at,len]] of Object.entries(regions).sort((a,b)=>a[1][0]-b[1][0])){
    const key=name.startsWith('key.') || name==='space';
    assert.ok(at>=end && (key?len>.12 && len<.16:len>.25 && len<2),name);
    end=at+len;
  }
  assert.ok(end<duration);
});

test('a delayed or failed decode cannot replay a turn, and retries are bounded',async()=>{
  const {world,room,calls}=fixture();
  let requests=0,finish;
  world.readBank=async()=>{requests++;throw Error('offline');};
  room.prepare();room.prepare();
  await room.loading;
  for(let i=0;i<200;i++)room.prepare();
  assert.equal(requests,1);
  world.c.currentTime=51;
  world.readBank=()=>new Promise(resolve=>{finish=resolve;});
  room.prepare();
  const work={};
  const flip=leaf=>{work.leaf=leaf;room.read(work,null,.3);};
  flip(0);flip(.14);
  finish({regions});await room.loading;
  flip(.15);flip(.68);flip(1);
  assert.equal(calls.length,0);
  for(const leaf of [.99,.89,.85,.2,0,0,.13,.13,.33,.89,1,1])flip(leaf);
  assert.equal(calls.length,2);
  assert.notEqual(calls[0][0],calls[1][0]);
  assert.ok(calls.every(([name])=>name.startsWith('turn.')));
  // Reprinting the spread or switching chapters resets the sheet.
  flip(0);flip(1);
  assert.equal(calls.length,2);
});

test('a server makes one audible contact per stroke, handoff and stream',async()=>{
  const {calls,room}=fixture();
  room.prepare();await room.loading;
  const actor={},spot={x:1,y:.9,z:2};
  function advance(task,inspect){
    const duration=task.time;
    calls.length=0;
    for(let t=0;t<=duration;t+=.071){
      const prev=calls.length;
      task.time=duration-t;
      room.service(task,{},1);
      assert.equal(calls.length,prev);
      for(let i=0;i<5;i++)room.service(task,actor,1);
      if(calls.length!==prev)inspect?.(task,t/duration,calls.at(-1));
    }
  }
  for(let i=1;i<=4;i++){
    advance(noteOrder(actor,'order',spot,i));
    assert.equal(calls.length,i);
    for(const [name,at] of calls){
      assert.match(name,/^note\./);
      assert.equal(at,actor);
    }
  }
  for(let i=0;i<2;i++){
    const wine={duration:3.68,phase:'pour',target:spot};
    advance({actor,wine,time:wine.duration},(task,progress,[name,at,gain,range,rate])=>{
      assert.ok(progress>.3 && pourBeat(task).flow>0);
      assert.equal(at,spot);
      assert.ok(Math.abs(regions[name][1]/rate-1.6)<.03);
    });
    assert.equal(calls.length,1);
    assert.match(calls[0][0],/^pour\./);
  }
  for(const collect of [false,true]){
    for(const [key,duration,contact,sound] of [['delivery',.926,.731,'plate'],['glass',1.52,.612,'glassClink']]){
      const point={...spot,collect,duration};
      advance({actor,time:duration,[key]:point},(_,progress,[name,at])=>{
        assert.equal(name,sound);
        assert.equal(at,point);
        assert.ok(Math.abs((collect?1-progress:progress)-contact)*duration<.075);
      });
      assert.equal(calls.length,1);
    }
  }
});

test('the writing guest sounds each letter once, releases the space bar and touches the saucer',()=>{
  for(const hz of [10,15,30,60,120]){
    const {room,world,calls}=fixture();
    room.bank={regions};world.playing=true;
    const mark=drinkAtSeat({x:1,y:3,z:2}),desk={index:0};
    mark.interval+=10.7;mark.offset=0;
    const actor={tableGlass:mark,laptop:desk},cup=coffeeVessel('drink-cappuccino');
    const heard=[];
    for(let i=0;i<4*mark.interval*hz;i++){
      const time=i/hz,frame=cafeDraft(desk,mark,time),sip=tableSip(mark,time);
      const at=calls.length;
      for(let j=0;j<2;j++)room.diner(actor,cup,sip,frame,time);
      assert.ok(calls.length-at<=1);
      if(at===calls.length)continue;
      const [name,where,level,range,rate]=calls.at(-1);
      assert.ok(regions[name] && level<.25 && range<=7 && rate>=.9 && rate<=1.09);
      if(name==='saucer'){
        assert.equal(where,mark);
        assert.ok(sip.phase>=cupDown && !sip.lift);
        heard.push('|');
      }else{
        assert.equal(where,desk);assert.equal(sip,null);
        const stroke=frame.pressed;
        assert.ok(Math.abs(frame.age-stroke.at)<1/hz+1e-6);
        assert.equal(stroke.key.name===' ',name==='space');
        heard.push(stroke.key.name);
      }
    }
    assert.equal(heard.join(''),drafts.map(d=>'|'+d.line).join(''));
  }
});

test('a late bank or a missing pose cannot replay a missed key or cup contact',()=>{
  const {room,world,calls}=fixture();
  const mark=drinkAtSeat({x:0,z:0}),actor={tableGlass:mark,laptop:{index:1}},mug=coffeeVessel('mug');
  world.playing=true;
  const step=time=>room.diner(actor,mug,tableSip(mark,time),cafeDraft(actor.laptop,mark,time),time);
  step(0);step(mark.duration*.818);step(mark.duration*.827);
  room.bank={regions};
  step(mark.duration*.839);step(mark.duration+2.15);step(mark.duration+2.17);
  assert.equal(calls.length,0);
  for(const phase of [.81,.822,.827,.83])step(mark.interval+mark.duration*phase);
  assert.deepEqual(calls.map(c=>c[0]),['cup']);
});

test('a nearby patio saucer loads the room samples once and sends contact to the street mix',async()=>{
  const {room,world,calls}=fixture();
  world.playing=true;
  const actor={tableGlass:{patio:true}},vessel=coffeeVessel('drink-cappuccino');
  const reach=(t,phase)=>room.diner(actor,vessel,{phase},null,t);
  reach(0,.76);
  assert.ok(room.loading);
  await room.loading;
  reach(.04,.79);reach(.08,.84);reach(.08,.84);
  assert.equal(room.loading,null);
  assert.equal(calls.length,1);
  assert.equal(calls[0][0],'saucer');
  assert.equal(calls[0][1],actor.tableGlass);
  assert.equal(calls[0][5],true);
});

test('a chilled glass shifts and lands once per sip, with less damping on the second visit to the table',()=>{
  for(const hz of [10,24,60,120]){
    const {room,world,calls}=fixture();
    room.bank={regions};world.playing=true;
    const mark=drinkAtSeat({x:1,y:2,z:3});
    mark.offset=0;
    const actor={tableGlass:mark},times=[];
    for(let i=0;i<2*mark.interval*hz;i++){
      const time=i/hz,second=time>=mark.interval;
      actor.carry=second?'drink-iced-coffee@1':'drink-iced-coffee';
      const sip=tableSip(mark,time);
      const before=calls.length;
      for(let j=0;j<2;j++)room.diner(actor,coffeeVessel(actor.carry),sip,null,time);
      if(calls.length===before)continue;
      const [name,source,gain,range,rate,patio,bank]=calls.at(-1);
      assert.equal(source,mark);
      assert.equal(bank,room.bank);
      assert.ok(regions[name] && gain<.13 && range<=6 && rate>.95 && rate<1.05 && !patio);
      if(name==='ice.lift')assert.ok(sip.lift>0 && sip.lift<.55);
      else assert.ok(!sip.lift && sip.phase>=cupDown);
      times.push(name);
    }
    assert.deepEqual(times,['ice.lift','ice.full','ice.lift','ice.last']);
    assert.equal(calls.length,times.length);
  }
});

test('ice follows the actual lift and landing, including a first drink carried to a patio',async()=>{
  for(const [key,fromHand,toHand,expected] of [
    ['drink-iced-tea',true,false,['ice.full']],
    ['drink-thai-tea@1',false,true,['ice.lift']],
    ['drink-smoothie',false,false,[]],
    ['drink-boba',false,false,[]],
    ['drink-lemonade',false,false,['ice.lift','ice.full']],
  ]){
    const {room,world,calls}=fixture();
    world.playing=true;
    const actor={tableGlass:{patio:true,timed:true},carry:key},cup=coffeeVessel(key);
    const tick=(t)=>room.diner(actor,cup,tableSip(actor.tableGlass,t,{sip:3,time:3-t,fromHand,toHand}),null,t);
    tick(0);
    if(cup.iced)assert.ok(room.loading);
    await room.loading;
    for(let i=1;i<=90;i++)tick(i/30);
    assert.deepEqual(calls.map(c=>c[0]),expected,key);
    assert.ok(calls.every(c=>c[5]));
  }
});
