import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WorldSounds} from '../dist/world-sounds.js';
import {performanceClock,recital,concertProgram,advanceSong} from '../dist/recital.js';

const regions=JSON.parse(readFileSync(new URL('../dist/assets/audio/recital.json',import.meta.url)));
async function setup(index=0,missing=false){
  const ctx={
    currentTime:0,createGain:()=>({connect(){}}),
    createBuffer(channels,n,rate){
      const samples=new Float32Array(n);
      return {getChannelData:()=>samples,duration:n/rate};
    }
  };
  const world=new WorldSounds(ctx,{});
  const playhead=performanceClock(),actor={sitting:true,piano:{x:0,y:8,z:2,playhead}};
  const view={door:{angle:0},actors:[actor]},sim={doorway:view,room:{}};
  const notes=[];
  world.readBank=async(key,file)=>{
    assert.equal(key,'recital.json');
    assert.equal(file,'recital.flac');
    if(missing)throw Error('Audio offline');
    return {regions};
  };
  world.play=(name,point,gain,range,rate,exterior,bank,timing)=>{
    assert.equal(point,actor.piano);
    const [offset,length]=bank.regions[name];
    assert.ok(offset>=0 && length>0);
    const key=Number(name)+12*Math.log2(rate);
    notes.push({gain,bank,key,timing,length,rate});
  };
  playhead.index=index;
  world.interiors(sim);
  await new Promise(resolve=>setImmediate(resolve));
  playhead.playing=true;
  return {world,notes,actor,sim,playhead};
}

test('the mixer schedules every attack once even when the frame rate changes between phrases',async()=>{
  assert.equal(readFileSync(new URL('../dist/assets/audio/recital.flac',import.meta.url)).toString('ascii',0,4),'fLaC');
  for(const index of [0,1]){
    const {world,notes,sim,playhead}=await setup(index);
    const song=recital(index);
    for(let i=0;playhead.time<song.duration;i++){
      const dt=[1/14,1/60,1/24,1/11][i%4];
      world.c.currentTime+=dt;
      playhead.time=world.c.currentTime-1;
      world.interiors(sim);
      world.interiors(sim);
    }
    assert.equal(notes.length,song.notes.length);
    for(const [j,{key,timing,length,rate}] of notes.entries()){
      const note=song.notes[j];
      assert.ok(Math.abs(key-note.key)<.001);
      assert.ok(Math.abs(timing.at-note.at-.993)<.0001);
      assert.ok(Math.abs(timing.duration-note.off+note.at)<.0001);
      assert.ok(timing.duration+.31<length/rate);
    }
  }
});

test('a shut door mutes the recital and missing frames never queue a burst of old notes',async()=>{
  const {world,actor,sim,playhead,notes}=await setup();
  sim.room=null;
  playhead.time=.004;
  world.interiors(sim);
  assert.equal(notes.length,0);
  sim.doorway.door.angle=.52;
  world.interiors(sim);
  assert.equal(notes.length,1);
  assert.ok(notes[0].gain<.084);
  sim.room={};
  playhead.time=6.8;
  world.interiors(sim);
  assert.ok(notes.length<=3);
  const count=notes.length;
  for(const flag of ['sitting','escape','gone']){
    actor[flag]=!actor[flag];
    playhead.time+=.311;
    world.interiors(sim);
    assert.equal(notes.length,count);
    actor[flag]=!actor[flag];
  }
});

test('requests from beside the piano and from a seat cue the chosen piece during a short rest',async()=>{
  const {world,sim,actor,playhead}=await setup();
  const clock={performer:actor,playhead};
  sim.doorway.group={userData:{recital:clock}};
  actor.x=0;actor.z=0;
  sim.player={x:0,z:2.2};
  const {hint,request}=concertProgram(clock);
  let pick,rows,available;
  const interaction={openList(_,r,f,options){rows=r;pick=f;available=options.available;}};
  assert.match(hint(sim),/Für Elise/);
  playhead.time=1.5;
  const steps=[];
  world.play=()=>({
    source:{stop:time=>steps.push(time)},
    gain:{gain:{cancelScheduledValues(){},setTargetAtTime(gain){assert.equal(gain,0);}}}
  });
  world.interiors(sim);
  assert.ok(request(sim,interaction));
  assert.match(rows[0].note,/Restart/);
  pick(rows[1]);
  assert.match(hint(sim),/Prelude/);
  assert.ok(playhead.time<0 && playhead.previous);
  world.interiors(sim);
  assert.equal(steps.length,1);
  assert.ok(steps[0]<.3);
  advanceSong(playhead,1.3);
  assert.ok(!playhead.previous);
  sim.player.z=5;
  assert.ok(!request(sim,interaction));
  sim.seat={};
  assert.ok(request(sim,interaction));
  pick(rows[1]);
  assert.ok(playhead.time<0);
  sim.doorway=null;
  assert.ok(!available());
  pick(rows[0]);
  assert.equal(playhead.index,1);
  advanceSong(playhead,recital(1).duration+3.2);
  assert.equal(playhead.index,0);
});

test('a failed audio download keeps the score playable with a generated fallback',async()=>{
  const {world,sim,playhead,notes}=await setup(0,true);
  playhead.time=0;
  world.interiors(sim);
  assert.equal(notes.length,1);
  assert.equal(notes[0].bank.fallback,true);
  const a=notes[0].bank.buffer.getChannelData(0);
  assert.ok(a.every(x=>Math.abs(x)<1));
  assert.ok(a.some(x=>Math.abs(x)>.2));
});
