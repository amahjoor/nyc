import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,Matrix4} from '../dist/vendor/three.module.min.js';
import {recoverBoard} from '../dist/skate-physics.js';
import {fitBoardRecovery} from '../dist/skate-recovery.js';
import {handProbe} from './hand-probe.js';
import {limbFit} from '../dist/limb-fit.js';
import {steeringGrip} from '../dist/hand-poses.js';
import {qrot} from '../dist/body.js';

test('reach the deck on the ground and keep the selected edge in the same hand when turning',()=>{
  const probe=handProbe('idle');
  for(const id of [1,8,15,36,68]){
    const sample=probe(id);
    for(const side of [-1,1])for(const angle of [-1,.66])for(const flipped of [false,true]){
      const p={x:0,y:0,z:0,angle:0,mode:'walk',speed:0,grounded:true};
      const b={settled:true,x:.334*side,y:flipped?.043:.096,z:.571,roll:flipped?Math.PI:0,pitch:0,angle};
      const sim={player:p,looseBoard:b,_contact(){},_nearCar(){},_say(){}};
      recoverBoard(sim,.01);recoverBoard(sim,b.pickup.delay);
      assert.ok(b.pickup.held && b.pickup.side===side);
      const deck=new Group(),hand=side>0?'l':'r';
      for(const t of [0,.103,.328,.69,1.106]){
        b.pickup.t=b.pickup.delay+t;p.x=1.39*t;p.z=.753*t;p.angle=t*2;
        sample(0,new Matrix4(),(rig,pose)=>{
          fitBoardRecovery(rig,pose,p,b,deck);
          const h=limbFit(rig,pose).frame(rig.index.get('hand_'+hand));
          const point=h.p.add(new Vector3(...qrot(h.q,steeringGrip(rig,hand).offset)))
            .applyAxisAngle(new Vector3(0,1,0),p.angle).add(p);
          const edge=new Vector3(b.pickup.across,.002,b.pickup.along).applyQuaternion(deck.quaternion).add(deck.position);
          assert.ok(point.distanceTo(edge)<.001);
          if(t===0)assert.ok(deck.position.distanceTo(b)<.042,'contact before lifting');
        },()=>{});
      }
    }
  }
});
