import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../dist/vendor/three.module.min.js';
import {createHuman} from '../dist/human.js';
import {lookOf} from '../dist/human-looks.js';
import {designOf,KIT} from '../dist/human-cast.js';
import {bagFit} from '../dist/bag-fit.js';
import {bagGeometry,bagMotion,streetBags} from '../dist/street-bags.js';

const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url));
const binary=name=>Uint8Array.from(read('human/'+name)).buffer;
const motion=JSON.parse(read('motion.json'));
const human=createHuman(JSON.parse(read('human/human.json')),binary('body.bin'),binary('parts.bin'),motion);
async function fitted(id){
  const d=designOf(id,human),{wear}=lookOf(d,human);
  await human.ready(wear);
  return bagFit(human.build({...d,wear},{detail:'near'}));
}

test('the two bags share detailed, bounded shells and have valid hardware normals',()=>{
  for(const sling of [false,true]){
    const g=bagGeometry(sling),{position,normal,trim}=g.attributes;
    assert.ok(g.index.count/3<2000);
    assert.equal(normal.count,position.count);
    assert.equal(trim.count,position.count);
    assert.ok(g.index.array.every(i=>i<position.count));
    assert.ok(position.array.every(Number.isFinite));
    assert.ok(normal.array.every(Number.isFinite));
    assert.ok(trim.array.some((n,i)=>i%2 && n>.6));
    assert.ok(g.boundingSphere.radius<.36);
    g.dispose();
  }
});

test('a pair of shoulder straps and one crossing harness fit each actual shirt and coat',async()=>{
  const cuts=new Set();
  for(const id of [12069,2019,1,19,54,75,3,26,140013,78053]){
    const fit=await fitted(id);
    for(const arc of fit.joints){
      assert.ok(arc.filter(Boolean).length>=5);
      for(const links of arc)if(links)assert.ok(Math.abs(links.reduce((n,p)=>n+p[1],0)-1)<1e-5);
    }
    cuts.add(fit.harness[0][9][2].toFixed(3));
    for(const path of [...fit.harness,fit.sling]){
      assert.equal(path.length,15);
      assert.ok(path.flat().every(Number.isFinite));
      assert.ok(path[3][1]>fit.base[1]+.049*fit.scale);
      assert.ok(path[8][2]>fit.base[2]+.13*fit.scale);
      assert.ok(path[14][1]<fit.base[1]-.23*fit.scale);
    }
    assert.ok(fit.harness[0].every(p=>p[0]<0));
    assert.ok(fit.harness[1].every(p=>p[0]>0));
    assert.ok(fit.sling[2][0]<0 && fit.sling[14][0]>0);
  }
  assert.ok(cuts.size>5);
});

test('webbing and shells follow the submitted chest pose, free both hands and leave no stale instances',async()=>{
  const bags=streetBags(3),actor={},fit=await fitted(12069);
  const [pack,sling,harness]=bags.group.children;
  const matrix=new THREE.Matrix4().makeRotationY(.9).setPosition(271,9,-190);
  const sample=(to,slot,bone,point,out)=>{
    assert.ok(Number.isInteger(bone) && bone>=0 && bone<motion.bones.length);
    return out.fromArray(point).applyMatrix4(matrix);
  };
  function submit(actor,kit){bags.add(actor,{member:69,height:1.74,kit},fit,null,0,sample,11,-1);}
  bags.begin();
  submit(actor,KIT.backpack);
  submit({onPhone:true},KIT.bag);
  submit({vehicleSeat:{}},KIT.bag);
  submit({},0);
  bags.end();
  assert.equal(pack.count,1);
  assert.equal(sling.count,1);
  const pose=new THREE.Matrix4();
  pack.getMatrixAt(0,pose);
  const origin=new THREE.Vector3().setFromMatrixPosition(pose);
  assert.ok(origin.distanceTo(new THREE.Vector3().fromArray(fit.base).applyMatrix4(matrix))<.0001);
  const p=harness.geometry.attributes.position;
  const length=p.updateRanges[0].count/p.itemSize;
  assert.ok(length>200);
  for(let i=0;i<length;i++){
    const v=new THREE.Vector3().fromBufferAttribute(p,i);
    assert.ok(v.distanceTo(origin)<.57);
  }
  bags.begin();bags.end();
  assert.ok(bags.group.children.every(part=>!part.visible));
  assert.equal(harness.geometry.drawRange.count,0);
  bags.dispose();
});

test('bag sway responds to motion, freezes with the scene and damps without drifting',()=>{
  const p=new THREE.Vector3(),right=new THREE.Vector3(1,0,0);
  let s=bagMotion(null,p,right,0),peak=0;
  for(let i=1;i<=90;i++){
    p.x=.057*Math.sin(.2*i);
    s=bagMotion(s,p,right,i/60);
    peak=Math.max(peak,Math.abs(s.tilt));
  }
  assert.ok(peak>.005 && peak<.12);
  const prior=s.tilt;
  assert.equal(bagMotion(s,p,right,1.5).tilt,prior);
  for(let i=91;i<=190;i++)s=bagMotion(s,p,right,i/60);
  assert.ok(Math.abs(s.tilt)<.0001);
  p.x+=22;
  assert.equal(bagMotion(s,p,right,191/60).tilt,0);
});
