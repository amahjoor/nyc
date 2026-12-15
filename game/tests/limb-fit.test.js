import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from '../dist/vendor/three.module.min.js';
import {createRig,qaxis,qmul} from '../dist/body.js';
import {limbFit} from '../dist/limb-fit.js';

test('a second hand solve keeps earlier frames intact and picks up a change of posture',()=>{
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const rig=createRig(meta,{arms:-.47,torso:.8});
  const id=name=>rig.index.get(name),pose={pelvis:[0,1,0],q:rig.bones.map(b=>b.q.slice())};
  const torso=id('spine_03'),a=id('upperarm_r'),b=id('lowerarm_r'),c=id('hand_r');
  const chain=limbFit(rig,pose),before=chain.frame(c);
  const p=before.p.clone(),q=before.q.slice();
  for(const theta of [.1,.53,-.4,-.09]){
    pose.q[torso]=qmul(rig.bones[torso].q,qaxis([0,1,0],theta));
    const shoulder=chain.frame(a).p;
    const target=shoulder.clone().add(new Vector3(-.16,-.31,.21));
    chain.solve(a,b,c,target,q,new Vector3(-.7,-1,-.5));
    chain.pronate(b,c);
    const wrist=chain.frame(c);
    assert.ok(wrist.p.distanceTo(target)<1e-6);
    assert.ok(Math.abs(Math.hypot(...wrist.q)-1)<1e-7);
    assert.ok(Math.abs(wrist.q.reduce((v,x,i)=>v+x*q[i],0))>1-1e-6);
    assert.deepEqual(before.p,p);assert.deepEqual(before.q,q);
  }
});
