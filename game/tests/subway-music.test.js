import test from 'node:test';
import assert from 'node:assert/strict';
import {PlatformMusic,percussionBank} from '../dist/subway-music.js';
import {subwayScore,malletAt,drumPoint} from '../dist/subway-score.js';

function context(){
  return {currentTime:0,createBuffer(channels,length,rate){
    const samples=new Float32Array(length);
    return {getChannelData:()=>samples,sampleRate:rate};
  }};
}

test('the four dry instruments ring, decay and leave headroom',()=>{
  const {buffer,regions}=percussionBank(context());
  for(const [start,duration] of regions){
    const from=Math.round(start*buffer.sampleRate),count=Math.round(duration*buffer.sampleRate);
    const samples=buffer.getChannelData(0).subarray(from,from+count);
    let peak=0;
    for(const v of samples)peak=Math.max(peak,Math.abs(v));
    assert.ok(peak>.38 && peak<.94);
    assert.ok(Math.abs(samples[0])<.001 && Math.abs(samples.at(-1))<.001);
    const power=a=>a.reduce((sum,x)=>sum+x*x,0);
    assert.ok(power(samples.slice(0,3000))>power(samples.slice(-3000))*10);
  }
});

test('spatial percussion stays on the game score through a loop and does not retrigger late notes',()=>{
  const c=context(),calls=[],stops=[];
  const mixer=new PlatformMusic({c,
    position:actor=>({gain:actor.level,pan:actor.pan,cutoff:8100}),
    source(key,loop,gain,pan,speed,cutoff,bank,offset,dir,note){
      calls.push({key,pan,gain,at:note.at,speed});
      assert.ok(note.at>=c.currentTime && note.at<=c.currentTime+.16);
      return {gain:{gain:{cancelScheduledValues(){},setTargetAtTime(){}}},source:{stop:at=>stops.push(at)}};
    }});
  const score=subwayScore('pan'),act={score,time:0},guest={act,level:1,pan:-.58};
  const advance=t=>{act.time=c.currentTime=t;mixer.update(guest);};
  for(let i=0;i*0.064<score.duration+1;i++)advance(i*.064);
  const target=score.notes.map(n=>n.at).concat(score.notes.map(n=>n.at+score.duration)).filter(t=>t<c.currentTime+.156);
  assert.equal(calls.length,target.length);
  calls.forEach(({key,at,pan,speed},i)=>{
    assert.ok(Math.abs(at-target[i])<.01);
    assert.equal(key,3);
    assert.equal(pan,-.58);
    assert.ok(speed>.78 && speed<2.7);
  });
  const old=calls.length;
  advance(score.duration+5);
  assert.ok(calls.length-old<5,'skip over a backgrounded tab');
  guest.level=0;
  advance(score.duration+5.1);
  assert.ok(stops.length>0);
  assert.equal(mixer.voices.length,0);
  const muted=calls.length;
  advance(score.duration+12);
  assert.equal(calls.length,muted);
});

test('each written hit lands at the matching pad with constant stick length',()=>{
  for(const kind of ['pan','pails'])for(let v=0;v<4;v++){
    const score=subwayScore(kind,v);
    for(const n of score.notes){
      const {tip,grip}=malletAt(score,n.at,n.sign);
      const target=drumPoint(kind,n.sign,n.pad);
      const delta=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
      assert.ok(delta(tip,target)<1e-6);
      assert.ok(Math.abs(delta(tip,grip)-(kind==='pan'?.279:.321))<1e-6);
    }
  }
});
