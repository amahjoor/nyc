import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {createRig,qrot,qinv,qmul} from '../dist/body.js';
import {writeMovements} from '../dist/body-moves.js';
import {limbFit} from '../dist/limb-fit.js';
import {fitBook,pickupBook,counterCopy} from '../dist/book-motion.js';
import {board} from '../dist/book-model.js';
import {carriedItems} from '../dist/carried-items.js';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {planRoom} from '../dist/interiors.js';
import {populateShop,inviteCustomer,counterPath} from '../dist/shop-life.js';
import {ShopDoor,roomPoint,roomLocal} from '../dist/room.js';

test('the customer carries the selected cover out of the shop after one sale',()=>{
  const place={kind:'books',group:'shop',name:'Three Lives',x:15,z:45,id:'new-books'};
  const plan=planRoom({place,width:7,x:0,z:0,nx:0,nz:1,tx:1,tz:0});
  const view={plan,floor:1,door:new ShopDoor(),actors:[],occupied:new Set()};
  populateShop(view);
  const list=view.menu.filter(item=>item.model==='book');
  assert.equal(list.length,16);
  const display=plan.things.flatMap(t=>t.selection??[]);
  assert.deepEqual(list.slice(0,8).map(item=>item.jacket),display);
  assert.deepEqual(list.slice(0,4).map(item=>item.jacket),plan.finish.featured);
  assert.equal(list.at(-1).edition,'douglass');
  view.menu=[list[1]];
  const actor={state:'walk',run:{},age:4,look:{pace:1.5},x:plan.x+1,z:plan.z+2};
  const sales=[];
  inviteCustomer(view,[actor],20,(shop,amount)=>sales.push([shop,amount]));
  assert.equal(actor.visit.item,list[1]);
  const pickup=actor.visit.pickup;
  assert.ok(pickup);
  const copies=[];
  counterCopy({add:(...args)=>copies.push(args)},actor.visit);
  assert.equal(copies[0][0],list[1].sku);
  assert.equal(copies[0][1].y,pickup.y);
  for(let i=0;i<4000&&actor.visit;i++){
    view.door.step(1/60);actor.visit.step(actor,1/60,20+i/60);
    if(!sales.length)assert.ok(!actor.carry);
    if(actor.visit?.wait>0)assert.equal(actor.visit.pickup,pickup);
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
    assert.ok(props.ensure('folio-48'));
    assert.ok(props.ensure('folio-55'));
    assert.ok(!props.ensure('folio-56'));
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

test('the displayed copy hangs just past the desk edge in mirrored and slanted storefronts',()=>{
  for(const side of [-1,1])for(const skew of [-.25,0,.25])for(const [width,deep] of [[4,4.07],[5.6,6.3],[7,12],[7,14]]){
    const place={kind:'books',group:'shop',name:'Three Lives',x:15,z:45,id:'new-books'};
    const room=planRoom({place,width,x:0,z:0,nx:0,nz:1,tx:side,tz:0,skew},(_,z)=>z>=-deep);
    const {a,b}=counterPath(room).path.at(-1),[x,z]=roomPoint(room,a,b);
    const anchor=pickupBook(room,3.1,{x,z});
    const desk=room.things.find(t=>t.counter==='books');
    assert.ok(anchor);
    assert.ok(Math.abs(anchor.y-3.1-desk.h-board.t-.001)<1e-6);
    const contact=roomLocal(room,anchor.x,anchor.z);
    assert.ok(Math.abs(contact.a-desk.a)+board.h<desk.w/2);
    assert.ok(Math.abs(contact.b-desk.b+desk.d/2-.013)<1e-6);
    assert.equal(pickupBook(room,3.1,{x,z:z+2}),null);
  }
});

test('a copy stays on the counter until hand contact, lifts clear of it and lands in the carrying pose',()=>{
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const bytes=readFileSync(new URL('../dist/motion.bin',import.meta.url));
  const motion=writeMovements(createMotion(meta,new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)));
  for(const height of [1.52,1.78,1.96])for(const scale of [.9,1.08])for(const angle of [-.34,0,.34])for(const depth of [.369,.406,.472,.506,.667]){
    const rig=createRig(meta,{height:height/scale});
    const matrix=new Matrix4().makeRotationY(angle).scale(new Vector3(scale,scale,scale));
    const visit={pickup:{x:.048,z:depth,y:.912+board.t+.001,heading:0}};
    let previous;
    for(let i=0;i<=72;i++){
      visit.wait=2.4-i/30;
      const pose=fitPose(motion,rig,motion.sample('idle',i/30));
      const held=fitBook(rig,pose,scale,null,visit,matrix);
      if(visit.wait<=1.425){
        assert.ok(held.grip);
        assert.ok(held.grip.actual.distanceTo(held.grip.goal)*scale<.002);
      }
      if(previous)assert.ok(previous.distanceTo(held.position)*scale<.04);
      previous=held.position;
      for(const x of [-board.w,board.w])for(const y of [-board.h,board.h])for(const z of [-board.t,board.t]){
        const c=new Vector3(x,y,z).applyQuaternion(held.rotation).multiplyScalar(1/scale).add(held.position).applyMatrix4(matrix);
        if(c.z>=depth-.013)assert.ok(c.y>=.912);
        if(visit.wait>1.25 && z<0)assert.ok(Math.abs(c.y-.913)<1e-6);
      }
    }
  }
});

test('purchases clear the outermost garment on a multi-piece player rig',async()=>{
  const {fitPurchase}=await import('../dist/gift-motion.js');
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const bytes=readFileSync(new URL('../dist/motion.bin',import.meta.url));
  const motion=writeMovements(createMotion(meta,new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)));
  const rig=createRig(meta,{height:1.75}),bind=rig.bind||rig.world;
  const middle=new Vector3(...bind[rig.index.get('upperarm_l')].p)
    .lerp(new Vector3(...bind[rig.index.get('upperarm_r')].p),.5);
  const samples=depth=>new Float32Array([middle.x-.066,middle.y-.143,middle.z+depth]);
  const layers=[.12,.23,.16].map(n=>({geometry:{attributes:{position:{array:samples(n)}}}}));
  for(const sku of ['lp-1','folio-1']){
    const hold=source=>fitPurchase(rig,fitPose(motion,rig,motion.sample('idle',.2)),sku,.2,false,source);
    const thin=hold(samples(.12)),jacket=hold(layers),packed=hold(samples(.23));
    assert.ok(jacket.position.distanceTo(packed.position)<.001);
    assert.ok(jacket.position.z>thin.position.z+.08);
    assert.ok(jacket.position.distanceTo(jacket.goal)<.002);
  }
});
