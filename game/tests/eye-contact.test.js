import test from 'node:test';
import assert from 'node:assert/strict';
import {DataUtils,Euler,Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {followEyes} from '../dist/eye-contact.js';
import {createReaderAttention} from '../dist/reader-attention.js';

test('live and sampled speaking poses compensate the shoulder roll and nod at the eyes',()=>{
  const iris=[.031,1.672,.123],look=new Vector3(.171,.117,1);
  const data=new Uint16Array(88);
  const start=new Matrix4().makeRotationFromEuler(new Euler(-.17,.58,.18,'YXZ')).setPosition(.024,-.786,.097);
  const end=new Matrix4().makeRotationFromEuler(new Euler(-.124,.551,.16,'YXZ')).setPosition(.033,-.798,.117);
  const pack=(matrix,k)=>{
    for(let row=0;row<3;row++)for(let col=0;col<4;col++){
      data[k+4*row+col]=DataUtils.toHalfFloat(matrix.elements[4*col+row]);
    }
  };
  pack(start,12);pack(end,64);
  for(const [a,b,w] of [[12,12,0],[12,64,.14],[12,64,.67],[64,64,0]]){
    for(const scale of [.92,1.09]){
      const point=new Vector3(0,iris[1],iris[2]).addScaledVector(look,1.04);
      const at=point.clone().applyMatrix4(a===64?end:start);
      if(b!==a)at.lerp(point.applyMatrix4(end),w);
      const gaze={};
      followEyes(gaze,at.multiplyScalar(scale).toArray(),scale,iris,data,a,b,w);
      assert.ok(Math.abs(gaze.eyeYaw-look.x)<.002);
      assert.ok(Math.abs(gaze.eyePitch-look.y)<.002);
    }
  }
});

test('an answer follows the player at the table and leaves other conversations alone',()=>{
  const player={x:.2,y:5,z:1.05},guest={talkingTo:player};
  const readers=createReaderAttention(()=>({x:.142,y:6.7,z:.912}));
  readers.begin(player,0);
  assert.equal(readers.listener({talkingTo:{}},0,5.73,0,0),undefined);
  const [side,above,ahead]=readers.listener(guest,0,5.73,0,Math.PI/2);
  assert.ok(Math.abs(side+.912)<1e-5 && Math.abs(above-.97)<1e-5 && Math.abs(ahead-.142)<1e-5);
});
