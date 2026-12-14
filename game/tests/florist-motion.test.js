import test from 'node:test';
import assert from 'node:assert/strict';
import {streetStance} from '../dist/street-stance.js';
import {carriedItems} from '../dist/carried-items.js';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {createHuman} from '../dist/human.js';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {limbFit} from '../dist/limb-fit.js';
const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));
const binary=name=>Uint8Array.from(read(name)).buffer;
const meta=JSON.parse(read('motion.json'));
const motion=writeMovements(createMotion(meta,new Int16Array(binary('motion.bin'))));
const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),
  binary('human/parts.bin'),meta,name=>binary('human/'+name+'.bin'));
import {planRoom} from '../dist/interiors.js';
import {populateShop} from '../dist/shop-life.js';
import {fitFlorist} from '../dist/florist-motion.js';
import {bouquet} from '../dist/bouquet.js';

function worker(side){
  const room=planRoom({x:8,z:4,tx:side,tz:0,nx:0,nz:1,skew:side*.263,width:7,
    place:{kind:'florist',name:side===1?'Dutch line':'Mahir Events',x:8,z:4}});
  const v={plan:room,actors:[],floor:7.251};
  populateShop(v);
  const actor=v.actors.find(t=>t.florist);
  const matrix=new Matrix4().makeRotationY(actor.heading).setPosition(actor.x,actor.y,actor.z);
  return {actor,work:actor.florist,matrix};
}

test('the grip stays on the stems, the pinch on the sleeve and the shoes on their planted marks',()=>{
  for(const height of [1.45,1.56,1.76,1.97,2.05]){
    const rig=human.build({height},{detail:'far'}).rig;
    for(const side of [-1,1]){
      const {work,matrix}=worker(side);
      const {geometry,material}=bouquet(work.kind);
      let lo=Infinity,hi=0,previous;
      for(let k=0;k<=72;k++){
        const time=work.period*k/72;
        const pose=fitPose(motion,rig,motion.sample('idle',time));
        const baseline=fitPose(motion,rig,motion.sample('idle',time));
        streetStance(rig,baseline,time,0,true);
        const planted=limbFit(rig,baseline);
        const {hold,pinch,point,rotation}=fitFlorist(rig,pose,work,matrix,time);
        const frame=limbFit(rig,pose);
        for(const name of ['foot_l','foot_r']){
          const i=rig.index.get(name);
          assert.ok(frame.frame(i).p.distanceTo(planted.frame(i).p)<.001);
        }
        assert.ok(hold.actual.distanceTo(hold.goal)<.001);
        assert.ok(pinch.actual.distanceTo(pinch.goal)<.001);
        if(previous)assert.ok(point.distanceTo(previous)<.04);
        previous=point;
        const pos=geometry.attributes.position,p=new Vector3();
        for(let j=0;j<pos.count;j++){
          p.fromBufferAttribute(pos,j).applyQuaternion(rotation).add(point);
          if(!(p.y>work.y))assert.fail('a stem or petal crossed the counter');
        }
        lo=Math.min(lo,point.y-work.y);
        hi=Math.max(hi,point.y-work.y);
      }
      assert.ok(hi-lo>.117);
      geometry.dispose();
      material.dispose();
    }
  }
});

test('both arrangements batch, disappear between frames and release their geometry',()=>{
  const items=carriedItems(2,false,true);
  let disposed=0;
  for(const kind of ['tulips','roses']){
    items.add(kind,new Vector3(1,2,3),0);
    const mesh=items.group.getObjectByName(kind);
    assert.equal(mesh.count,1);
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    mesh.geometry.addEventListener('dispose',()=>disposed++);
  }
  items.begin();
  assert.equal(items.group.getObjectByName('roses').count,0);
  items.dispose();
  assert.equal(disposed,2);
});
