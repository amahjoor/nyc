import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {roomPoint} from '../dist/room.js';
import {shelfDistance} from '../dist/facility-visits.js';
import {groceries} from '../dist/grocery-stock.js';
import {createRig,qrot} from '../dist/body.js';
import {createMotion,fitPose,carryPose,gripOffsetFor} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {fitStockPick} from '../dist/stock-motion.js';
import {streetStance} from '../dist/street-stance.js';
import {limbFit} from '../dist/limb-fit.js';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';

function plan(kind,x,width,depth){
  return planRoom({x,z:0,nx:0,nz:1,tx:x%2?1:-1,tz:0,width,skew:x%2?.29:-.31,
    place:{name:'Canal',id:kind+x,kind,x,z:0}},(_,z)=>z>=-depth);
}

test('markets stock each product and keep saved positions ahead of new merchandise',()=>{
  const aisles=new Set(),identity=new Set();
  for(const kind of ['bodega','grocery','produce','supermarket']){
    for(const [w,d] of [[4,4],[4.74,8],[6.75,9],[7,13]])for(let i=0;i<16;i++){
      const room=plan(kind,i,w,d),slots=room.grocerySlots;
      const found=new Set(slots.map(p=>p.id));
      assert.equal(found.size,Object.keys(groceries).length);
      assert.ok(slots.every((p,i)=>p.index===i && groceries[p.id] && Math.abs(p.a)<w/2 && p.b>0 && p.b<room.depth));
      const lastFruit=slots.findLastIndex(p=>p.id==='grocery-orange' && p.db===-1 && !p.fixture);
      assert.ok(lastFruit>0);
      assert.ok(slots.slice(0,lastFruit+1).every(p=>groceries[p.id].marketTile==null));
      for(const ticket of room.groceryTickets)assert.ok(found.has(ticket.id));
      if(w===7)aisles.add(room.finish.aisle);
      identity.add(room.finish.grocer);
    }
  }
  assert.equal(aisles.size,4);
  assert.ok(identity.size>=8);
});

test('refrigerator glass and handle slide together and return to their exact starting coordinates',()=>{
  for(const i of [0,1]){
    const room=plan('grocery',i,7,13),group=buildRoom(room,12.4);
    try{
      const glass=group.getObjectByName('Stemware').geometry;
      const model=group.getObjectByName('Joinery, furniture and merchandise').geometry;
      const pane=glass.attributes.position.array,frame=model.attributes.position.array;
      const front=pane.slice(),shut=frame.slice();
      const slot=room.grocerySlots.find(p=>p.id==='grocery-milk');
      const [x,z]=roomPoint(room,slot.a-.581,slot.b);
      const view={actors:[{x,z,serviceOwner:{slot}}]};
      const step=dt=>group.userData.slideCooler(view,null,dt);
      for(let i=0;i<32;i++)step(.025);
      const moved=(p,r)=>{let max=0;for(let j=0;j<p.length;j++)max=Math.max(max,Math.abs(p[j]-r[j]));return max};
      const distance=moved(front,pane);
      assert.ok(distance>.48 && distance<1.21);
      assert.ok(Math.abs(moved(shut,frame)-distance)<1e-4);
      assert.ok(model.index.count/3<21000);
      view.actors.length=0;
      for(let j=0;j<80;j++)step(.019);
      assert.deepEqual(pane,front);
      assert.deepEqual(frame,shut);
    }finally{group.userData.dispose()}
  }
});

test('low, high and chilled products reach the hand and settle at the carry anchor',()=>{
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const bytes=readFileSync(new URL('../dist/motion.bin',import.meta.url));
  const motion=writeMovements(createMotion(meta,new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)));
  const world=new Matrix4().makeRotationY(-.578).setPosition(4,12,735);
  for(const height of [1.56,1.73,1.92]){
    const rig=createRig(meta,{height});
    for(const [name,h] of [['oats',.202],['cola',.841],['milk',.529],['orange',.801],['flakes',1.401],['beans',1.496]]){
      const d=shelfDistance(height,h),id='grocery-'+name,work={id,heading:Math.PI-.578,...new Vector3(0,h,d).applyMatrix4(world)};
      let last,previous;
      for(let i=0;i<=60;i++){
        const t=i/60,pose=fitPose(motion,rig,motion.sample('idle',t));
        const sample=fitStockPick(rig,pose,work,world,t,t);
        assert.ok(pose.pelvis.every(Number.isFinite) && pose.q.every(q=>q.every(Number.isFinite)));
        const chain=limbFit(rig,pose);
        const elbow=chain.frame(rig.index.get('lowerarm_l')).p;
        if(previous)assert.ok(previous.distanceTo(elbow)<.117,height+' '+name+' elbow '+i);
        previous=elbow;
        if(i===28)assert.ok(sample.center.distanceTo(sample.target)<.026,height+' '+name+' contact');
        if(last && i>28)assert.ok(sample.center.distanceTo(last.center)<.119,height+' '+name+' '+i);
        last=sample;
      }
      const grip=carryPose(id);
      const pose=fitPose(motion,rig,motion.sample('idle',1),undefined,null,grip);
      streetStance(rig,pose,1,0,true);
      const hand=limbFit(rig,pose).frame(rig.index.get('hand_l'));
      const palm=hand.p.add(new Vector3(...qrot(hand.q,gripOffsetFor(rig,grip)))).applyMatrix4(world);
      assert.ok(last.point.distanceTo(palm)<.0001,height+' '+name+' carry');
    }
  }
});
