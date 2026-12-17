// Run with Node from game/. Uses the existing local voice model and ffmpeg.
// One clip per complete announcement, shared by platforms with the same name.
import {env,Tensor,InferenceSession} from '../dist/vendor/onnx/ort.wasm.min.mjs';
import {readFileSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {pronunciationFor} from '../dist/voice-pronunciation.js';
import {loadCmuDict} from '../dist/vendor/piper-g2p/src/en/index.js';
import {withPath} from '../dist/path-network.js';

const dict=await loadCmuDict();
// Local readings and names absent from the English dictionary. These
// entries are confined to this build process, never the NPC dictionaries.
for(const [word,sounds] of Object.entries({
  cortlandt:'K AO1 R T L AH0 N D T',houston:'HH AW1 S T AH0 N',nereid:'N IH1 R IY0 IH0 D',
  intervale:'IH1 N T ER0 V EY2 L',hostos:'AO1 S T OW0 S',siclen:'S IH1 K L AH0 N',
  woodlawn:'W UH1 D L AO2 N',mosholu:'M AA1 SH AH0 L UW2',
  eastchester:'IY1 S T CH EH2 S T ER0',dyre:'D AY1 ER0',baychester:'B EY1 CH EH2 S T ER0',
  buhre:'B Y UH1 R',zerega:'Z ER0 IY1 G AH0',parkchester:'P AA1 R K CH EH2 S T ER0',
  queensboro:'K W IY1 N Z B ER0 OW0',metrotech:'M EH1 T R OW0 T EH2 K',
  queensbridge:'K W IY1 N Z B R IH2 JH',sheepshead:'SH IY1 P S HH EH2 D',
  briarwood:'B R AY1 ER0 W UH2 D',ditmas:'D IH1 T M AH0 S',wyck:'W IH1 K',
  woodhaven:'W UH1 D HH EY2 V AH0 N',greenpoint:'G R IY1 N P OY2 N T',
  elderts:'EH1 L D ER0 T S',kosciuszko:'K AA2 S K IY0 AH1 S K OW0',
  bushwick:'B UH1 SH W IH2 K',canarsie:'K AH0 N AA1 R S IY0',
  utrecht:'Y UW1 T R EH0 K T',tottenville:'T AA1 T AH0 N V IH2 L',
  annadale:'AE1 N AH0 D EY2 L',eltingville:'EH1 L T IH0 NG V IH2 L',
  dorp:'D AO1 R P',dongan:'D AA1 NG G AH0 N',grasmere:'G R AE1 S M IH2 R',
  tompkinsville:'T AA1 M P K IH0 N Z V IH2 L',schermerhorn:'S K ER1 M ER0 HH AO2 R N',
  dekalb:'D AH0 K AE1 B',cooper:'K UW1 P ER0',throop:'T R UW1 P'
}))dict.set(word,sounds);
const short={Hts:'Heights',Pkwy:'Parkway',Sq:'Square',WTC:'World Trade Center',St:'Street',
  Av:'Avenue',Rd:'Road',Blvd:'Boulevard',Ctr:'Center',Pl:'Place',Sts:'Streets',Avs:'Avenues',
  Pk:'Park',Hwy:'Highway',NY:'New York',Tpke:'Turnpike',JFK:'J F K',NYU:'N Y U',Dr:'Drive',
  Ln:'Lane',Mt:'Mount',Wash:'Washington'};
function spoken(name){
  return name.replace(/\bSt (?=George|Lawrence|Mary)/g,'Saint ')
    .replace(/\b([EW]) (?=\d|Tremont)/g,(_,c)=>c==='E'?'East ':'West ')
    .replace(/N Conduit/g,'North Conduit')
    .replace(/(\d+)-(\d+)/g,'$1 and $2')
    .replace(/[/(-]/g,', ').replace(/\)/g,'')
    .replace(/\b[A-Za-z]+\b/g,word=>short[word]??word)
    .replace(/\b(\d+)\b/g,(_,n)=>n+((n%100>=11&&n%100<=13)?'th':({1:'st',2:'nd',3:'rd'}[n%10]||'th')));
}

env.wasm.numThreads=1;
env.logLevel='error';
env.wasm.wasmBinary=readFileSync('dist/vendor/onnx/ort-wasm-simd-threaded.wasm');
const dir='dist/assets/audio/';
const model=dir+'voices/libritts-r.onnx';
const session=await InferenceSession.create(new Uint8Array(readFileSync(model)),{executionProviders:['wasm']});
const integer=(v,d)=>new Tensor('int64',BigInt64Array.from(v,BigInt),d);
const rate=JSON.parse(readFileSync(model+'.json')).audio.sample_rate;
async function speak(text,speaker){
  const ids=await pronunciationFor(text,{});
  const result=await session.run({
    input:integer(ids,[1,ids.length]),input_lengths:integer([ids.length],[1]),
    scales:new Tensor('float32',Float32Array.of(.28,.99,.31),[3]),sid:integer([speaker],[1])
  });
  const pcm=result.output.data;
  let peak=0,first=0,last=pcm.length;
  for(const v of pcm)peak=Math.max(peak,Math.abs(v));
  if(!(peak>0))throw new Error('Invalid speech for '+text);
  while(first<last && Math.abs(pcm[first])<peak*.006)first++;
  while(last>first && Math.abs(pcm[last-1])<peak*.006)last--;
  first=Math.max(0,first-300);last=Math.min(pcm.length,last+660);
  for(let i=first;i<last;i++)pcm[i]*=.85/peak*Math.min(1,(i-first)/55,(last-i-1)/120);
  return pcm.slice(first,last);
}

const {platforms}=withPath(JSON.parse(readFileSync('dist/transit.json')));
const clips=new Map();
for(const [key,platform] of Object.entries(platforms)){
  const speaker=platform.path?530:12;
  const line=(platform.path?'Next stop, ':'The next stop is ')+spoken(platform.name)+'.';
  if(!clips.has(line))clips.set(line,{speaker,keys:[]});
  clips.get(line).keys.push(key);
}
for(const [key,line] of [
  ['doors','Please stand clear of the closing doors.'],
  ['terminal','Last stop. Please take all your belongings.'],
  ['pathDoors','Please stand clear of the doors.'],
  ['pathTerminal','Final stop. Please exit the train.']
])clips.set(line,{speaker:key.startsWith('path')?530:12,keys:[key]});
// Pack independent MP3s. The client can decode only the next call
// without allocating a full-city AudioBuffer on a phone.
const staging=mkdtempSync(join(tmpdir(),'nyc-station-'));
const src=join(staging,'station.f32'),out=join(staging,'station.mp3');
const chunks=[],regions={};
let offset=0,index=0;
for(const [text,{speaker,keys}] of clips){
  const samples=await speak(text,speaker);
  if(samples.length/rate>5.25 || samples.length/rate<.55)console.warn(text,samples.length/rate);
  writeFileSync(src,Buffer.from(samples.buffer));
  // Narrow the speaker bandwidth and add two short reflections from the car.
  execFileSync('ffmpeg',['-loglevel','error','-nostdin','-y','-f','f32le','-ar',String(rate),'-ac','1','-i',src,
    '-af','highpass=f=235,equalizer=f=1580:t=q:w=1.1:g=3,lowpass=f=4750,acompressor=threshold=0.09:ratio=3:attack=5:release=115:makeup=1.8,aecho=0.85:0.91:36|71:0.19|0.08',
    '-c:a','libmp3lame','-b:a','48k',out],{stdio:'inherit',timeout:15000});
  const bytes=readFileSync(out);
  for(const key of keys)regions[key]=[offset,bytes.length];
  chunks.push(bytes);offset+=bytes.length;
  if(++index%25===0)console.log(index,'of',clips.size,text);
}
await session.release();
unlinkSync(src);unlinkSync(out);rmdirSync(staging);
const metadata=Buffer.from(JSON.stringify(regions)),size=Buffer.alloc(4);
size.writeUInt32LE(metadata.length);
writeFileSync(dir+'stations.bin',Buffer.concat([size,metadata,...chunks]));
console.log(index,'complete announcements for',Object.keys(platforms).length,'platforms');
