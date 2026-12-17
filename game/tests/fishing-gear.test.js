import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {createRig} from '../dist/body.js';
import {createFishingGear} from '../dist/fishing-gear.js';
import {fishingCamera} from '../dist/fishing-view.js';
import {Group,Matrix4,PerspectiveCamera,Vector3} from '../dist/vendor/three.module.min.js';
import {SPECIES} from '../dist/fishing.js';

const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
const bytes=readFileSync(new URL('../dist/motion.bin',import.meta.url));
const m=createMotion(meta,new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2));
const origin={x:127,y:2.5,z:1758.42},angle=-.74;
const poseMatrix=new Matrix4().makeRotationY(angle).setPosition(origin.x,origin.y,origin.z);
const tackle=createFishingGear(new Group());
const r={origin,angle,site:{level:0},lane:true,fish:{species:SPECIES[7],length:76},
  crank:0,lean:0,tension:0,age:.37,charge:.78,
  target:{x:120,y:0,z:1765.5,distance:12},float:{x:120,y:.05,z:1765.5},line:12,hoistFrom:{x:126,y:0,z:1759.4}};
function exercise(height,stage){
  const rig=createRig(meta,{height});rig.bind=rig.world;
  const error=[0,0];
  for(let i=0;i<26;i++){
    const t=i/20;
    const pose=fitPose(m,rig,m.sample('idle',t));
    r.stage=stage;r.age=t;r.crank=t*9;
    r.lean=stage==='fight'?Math.sin(t*6):0;
    r.tension=stage==='fight'?.82:0;
    tackle.update(r,t,height);
    const {rightFit,leftFit}=tackle.fit(rig,pose,poseMatrix);
    [rightFit,leftFit].forEach(({goal,actual},j)=>error[j]=Math.max(error[j],goal.distanceTo(actual)));
  }
  return error;
}
const stages=['ready','power','cast','wait','fight','lift','landed','release'];

test('a rotating crank, cork grip and leader stay within reach throughout each rod action',()=>{
  for(const height of [1.52,1.65,1.76,1.96,2.02])for(const stage of stages){
    const [rod,crank]=exercise(height,stage);
    assert.ok(rod<.001 && crank<.001,height+' '+stage+' '+rod+' '+crank);
  }
});

test('the float stays framed and the camera follows all eight articulated catches',()=>{
  const camera=new PerspectiveCamera(54,16/9,.03,1400);
  const inView=(at)=>{
    fishingCamera(camera,r,.19,0,1/60);
    camera.updateMatrixWorld(true);
    const v=new Vector3(at.x,at.y,at.z).project(camera);
    assert.ok(Math.abs(v.x)<1 && Math.abs(v.y)<1 && Math.abs(v.z)<1);
  };
  r.stage='wait';tackle.update(r,1);inView(r.float);
  r.stage='landed';
  for(const species of SPECIES){
    r.fish={species,length:species.high};
    tackle.update(r,1);
    const model=tackle.root.getObjectByName(species.name);
    assert.ok(model?.visible);
    inView(model.getWorldPosition(new Vector3()));
    const tail=model.getObjectByName('Tail'),q=tail.quaternion.clone();
    tackle.update(r,1.166);
    assert.ok(q.angleTo(tail.quaternion)>.04);
    const count=tackle.root.children.length;
    tackle.update(r,1.2);assert.equal(tackle.root.children.length,count);
  }
  tackle.update(null,2);
  assert.equal(tackle.root.visible,false);
});
