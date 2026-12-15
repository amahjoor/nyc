import test from 'node:test';
import assert from 'node:assert/strict';
import {handProbe} from './hand-probe.js';
import {fitCarryingArm,gripOffsetFor} from '../dist/body-motion.js';
import {limbFit} from '../dist/limb-fit.js';
import {fitDelivery} from '../dist/dining-motion.js';
import {servingGeometry,dishRadius} from '../dist/serving-models.js';
import {qrot} from '../dist/body.js';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';

test('the skinned carrying hand supports the well, slips out by the rim and clears the tabletop',()=>{
  const build=handProbe('idle'),y=.76;
  for(const [id,scale] of [[7001,1],[11017,1.05],[22072,.96],[83003,1.022]]){
    const sample=build(id),matrix=new Matrix4().makeScale(scale,scale,scale);
    for(const key of ['plate-kimbap','plate-pasta@0']){
      servingGeometry(key);
      const radius=dishRadius(key);
      for(let i=-1;i<=20;i++){
        let center,highest=-Infinity,rim=Infinity;
        sample(Math.max(0,i/20),matrix,(rig,pose)=>{
          fitCarryingArm(rig,pose,key);
          const chain=limbFit(rig,pose),hand=chain.frame(rig.index.get('hand_l'));
          const palm=hand.p.add(new Vector3(...qrot(hand.q,gripOffsetFor(rig,'tray')))).applyMatrix4(matrix);
          if(i<0){center=palm;return;}
          const foot=rig.index.get('foot_l'),ankle=chain.frame(foot).p;
          const delivery={x:0,y,z:.63,heading:1.56,duration:1};
          center=fitDelivery(rig,pose,{delivery,time:1-i/20},matrix,radius).point;
          if(!i)assert.ok(center.distanceTo(palm)<.0001,'no jump leaving the walk cycle');
          assert.ok(chain.frame(foot).p.distanceTo(ankle)<.001,'feet stay put as the knees bend');
        },(name,v)=>{
          if(!name.endsWith('_l'))return;
          assert.ok(v.y>=y-.002,'fingers stay above the table');
          const {x,z,y:dy}=v.sub(center),r=Math.hypot(x,z);
          if(r<radius*.61)highest=Math.max(highest,dy);
          rim=Math.min(rim,Math.hypot(r-radius,dy-.014));
        });
        assert.ok(highest<.003,'no finger protrudes through the well');
        if(i<=4)assert.ok(highest>-.006,'dish rides on palm');
        if(i===15)assert.ok(rim<.01,'last finger follows the edge at contact');
      }
    }
  }
});
