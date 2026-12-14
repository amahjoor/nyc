import test from 'node:test';
import assert from 'node:assert/strict';
import {projectCloth} from '../dist/body-occlusion.js';
import {DataUtils} from '../dist/vendor/three.module.min.js';
import {writeSkinRow} from '../dist/human-crowd.js';
import {designOf} from '../dist/human-cast.js';
import {lookOf} from '../dist/human-looks.js';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {createHuman} from '../dist/human.js';
const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));
const binary=name=>Uint8Array.from(read(name)).buffer;
const meta=JSON.parse(read('motion.json'));
const motion=writeMovements(createMotion(meta,new Int16Array(binary('motion.bin'))));
const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),
  binary('human/parts.bin'),meta,name=>binary('human/'+name+'.bin'));


// Sample a 30 cm window around the pelvis with the game's own half-float
// matrices. This catches a triangle cutting across the waistband even when
// all three of its corners have enough room in the standing bind pose.
function waistDepth({rig},clip,time){
  const rows=new Uint16Array(12*rig.bones.length);
  const fitted=fitPose(motion,rig,motion.sample(clip,time,motion.newPose()));
  const world=[];
  writeSkinRow(rig,fitted,rig.bones.map((_,i)=>i),world,rows,0);
  const raw=Float32Array.from(rows,DataUtils.fromHalfFloat);
  const pelvis=world[rig.index.get('pelvis')],mm=1.76/rig.height*1000;
  return ({position:p,index,skinIndex,skinWeight},face)=>{
    const depth=new Float32Array(101*101).fill(-Infinity);
    const xy=new Float32Array(p.length);
    for(let i=0,j=0;i<p.length;i+=3,j+=4)for(let k=0;k<3;k++){
      let v=-pelvis.p[k];
      for(let w=j;w<j+4;w++){
        const t=skinIndex[w]*12+k*4;
        if(skinWeight[w])v+=skinWeight[w]*(raw[t]*p[i]+raw[t+1]*p[i+1]+raw[t+2]*p[i+2]+raw[t+3]);
      }
      xy[i+k]=k<2 ? v*mm/3+(k===0?50:37):v*mm*face;
    }
    projectCloth(index,xy,depth,101);
    return depth;
  };
}

const poses=[['idle',.23],['walk',.093],['walk',.606],['jog',.1],['sprint',.29],['sit',.09]];
const cycles=[['walk',1.333],['jog',.762],['sprint',.636]]
  .flatMap(([clip,seconds])=>Array.from({length:28},(_,k)=>[clip,seconds*k/28]));

async function checkFit(id,top,bottom,longTail=false){
  const d={...designOf(id,human),top,bottom};
  const {wear}=lookOf(d,human);
  await human.ready(wear);
  const body=human.build({...d,wear},{detail:'near'});
  const shirt=body.pieces.find(p=>p.id===top),legs=body.pieces.find(p=>p.id===bottom);
  for(const [clip,time] of longTail?cycles:poses){
    const project=waistDepth(body,clip,time);
    // The thighs are in front of the waist when seated. A vented coat
    // overlaps only at the back and can hang open at the lapels.
    for(const face of longTail || clip==='sit'?[-1]:[-1,1]){
      const upper=project(shirt,face),lower=project(legs,face);
      let worst=Infinity,count=0;
      for(let i=0;i<upper.length;i++){
        if(i%101<9 || i%101>91 || lower[i]<2 || upper[i]<2)continue;
        worst=Math.min(worst,upper[i]-lower[i]);
        count++;
      }
      assert.ok(count>350 && worst>(longTail?0:4),
        `${top} over ${bottom} in ${clip} at ${time}: ${worst} mm over ${count} samples`);
    }
  }
}

test('loose shirts from the original matched sets stay outside replacement trousers in motion',async()=>{
  await checkFit(1034,'female_casualsuit01-top','broadcloth-trousers');
  await checkFit(10,'female_casualsuit02-top','male_elegantsuit01-bottom');
  await checkFit(1017,'female_elegantsuit01-top','male_elegantsuit01-bottom');
  await checkFit(1081,'male_casualsuit02-top','broadcloth-trousers');
  await checkFit(1093,'female_casualsuit01-top','switchback-cargos');
});

test('the back of a long tee and jacket clears both moving hips',async()=>{
  await checkFit(81,'offset-long-tee','balloon-trousers',true);
  await checkFit(88,'chalkline-jacket','broadcloth-trousers',true);
});
