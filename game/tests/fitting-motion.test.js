import test from 'node:test';
import assert from 'node:assert/strict';
import {shoeMarks} from '../dist/facility-visits.js';
import {checkFit} from '../dist/fitting-motion.js';
import {readFileSync} from 'node:fs';
import {createRig} from '../dist/body.js';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {Matrix4} from '../dist/vendor/three.module.min.js';
import {limbFit} from '../dist/limb-fit.js';
import {sheetSeats} from '../dist/seating.js';
const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
const file=readFileSync(new URL('../dist/motion.bin',import.meta.url));
const motion=writeMovements(createMotion(meta,new Int16Array(file.buffer,file.byteOffset,file.byteLength/2)));

test('the fitting follows the offered foot while the other foot and both clerk heels stay planted',()=>{
  for(const height of [1.53,1.75,1.93])for(const lateral of [-.578,0,.578]){
    const yaw=2.064,s=Math.sin(yaw),c=Math.cos(yaw);
    const person={x:35,y:1.84,z:-75,heading:yaw,look:{height:3.46-height}};
    const length=lateral?.805:1.089;
    const clerk={x:person.x+lateral*c+s*length,y:person.y,z:person.z-lateral*s+c*length,look:{height}};
    const fitting={...shoeMarks(person,clerk),seconds:3.915};
    const task={fitting,actor:clerk};
    clerk.heading=Math.atan2(fitting.toe.x-clerk.x,fitting.toe.z-clerk.z);
    for(const actor of [clerk,person]){
      const guest=actor===person,clip=guest?'seatBench':'idle';
      const rig=createRig(meta,{height:actor.look.height,weight:.5,sex:.5});
      const matrix=new Matrix4().makeRotationY(actor.heading).setPosition(actor.x,actor.y+(guest?.451:0),actor.z);
      const rest=new Map();
      let last;
      for(let i=0;i<=60;i++){
        actor.time=fitting.seconds*i/60;
        task.time=fitting.seconds-actor.time;
        const pose=fitPose(motion,rig,motion.sample(clip,actor.time),undefined,sheetSeats[clip],guest?null:'shoebox');
        const {touch,position,ankle,foot,toe}=checkFit(rig,pose,task,actor,matrix);
        const point=guest?foot:position;
        assert.ok(point.toArray().every(Number.isFinite));
        if(last)assert.ok(point.distanceTo(last)<.091);
        last=point;
        const chain=limbFit(rig,pose);
        for(const side of guest?[fitting.side>0?'r':'l']:['r','l']){
          const p=chain.frame(rig.index.get('foot_'+side)).p;
          if(!i)rest.set(side,p);
          assert.ok(p.distanceTo(rest.get(side))<.002);
        }
        if(i<24 || i>36)continue;
        if(guest)assert.ok(foot.distanceTo(ankle)<.002);
        else{
          assert.ok(touch.actual.distanceTo(toe)<.002);
          for(const side of ['r','l']){
            const knee=chain.frame(rig.index.get('calf_'+side)).p;
            const hand=chain.frame(rig.index.get('hand_r')).p;
            assert.ok(hand.distanceTo(knee)>.116);
          }
        }
      }
    }
  }
});
