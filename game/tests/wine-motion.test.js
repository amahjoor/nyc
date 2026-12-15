import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {createRig} from '../dist/body.js';
import {writeMovements} from '../dist/body-moves.js';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {fitWineService,pourBeat} from '../dist/wine-motion.js';
import {prepTool} from '../dist/prep-tools.js';
import {wineLine} from '../dist/stemware.js';

const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
const data=readFileSync(new URL('../dist/motion.bin',import.meta.url));
const moves=writeMovements(createMotion(meta,new Int16Array(data.buffer,data.byteOffset,data.byteLength/2)));

test('the server keeps the bottle over the glass, with no flow before tipping or after straightening',()=>{
  for(const height of [1.56,1.76,1.945])for(const scale of [.97,1.038])for(const [distance,h] of [[.593,.753],[.702,.75],[.739,1.04]]){
    const rig=createRig(meta,{height}),white=h>1;
    const matrix=new Matrix4().makeRotationY(height*3).scale(new Vector3(scale,scale,scale)).setPosition(337,8.71,-513);
    const target=new Vector3(.009,h,distance).divideScalar(scale).applyMatrix4(matrix);
    const wine={target,phase:'pour',duration:3.68,white};
    let last,amount=0,count=0;
    for(let i=0;i<=80;i++){
      const task={time:wine.duration*(1-i/80),wine};
      const list=[],pose=fitPose(moves,rig,moves.sample('idle',i*.03));
      const {lip,point}=fitWineService(rig,pose,task,matrix,{add(...args){list.push(args);}});
      assert.equal(list[0][0],white?'prepChardonnay':'prepClaret');
      assert.ok(Math.abs(point.distanceTo(lip)-.18)<.0001);
      if(last)assert.ok(last.distanceTo(lip)<.079,'no jump during the reach');
      last=lip;
      const beat=pourBeat(task);
      assert.ok(beat.amount>=amount);
      amount=beat.amount;
      if(!beat.flow){assert.equal(list.length,1);continue;}
      count++;
      const [tool,mid,,rotation,,size]=list[1];
      assert.equal(tool,white?'prepWhiteFlow':'prepWineFlow');
      assert.ok(beat.tip>.86);
      const v=new Vector3(0,size.y/2,0).applyQuaternion(rotation);
      const end=mid.clone().add(v),start=mid.clone().sub(v);
      assert.ok(start.distanceTo(lip)<.0001);
      assert.ok(end.distanceTo(target.clone().add(new Vector3(0,wineLine(amount),0)))<.0001);
      const rim=end.clone().lerp(start,(target.y+.16-end.y)/(start.y-end.y));
      assert.ok(Math.hypot(rim.x-target.x,rim.z-target.z)<.029,'stream inside the rim');
    }
    assert.ok(count>25);
    assert.equal(amount,1);
  }
});

test('the held bottles have a foot, shoulder, label and open neck at the fitted point',()=>{
  for(const id of ['prepClaret','prepChardonnay']){
    const parts=prepTool(id);
    assert.ok(parts.length>3);
    let y=0;
    for(const [g] of parts){
      g.computeBoundingBox();
      y=Math.max(y,g.boundingBox.max.y);
      assert.ok(g.attributes.position.array.every(Number.isFinite));
      g.dispose();
    }
    assert.ok(Math.abs(y-.18)<.00001);
  }
});
