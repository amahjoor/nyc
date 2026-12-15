import test from 'node:test';
import assert from 'node:assert/strict';
import {WorldSounds} from '../dist/world-sounds.js';
import {PHRASE,note} from '../dist/piano-keys.js';
import {pianoTone} from '../dist/piano-sound.js';

function setup(){
  const ctx={
    createGain:()=>({connect(){}}),
    createBuffer(channels,n,rate){
      const samples=new Float32Array(n);
      return {getChannelData:()=>samples,duration:n/rate};
    }
  };
  const world=new WorldSounds(ctx,{});
  const playhead={time:0},actor={sitting:true,piano:{x:0,y:8,z:2,playhead}};
  const view={door:{angle:0},actors:[actor]},sim={doorway:view,room:{}};
  const notes=[];
  world.play=(name,point,gain,range,rate,exterior,bank)=>{
    assert.equal(point,actor.piano);
    assert.equal(name,'piano');
    const current=[note(playhead.time,true),note(playhead.time,false)];
    const hit=current.find(h=>pianoTone(ctx,h.key)===bank);
    assert.ok(hit && hit.down>0);
    notes.push({gain,bank});
  };
  return {world,notes,actor,sim,playhead};
}

test('a full piano phrase triggers each strike once at the position of the keyboard',()=>{
  const {world,notes,sim,playhead}=setup();
  const frames=Math.round(PHRASE*30);
  for(let k=0;k<frames;k++){
    playhead.time=k*PHRASE/frames;
    world.interiors(sim);
    world.interiors(sim);
  }
  assert.equal(notes.length,192);
  const tones=new Set(notes.map(n=>n.bank));
  assert.equal(tones.size,18);
  for(const {buffer} of tones){
    const wave=buffer.getChannelData(0);
    assert.equal(Math.abs(wave[0]),0);
    assert.equal(Math.abs(wave.at(-1)),0);
    assert.ok(wave.every(x=>Math.abs(x)<.85));
    assert.ok(wave.some(x=>Math.abs(x)>.2));
  }
});

test('the doorway attenuates the recital and missing frames never queue a burst of notes',()=>{
  const {world,actor,sim,playhead,notes}=setup();
  sim.room=null;
  world.interiors(sim);
  assert.equal(notes.length,0);
  playhead.time=.08;
  sim.doorway.door.angle=.52;
  world.interiors(sim);
  assert.equal(notes.length,1);
  assert.ok(notes[0].gain<.084);
  sim.room={};
  playhead.time=PHRASE-.012;
  world.interiors(sim);
  assert.ok(notes.length<=3);
  let count=notes.length;
  for(const flag of ['sitting','escape','gone']){
    actor[flag]=!actor[flag];
    playhead.time+=.311;
    world.interiors(sim);
    assert.equal(notes.length,count);
    actor[flag]=!actor[flag];
  }
});
