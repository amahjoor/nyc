import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {createRig,qrot,qinv,qmul} from '../dist/body.js';
import {writeMovements} from '../dist/body-moves.js';
import {limbFit} from '../dist/limb-fit.js';
import {fitBook} from '../dist/book-motion.js';
import {board} from '../dist/book-model.js';
import {carriedItems} from '../dist/carried-items.js';
import {Vector3} from '../dist/vendor/three.module.min.js';
import {planRoom} from '../dist/interiors.js';
import {populateShop,inviteCustomer} from '../dist/shop-life.js';
import {ShopDoor} from '../dist/room.js';

test('the customer carries the selected cover out of the shop after one sale',()=>{
  const place={kind:'books',group:'shop',name:'Three Lives',x:15,z:45,id:'new-books'};
  const plan=planRoom({place,width:7,x:0,z:0,nx:0,nz:1,tx:1,tz:0});
  const view={plan,floor:1,door:new ShopDoor(),actors:[],occupied:new Set()};
  populateShop(view);
  const list=view.menu.filter(item=>item.model==='book');
  assert.equal(list.length,4);
  view.menu=[list[1]];
  const actor={state:'walk',run:{},age:4,look:{pace:1.5},x:plan.x+1,z:plan.z+2};
  const sales=[];
  inviteCustomer(view,[actor],20,(shop,amount)=>sales.push([shop,amount]));
  assert.equal(actor.visit.item,list[1]);
  for(let i=0;i<4000&&actor.visit;i++){
    view.door.step(1/60);actor.visit.step(actor,1/60,20+i/60);
    if(!sales.length)assert.ok(!actor.carry);
  }
  assert.equal(actor.state,'walk');
  assert.deepEqual(sales,[[place,list[1].price]]);
  assert.equal(actor.carry,list[1].sku);
  const props=carriedItems(1);
  try{
    assert.ok(!props.group.getObjectByName(actor.carry));
    props.add(actor.carry,new Vector3(),0);
    const held=props.group.getObjectByName(actor.carry);
    assert.equal(held.count,1);
    assert.ok(held.material.userData.sharedMap);
    assert.ok(!props.ensure('folio-99'));
  }finally{props.dispose();}
});

test('the thumb and all four fingers stay on opposite boards throughout the stride',()=>{
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const bytes=readFileSync(new URL('../dist/motion.bin',import.meta.url));
  const motion=writeMovements(createMotion(meta,new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)));
  for(const height of [1.53,1.78,1.92])for(const scale of [.9,1,1.086]){
    const rig=createRig(meta,{height:height/scale});
    for(let i=0;i<=40;i++){
      const pose=fitPose(motion,rig,motion.sample(i?'walk':'idle',i/24),undefined,null,'folio-9');
      const {goal,position,rotation}=fitBook(rig,pose,scale),chain=limbFit(rig,pose);
      assert.ok(goal.distanceTo(position)*scale<.001);
      const hand=rig.index.get('hand_l');
      const bend=2*Math.acos(Math.min(1,Math.abs(qmul(qinv(rig.bones[hand].q),pose.q[hand])[3])));
      assert.ok(bend<1.15);
      for(const finger of ['index','middle','pinky','ring','thumb']){
        const end=rig.index.get(finger+'_03_l'),bone=rig.bones[end],frame=chain.frame(end);
        const tip=frame.p.clone().addScaledVector(new Vector3(...qrot(frame.q,qrot(qinv(bone.q),bone.t))),.74);
        const p=tip.sub(position).applyQuaternion(rotation.clone().invert()).multiplyScalar(scale);
        assert.ok(Math.abs(p.x)<board.w && Math.abs(p.y)<board.h);
        const gap=(finger==='thumb'?-p.z:p.z)-board.t;
        assert.ok(gap>.006 && gap<.012);
      }
    }
  }
});
