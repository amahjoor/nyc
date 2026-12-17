import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withPath} from '../dist/path-network.js';
import {TrainSound,railMotion,railPosition,rollingStock} from '../dist/rail-acoustics.js';
import {readStationPack,StationPA} from '../dist/station-pa.js';

const bytes=readFileSync(new URL('../dist/assets/audio/stations.bin',import.meta.url));
const clip=readStationPack(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
const {platforms}=withPath(JSON.parse(readFileSync(new URL('../dist/transit.json',import.meta.url))));
const listener={pan:0,gain:1,cutoff:1};
const settle=()=>new Promise(done=>setImmediate(done));

function scenario(){
  const c={currentTime:0,
    createBuffer(_,frames,rate){const pcm=new Float32Array(frames);return {duration:frames/rate,getChannelData:()=>pcm};},
    async decodeAudioData(mp3){return {duration:mp3.byteLength/6000};}
  };
  const calls=[],loops=new Map();
  const world={c,yaw:0,source(id,repeat,volume,pan,rate,cutoff,bank){
    assert.equal(repeat,false);
    const call={id,length:bank?.buffer.duration||1,started:c.currentTime,gain:{gain:{setTargetAtTime(){}}},source:{stop(){call.stop=true;}}};
    calls.push(call);return call;
  },mixLoop(key,id,where,gain,rate){loops.set(id,{gain:gain*where.gain,rate});}};
  const service={pattern:{stops:['PATH-WTC','PATH-EXP'],direction:0}};
  const j={service,index:0,phase:'waiting',x:0,z:15,remaining:10,platform:platforms['PATH-WTC'],
    doorsOpen:false,inside:true,aboard:false};
  const visit={journey:j,section:'station',trackAngle:0};
  return {c,world,j,visit,calls,loops};
}

test('the independent announcement pack covers all stops, including transfers on PATH',()=>{
  const starts=new Set();
  for(const id of [...Object.keys(platforms),'doors','terminal','pathDoors','pathTerminal']){
    const audio=clip(id);
    assert.ok(audio?.byteLength>3200 && audio.byteLength<33000,id);
    assert.equal(Buffer.from(audio).subarray(0,3).toString(),'ID3',id);
    starts.add(Buffer.from(audio).subarray(-4000).toString('base64'));
  }
  assert.ok(starts.size>380);
  assert.equal(clip('unknown'),null);
  assert.ok(bytes.length<6e6);
});

test('motion drives pitch, from stopped to coasting to the brake ramp',()=>{
  const j={phase:'running',duration:60,metres:900};
  const at=remaining=>railMotion({...j,remaining});
  assert.equal(at(60).speed,0);assert.equal(at(0).speed,0);
  assert.ok(at(57).load>at(54).load && at(57).speed<at(54).speed);
  assert.equal(at(25).speed,at(16).speed);
  assert.ok(at(2).brake>0 && at(2).speed<at(9).speed);
  const {c}=scenario(),{buffer,regions}=rollingStock(c);
  assert.equal(buffer.duration,7.5);
  assert.ok(buffer.getChannelData(0).every(s=>Math.abs(s)<1));
  for(const [start,len] of Object.values(regions)){
    const pcm=buffer.getChannelData(0).subarray(start*22050,(start+len)*22050);
    assert.ok(pcm.some(x=>Math.abs(x)>.03));
  }
});

test('platform sound follows the moving cars and sends one hiss per arrival and motor per door edge',()=>{
  const {world,j,visit,calls,loops}=scenario(),train=new TrainSound(world);
  train.pa.load=async()=>clip;
  train.update(visit);assert.equal(loops.size,0);
  j.remaining=4;train.update(visit);
  const far=railPosition(visit,0);
  assert.ok(far.gain>0 && far.gain<.7);
  j.remaining=.3;train.update(visit);
  assert.ok(railPosition(visit,0).pan>0 && railPosition(visit,Math.PI).pan<0);
  assert.ok(loops.get('brakes').gain>0);
  j.phase='dwell';j.remaining=j.duration=8;train.update(visit);
  j.remaining=6;j.doorsOpen=true;train.update(visit);
  j.aboard=true;visit.section='car';train.update(visit);
  train.update(null);train.update(visit);
  j.remaining=.6;j.doorsOpen=false;train.update(visit);train.update(visit);
  assert.deepEqual(calls.map(c=>c.id),['air','railDoor','railDoor']);
});

test('one complete call per window despite a pause and terminal hold, with no stale announcements',async()=>{
  const {world,c,j,calls}=scenario(),pa=new StationPA(world,async()=>clip);
  assert.equal(pa.update(j,{gain:0}),false);
  await settle();
  assert.equal(pa.recent.size,2);
  Object.assign(j,{phase:'dwell',duration:8,remaining:3.9});
  assert.equal(pa.update(j,listener),true);
  pa.silence();assert.equal(pa.update(j,listener),false);
  Object.assign(j,{phase:'running',duration:24,remaining:23.6,aboard:true});
  pa.update(j,listener);
  j.remaining=19;c.currentTime=5;
  for(let i=0;i<200;i++){pa.update(j,listener);c.currentTime+=.08;}
  Object.assign(j,{index:1,phase:'dwell',duration:8,remaining:7,platform:platforms['PATH-EXP']});
  pa.update(j,listener);await settle();
  for(let i=0;i<220;i++){pa.update(j,listener);c.currentTime+=.1;j.remaining=Math.max(1,j.remaining-.1);}
  assert.deepEqual(calls.map(q=>q.id),['pathDoors','PATH-EXP','pathTerminal']);
  assert.equal(calls[0].stop,true);
  Object.assign(j,{index:0,phase:'running',duration:48,remaining:.5});
  assert.equal(pa.update(j,listener),false);
  assert.equal(calls.length,3);
});

test('decoding is bounded and a failed bank load does not hammer the server',async()=>{
  const {world,c,j}=scenario();
  let count=0;
  const pa=new StationPA(world,async()=>{count++;if(count===1)throw Error('offline');return clip;});
  for(let i=0;i<120;i++){pa.update(j,listener);await settle();c.currentTime+=.1;}
  assert.equal(count,1);
  c.currentTime=46;
  for(const id of Object.keys(platforms).slice(0,17))await pa.warm(id);
  assert.equal(count,2);assert.equal(pa.recent.size,8);
});
