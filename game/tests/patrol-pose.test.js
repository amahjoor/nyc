import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {fitPatrol,patrolCarbine,placePatrol} from '../dist/patrol-pose.js';
import {limbFit} from '../dist/limb-fit.js';
import {handProbe} from './hand-probe.js';
import {nearestShotActor} from '../dist/weapon-aim.js';

test('a specialist lowers onto one knee with a planted lead foot, a supported weapon and level sights',()=>{
  const aim=handProbe('aim'),mesh=new Group(),gun=patrolCarbine({mesh});
  assert.equal(gun.children.length,1);
  assert.ok(gun.children[0].geometry.attributes.position.count>700);
  const target={x:1,y:1.12,z:11};
  for(const id of [3,19,64,23064]){
    const actor={x:0,y:0,z:0,angle:0,ready:1};
    const sample=aim(id);
    let foot,eye;
    for(const k of [0,.17,.45,.68,.94,1]){
      actor.kneel=k;
      sample(.33,new Matrix4(),(rig,pose)=>{
        const {left,right}=fitPatrol(rig,pose,gun,actor,target,1);
        const at=name=>limbFit(rig,pose).frame(rig.index.get(name)).p;
        for(const h of [left,right])assert.ok(h.actual.distanceTo(h.goal)<.004,id+' lost a grip');
        foot??=at('foot_l');eye??=at('Head');
        assert.ok(foot.distanceTo(at('foot_l'))<.002);
        const bore=new Vector3(0,0,1).applyQuaternion(gun.quaternion);
        assert.ok(bore.dot(new Vector3(target.x,target.y,target.z).sub(gun.position).normalize())>.996);
        assert.ok(at('calf_r').y>.038*rig.scale);
        if(k===1){
          assert.ok(at('calf_r').y<.131*rig.scale);
          assert.ok(at('calf_l').y>.27*rig.scale);
          assert.ok(eye.y-at('Head').y>.36*rig.scale);
        }
      },()=>{});
    }
  }
});

test('the fallback contact volume drops with a lowered officer',()=>{
  const actor={x:0,y:0,z:4,angle:0,height:1.76},ray={x:0,y:0,z:1};
  const cast=y=>nearestShotActor({x:0,y,z:0},ray,7,[],[actor]);
  assert.equal(cast(1.6).zone,'head');
  actor.kneel=1;
  assert.ok(!cast(1.6));
  assert.equal(cast(1.2).zone,'head');
});

test('after leaving a tilted reverse-facing car the sights track a moving target at different heights',()=>{
  const sample=handProbe('aim')(3),mesh=new Group(),gun=patrolCarbine({mesh});
  for(const angle of [Math.PI-.57,-2.85,Math.PI*2+.6,-1.78,1.2]){
    for(const [yaw,rise,kneel] of [[-.28,1,0],[.31,-1.2,.48],[-.20,1.4,1],[.12,0,1]]){
      const actor={x:145,y:7.36,z:-81,angle,ready:1,kneel};
      const target=new Vector3(actor.x+6*Math.sin(angle+yaw),actor.y+1.1+rise,actor.z+6*Math.cos(angle+yaw));
      mesh.rotation.set(.055,angle,-.04,'XYZ');
      mesh.quaternion.normalize();
      placePatrol(mesh,actor);
      sample(.33,new Matrix4(),(rig,pose)=>{
        fitPatrol(rig,pose,gun,actor,target,2);
        const tip=gun.localToWorld(new Vector3(0,0,.53)),axis=gun.getWorldDirection(new Vector3());
        assert.ok(target.clone().sub(tip).normalize().dot(axis)>.999999);
        assert.ok(new Vector3(0,1,0).applyQuaternion(mesh.quaternion).y>.999999);
      },()=>{});
    }
  }
});
