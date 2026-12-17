import test from 'node:test';
import assert from 'node:assert/strict';
import {carryBox,carryPizzaBox} from '../dist/box-motion.js';
import {fitTrial} from '../dist/trial-motion.js';
import {streetStance} from '../dist/street-stance.js';
import {handProbe} from './hand-probe.js';
import {shoeMarks} from '../dist/facility-visits.js';
import {checkFit} from '../dist/fitting-motion.js';
import {readFileSync} from 'node:fs';
import {createRig} from '../dist/body.js';
import {createMotion,fitPose,fitCarryingArm} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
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

test('a walking clerk braces both ends of the carton with the actual finger pads',()=>{
  const walk=handProbe('walk');
  for(const [id,scale] of [[3,1],[19,.93],[64,1.07],[23064,.965]]){
    const person=walk(id),matrix=new Matrix4().makeScale(scale,scale,scale);
    for(const t of [.035,.411,.785,1.125]){
      const gap={};
      let base,inverse;
      person(t,matrix,(rig,pose)=>{
        streetStance(rig,pose,t,1);
        const held=carryBox(rig,pose,scale);
        base=held.position.multiplyScalar(scale);
        inverse=held.rotation.invert();
        assert.equal(held.grip.length,2);
        for(const {actual,goal} of held.grip)assert.ok(actual.distanceTo(goal)<.001);
      },(name,p)=>{
        p.sub(base).applyQuaternion(inverse);
        const d=Math.max(-p.y,p.y-.141,Math.abs(p.x)-.1685,Math.abs(p.z)-.111);
        assert.ok(d>-.002,[id,t,name,d].join(' '));
        const digit=name.split('_')[0]+name.at(-1);
        gap[digit]=Math.min(gap[digit]??Infinity,d);
      });
      for(const finger of ['index','pinky','thumb'])for(const side of ['l','r']){
        assert.ok(gap[finger+side]<.002,[id,t,finger,side,gap[finger+side]].join(' '));
      }
    }
  }
});

test('both hands support a level pizza box on the walk home and during pickup',()=>{
  const walk=handProbe('walk');
  for(const [id,scale] of [[3,1],[19,.93],[64,1.07],[23064,.965]]){
    const person=walk(id),matrix=new Matrix4().makeScale(scale,scale,scale);
    for(const reach of [0,1])for(const t of [.06,.45,.82,1.17]){
      let base,inverse;
      const gap={};
      person(t,matrix,(rig,pose)=>{
        streetStance(rig,pose,t,1);
        const held=carryPizzaBox(rig,pose,scale,{reach});
        base=held.position.multiplyScalar(scale);
        inverse=held.rotation.invert();
        assert.equal(held.grip.length,2);
        for(const {actual,goal} of held.grip)assert.ok(actual.distanceTo(goal)<.002,[id,t,actual.distanceTo(goal)].join(' '));
      },(name,p)=>{
        p.sub(base).applyQuaternion(inverse);
        const d=Math.max(-p.y,p.y-.055,Math.abs(p.x)-.23,Math.abs(p.z)-.225);
        assert.ok(d>-.002,[id,t,name,d].join(' '));
        const digit=name.split('_')[0]+name.at(-1);
        gap[digit]=Math.min(gap[digit]??Infinity,d);
      });
      for(const finger of ['index','pinky','thumb'])for(const side of ['l','r']){
        assert.ok(gap[finger+side]<.002,[id,t,finger,side,gap[finger+side]].join(' '));
      }
    }
  }
});

test('the thumb clears the end before the palm slides beneath a fitting or an offer',()=>{
  const person=handProbe('idle')(3);
  const actor={x:0,y:0,z:0,heading:0,look:{height:1.756}};
  const partner={...actor,z:.78,heading:Math.PI,look:{height:1.74}};
  const fitting={...shoeMarks({...partner,x:-.23,z:1.002},actor),seconds:3.915};
  const demo={seconds:1.374,model:'shoebox',offer:true,partner};
  const matrix=new Matrix4();
  for(const bench of [true,false]){
    const task=bench?{actor,fitting}:{actor,demo};
    for(let i=0;i<=26;i++){
      const t=i*.04;
      actor.time=t;
      task.time=(bench?fitting:demo).seconds-t;
      let position,inverse;
      person(t,matrix,(rig,pose)=>{
        fitCarryingArm(rig,pose,'shoebox',0);
        const held=bench?checkFit(rig,pose,task,actor,matrix):fitTrial(rig,pose,task,1,actor,matrix);
        position=held.position;inverse=held.rotation.invert();
      },(name,p)=>{
        p.sub(position).applyQuaternion(inverse);
        const d=Math.max(-p.y,p.y-.141,Math.abs(p.x)-.1685,Math.abs(p.z)-.111);
        assert.ok(d>-.003,[bench,t,name,d].join(' '));
      });
    }
  }
});

test('a short customer and a tall cook agree on the centre and height of a single box',()=>{
  const idle=handProbe('idle'),angle=.62,sin=Math.sin(angle),cos=Math.cos(angle);
  const target={x:9.8,y:1.12,z:12,angle};
  for(const [id,scale,receive] of [[3,1.04,false],[19,.93,true]]){
    const dir=receive?-1:1;
    const actor={x:target.x-.48*dir*sin,z:target.z-.48*dir*cos,y:0,heading:angle+(receive?Math.PI:0)};
    const world=new Matrix4().makeRotationY(actor.heading).scale(new Vector3(scale,scale,scale));
    world.setPosition(actor.x,0,actor.z);
    idle(id)(.2,world,(rig,pose)=>{
      const {position,rotation,grip}=carryPizzaBox(rig,pose,scale,{target,reach:1,receive},actor);
      assert.ok(position.applyMatrix4(world).distanceTo(target)<.0001);
      assert.ok(Math.abs(rotation.w)>.999);
      for(const {actual,goal} of grip)assert.ok(actual.distanceTo(goal)<.002);
    },()=>{});
  }
});
