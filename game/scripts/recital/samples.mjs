// Bake one local sample bank for all the notes in the recital. See
// README.md for the upstream recordings and attribution.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {scores} from '../../dist/recital-scores.js';

const dir=process.argv[2];
if(!dir)throw Error('Pass the folder containing the Salamander MP3 samples');
const rate=32000,output=fileURLToPath(new URL('../../dist/assets/audio/',import.meta.url));
const lengths=new Map();
for(const piece of scores){
  for(const [at,,pitch,,,off] of [...piece.left,...piece.right]){
    const key=Math.round(pitch/3)*3;
    const playback=2**((pitch-key)/12);
    const tail=Math.ceil(((off-at)/1000+.851)*playback*10)/10;
    lengths.set(key,Math.max(lengths.get(key)||1.75,tail));
  }
}
const chunks=[],regions={};
let offset=0;
for(const [key,time] of [...lengths].sort(([a],[b])=>a-b)){
  const name=['C','Ds','Fs','A'][(key%12)/3]+(Math.floor(key/12)-1);
  const raw=execFileSync('ffmpeg',['-v','error','-i',join(dir,name+'.mp3'),'-t',String(time+.1),
    '-ar',String(rate),'-ac','1','-f','f32le','-'],{maxBuffer:4<<20});
  const wave=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4);
  let peak=0,power=0;
  for(let i=0;i<wave.length;i++){
    peak=Math.max(peak,Math.abs(wave[i]));
    if(i<rate*.4)power+=wave[i]*wave[i];
  }
  const begin=Math.max(0,wave.findIndex(v=>Math.abs(v)>peak*.1)-Math.round(.006*rate));
  const count=Math.round(time*rate);
  if(!(peak>0 && count+begin<=wave.length))throw Error('Truncated recording '+name);
  const rms=Math.sqrt(power/(rate*.4));
  const level=Math.min(.875/peak,.142/rms);
  const samples=Buffer.alloc(count*2);
  for(let i=0;i<count;i++){
    const fade=Math.min(1,i/(rate*.001),(count-i-1)/(rate*.236));
    samples.writeInt16LE(Math.round(wave[begin+i]*level*fade*32767),i*2);
  }
  chunks.push(samples);
  regions[key]=[offset/rate,time];
  offset+=count;
}
execFileSync('ffmpeg',['-y','-v','error','-f','s16le','-ar',String(rate),'-ac','1','-i','-','-compression_level','8',
  join(output,'recital.flac')],{input:Buffer.concat(chunks)});
writeFileSync(join(output,'recital.json'),JSON.stringify(regions,null,2)+'\n');
console.log(chunks.length+' grand piano recordings, '+offset/rate+' seconds');
