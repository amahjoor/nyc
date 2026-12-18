import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRig} from '../dist/body.js';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {limbFit} from '../dist/limb-fit.js';
import {Matrix4, Vector3} from '../dist/vendor/three.module.min.js';
import {pugPitch} from '../dist/pug-booth.js';
import {fitPetHand} from '../dist/pug-stroke.js';
const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url),'utf8'));
const buf=readFileSync(new URL('../dist/motion.bin',import.meta.url));
const motion=createMotion(meta,new Int16Array(buf.buffer,buf.byteOffset,buf.byteLength/2));
const booth=pugPitch();

test('the right knuckles track an animated pug at adult heights without shifting either foot',()=>{
  for(const height of [1.5,1.65,1.76,1.91,2]){
    const rig=createRig(meta,{height});
    for(const snap of [false,true]){
      const matrix=new Matrix4().makeRotationY(Math.PI-(snap?.065:.027)).setPosition(.822,0,.886);
      const visit={weight:1,start:0,snap};
      for(let t=.6;t<3.64;t+=.091){
        booth.dog.animate(t,snap?.748:-.22,1,.9);
        const crown=booth.dog.crown(new Vector3());
        const pose=fitPose(motion,rig,motion.sample('idle',t));
        const joint=key=>limbFit(rig,pose).frame(rig.index.get(key)).p.applyMatrix4(matrix);
        const left=joint('foot_l'),right=joint('foot_r');
        fitPetHand(rig,pose,matrix,crown,visit,t);
        const hand=joint('middle_01_r');
        assert.ok(hand.distanceTo(crown)<.073,'within the crown');
        assert.ok(hand.y-crown.y>.001 && hand.y-crown.y<.041,'palm rests above the head');
        assert.ok(left.equals(joint('foot_l')) && right.equals(joint('foot_r')));
      }
    }
  }
});
