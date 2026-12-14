import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {qinv,qmul,qrot,restWorld} from '../dist/body.js';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {designOf} from '../dist/human-cast.js';
import {createHuman} from '../dist/human.js';
import {STOCK} from '../dist/reading-props.js';
import {fitReader,bookLeaf} from '../dist/reading-motion.js';
import {sheetSeats} from '../dist/seating.js';

const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));
const binary=name=>Uint8Array.from(read(name)).buffer;

test('skinned hands clear the pages and the index pad follows the turning leaf',()=>{
  const meta=JSON.parse(read('motion.json'));
  const motion=writeMovements(createMotion(meta,new Int16Array(binary('motion.bin'))));
  const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),
    binary('human/parts.bin'),meta,name=>binary('human/'+name+'.bin'));
  const book=new Vector3(0,.779,.566);
  for(const [id,size] of [[83003,1.034],[22072,.95],[7019,1],[1,1.055]]){
    const {rig,pieces}=human.build(designOf(id,human),{skinOnly:true});
    const transform=new Matrix4().makeScale(size,size,size).setPosition(0,.455,0);
    const skin=pieces[0],ids=[];
    for(let j=0;j<skin.position.length/3;j++){
      const name=rig.bones[skin.skinIndex[j*4]].name;
      if(/^(index|middle|pinky|thumb|ring|hand)_/.test(name))ids.push([j,name]);
    }
    for(let step=0;step<=65;step++){
      const time=step>56?2.8+(step-57)*.871:step/20;
      const pose=fitPose(motion,rig,motion.sample('seatChair',time),{q:[],pelvis:[0,0,0]},sheetSeats.seatChair);
      const {beat}=fitReader(rig,pose,{...book,period:10,clock:0},transform,time);
      const tip=bookLeaf(beat);
      const world=restWorld(rig.bones.map((bone,i)=>({...bone,t:i===motion.pelvis?pose.pelvis:bone.t,q:pose.q[i]})));
      const clearance={l:Infinity,r:Infinity};
      let distance=Infinity;
      for(const [i,name] of ids){
        const p=new Vector3();
        const point=skin.position.subarray(i*3,i*3+3);
        for(let k=i*4;k<i*4+4;k++){
          const weight=skin.skinWeight[k];
          if(!weight)continue;
          const j=skin.skinIndex[k],bind=rig.bind[j],b=world[j];
          const local=point.map((v,a)=>v-bind.p[a]),off=qrot(qmul(b.q,qinv(bind.q)),local);
          for(let a=0;a<3;a++)p.setComponent(a,p.getComponent(a)+weight*(b.p[a]+off[a]));
        }
        const {x,y,z}=p.applyMatrix4(transform).sub(book),side=name.at(-1);
        if(Math.abs(z)>.112)continue;
        if(Math.abs(x)<.164)clearance[side]=Math.min(clearance[side],y-STOCK);
        if(name.startsWith('index')&&side==='r')distance=Math.min(distance,Math.hypot(x-tip.x,y-tip.y));
      }
      const label=id+' at '+time;
      for(const gap of Object.values(clearance)){
        assert.ok(gap>-.004,label+' through paper '+gap);
        if(time>2.8)assert.ok(gap<.009,label+' above paper '+gap);
      }
      if(time>=.64&&time<=1.83)assert.ok(distance<.006,label+' misses edge '+distance);
    }
  }
});
