import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {createRig} from '../dist/body.js';
import {limbFit} from '../dist/limb-fit.js';
import {fitStreetPhone} from '../dist/street-phone.js';
import {createHandset,drawPreview,placeHandset} from '../dist/phone-preview.js';
import {pages,phonePage,validPhone} from '../dist/phone-pages.js';
import {Vector3,Quaternion} from '../dist/vendor/three.module.min.js';

test('the same bone attachment follows the grip on seated and standing characters',()=>{
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const bytes=readFileSync(new URL('../dist/motion.bin',import.meta.url));
  const motion=createMotion(meta,new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2));
  const model=createHandset();
  for(const height of [1.52,1.76,1.96])for(const seated of [false,true]){
    const rig=createRig(meta,{height});rig.bind=rig.world;
    const pose=fitPose(motion,rig,motion.sample('idle',.2));
    const touch={x:-.018,y:.028,contact:1,travel:0};
    const held=fitStreetPhone(rig,pose,{lift:1,seed:.427,time:.6,typing:1,touch,seated});
    placeHandset(model.phone,{rig});
    const grip=limbFit(rig,pose).frame(rig.index.get('hand_l'));
    const rot=new Quaternion(...grip.q);
    const at=model.phone.position.clone().applyQuaternion(rot).add(grip.p);
    assert.ok(at.distanceTo(held.position)<.0001);
    const face=rot.multiply(model.phone.quaternion);
    assert.ok(face.angleTo(held.rotation)<.0001);
    const key=new Vector3(-touch.x,touch.y,.016).applyQuaternion(face).add(at);
    assert.ok(key.distanceTo(held.right.actual)<.014);
  }
  model.dispose();
});

test('only known app numbers are shareable and a remote display uses no local data',()=>{
  for(const value of ['messages','123',true,null,0,NaN,1.6,-1,pages.length,{page:2},[1]])assert.equal(validPhone(value),false);
  assert.equal(phonePage('private content'),0);
  const lines=[],images=[];
  const c={createLinearGradient:()=>({addColorStop(){}}),beginPath(){},roundRect(){},fill(){},
    save(){},restore(){},rect(){},translate(){},rotate(){},clip(){},
    fillText(text){lines.push(text);},drawImage(image){images.push(image);}};
  for(const app of pages.slice(1)){
    const id=phonePage(app);
    assert.ok(validPhone(id));drawPreview(c,id);
  }
  assert.equal(images.length,0);
  assert.ok(lines.includes('Maps') && lines.includes('Messages'));
  const local={querySelector:id=>id==='#phone-map-preview'?{width:300,height:160}:null};
  drawPreview(c,phonePage('maps'),local);
  assert.equal(images.length,1);
});
