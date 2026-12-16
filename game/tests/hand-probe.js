import {readFileSync} from 'node:fs';
import {Vector3} from '../dist/vendor/three.module.min.js';
import {qinv,qmul,qrot,restWorld} from '../dist/body.js';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {designOf} from '../dist/human-cast.js';
import {createHuman} from '../dist/human.js';
import {sheetSeats} from '../dist/seating.js';

const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));
const binary=name=>Uint8Array.from(read(name)).buffer;

export function handProbe(clip='seatChair',seat=sheetSeats[clip]){
  const meta=JSON.parse(read('motion.json'));
  const motion=writeMovements(createMotion(meta,new Int16Array(binary('motion.bin'))));
  const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),
    binary('human/parts.bin'),meta,name=>binary('human/'+name+'.bin'));
  return id=>{
    const {rig,pieces,marks}=human.build(designOf(id,human),{skinOnly:true});
    rig.iris=marks.iris;
    const skin=pieces[0],ids=[];
    for(let j=0;j<skin.position.length/3;j++){
      const name=rig.bones[skin.skinIndex[j*4]].name;
      if(/^(index|middle|pinky|thumb|ring|hand)_/.test(name))ids.push([j,name]);
    }
    // Skin the hand vertices with the same four bind weights as the GPU.
    return (time,transform,fit,visit,triangle)=>{
      const points=triangle?[]:null;
      const pose=fitPose(motion,rig,motion.sample(clip,time),{q:[],pelvis:[0,0,0]},seat);
      fit(rig,pose);
      const world=restWorld(rig.bones.map((bone,i)=>({...bone,t:i===motion.pelvis?pose.pelvis:bone.t,q:pose.q[i]})));
      const turns=world.map((b,j)=>qmul(b.q,qinv(rig.bind[j].q)));
      for(const [i,name] of ids){
        const p=new Vector3();
        const point=skin.position.subarray(i*3,i*3+3);
        for(let k=i*4;k<i*4+4;k++){
          const weight=skin.skinWeight[k];
          if(!weight)continue;
          const j=skin.skinIndex[k],bind=rig.bind[j],b=world[j];
          const local=point.map((v,a)=>v-bind.p[a]),off=qrot(turns[j],local);
          for(let a=0;a<3;a++)p.setComponent(a,p.getComponent(a)+weight*(b.p[a]+off[a]));
        }
        p.applyMatrix4(transform);
        if(triangle)points[i]=p.clone();
        visit(name,p,i);
      }
      if(triangle)for(let i=0;i<skin.index.length;i+=3){
        const a=points[skin.index[i]],b=points[skin.index[i+1]],c=points[skin.index[i+2]];
        if(a && b && c)triangle(a,b,c);
      }
    };
  };
}
