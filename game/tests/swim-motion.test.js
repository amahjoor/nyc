import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMotion} from '../dist/body-motion.js';import {restWorld,qrot,qaxis}from'../dist/body.js';import {writeMovements}from '../dist/body-moves.js';
const motion=writeMovements(createMotion(JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url))),new Int16Array(Uint8Array.from(readFileSync(new URL('../dist/motion.bin',import.meta.url))).buffer)));
function joints(clip,phase,lean=1.25){
 const pose=motion.sample(clip,phase);
 const bones=motion.bones.map((bone,i)=>({...bone,p:motion.pelvis===i?pose.pelvis:bone.p,q:Array.from(pose.q.subarray(i*4,i*4+4))}));
 const world=restWorld(bones);
 return name=>{
 const {p}=world[motion.index.get(name)];return qrot(qaxis([1,0,0],lean),[p[0],p[1]-1.45,p[2]]).map(n=>+n.toFixed(2))
 };
}

test('the hands alternate recovery above the surface and a submerged pull on both sides',()=>{
  for(const [side,start] of [['l',0],['r',.74]]){
    const hand='hand_'+side;
    const at=phase=>joints('swim',start+phase)(hand);
    assert.ok(at(0)[2]>.45);
    assert.ok(at(.37)[1]<-.2);
    assert.ok(at(.74)[2]<-.38);
    assert.ok(at(1.11)[1]>.16);
    assert.ok(Math.abs(at(1.11)[0])>.25);
  }
});
test('the dive pose streams both arms forward before drawing up the knees',()=>{
  const glide=joints('diveStroke',.18,1.4),catching=joints('diveStroke',1,1.4);
  for(const side of ['l','r']){
    assert.ok(glide('hand_'+side)[2]>.4);
    assert.ok(catching('hand_'+side)[2]<.22);
    assert.ok(catching('foot_'+side)[2]>glide('foot_'+side)[2]+.16);
  }
});
