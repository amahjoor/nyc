import test from 'node:test';
import assert from 'node:assert/strict';
import {Bone,Group,Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {updateRestraints,disposeRestraints} from '../dist/restraints.js';

test('wrist bands follow both arms through a turn and hide during release',()=>{
  const mesh=new Group(),bones=[],index=new Map(),body={mesh,bones,rig:{index}};
  mesh.position.set(121,8,37);mesh.rotation.y=.785;
  updateRestraints(body,false);
  assert.equal(mesh.children.length,0);
  for(const hand of ['l','r']){
    for(const joint of ['hand','lowerarm']){
      index.set(joint+'_'+hand,bones.length);
      const bone=new Bone();
      bone.position.set(hand==='l' ? .09:-.09,1,joint==='hand'?-.24:-.016);
      bones.push(bone);mesh.add(bone);
    }
  }
  updateRestraints(body,true);
  const cuffs=body.restraints;
  assert.ok(cuffs.visible);
  assert.equal(cuffs.count,7);
  for(const a of [-2.9,0,1.54]){
    mesh.rotation.y=a;
    bones[0].position.y=1+.02*a;
    updateRestraints(body,true);
    for(const i of [0,1]){
      const m=new Matrix4();
      cuffs.getMatrixAt(i,m);
      const at=cuffs.localToWorld(new Vector3().setFromMatrixPosition(m));
      assert.ok(Math.abs(bones[i*2].getWorldPosition(new Vector3()).distanceTo(at)-.024)<1e-5);
    }
  }
  bones[0].position.y+=.45;
  updateRestraints(body,true);
  assert.ok(!cuffs.visible);
  disposeRestraints(body);
  assert.ok(!body.restraints && !cuffs.parent);
});
