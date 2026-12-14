import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {createRig} from '../dist/body.js';
import {writeMovements} from '../dist/body-moves.js';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {viewingDistance,parcelStation} from '../dist/gift-visit.js';
import {giftMount} from '../dist/gift-mount.js';
import {keepsake} from '../dist/city-gifts.js';
import {fitInspection,fitParcel,fitExchange} from '../dist/gift-motion.js';
import {carriedItems} from '../dist/carried-items.js';
import {planRoom} from '../dist/interiors.js';
import {populateShop,inviteCustomer} from '../dist/shop-life.js';
import {ShopDoor,roomPoint} from '../dist/room.js';

function visit(kind,name,width=7,depth=12,side=1,skew=0){
  const place={kind,group:'shop',name,x:0,z:0,id:name};
  const plan=planRoom({x:0,z:0,tx:side,tz:0,nx:0,nz:1,skew,width,returns:[],place},(_,z)=>z>=-depth);
  const out=new Set(),events=[];
  function giftAt(fixture,visible){
    assert.equal(out.has(fixture),visible);
    if(visible)out.delete(fixture);
    else out.add(fixture);
    events.push([fixture.sku,visible]);
  }
  const view={plan,floor:2,actors:[],occupied:new Set(),door:new ShopDoor(),group:{userData:{giftAt}}};
  populateShop(view);
  return {view,out,events};
}
const guest=i=>({state:'walk',run:{},age:5,look:{pace:1.5,height:1.58+i*.13},x:-.42+i*.42,z:2+i*.38,y:2,phase:0});

test('visitors pick up an available edition, return it and pay once before taking a parcel outside',()=>{
  for(const shop of [['gifts','NY Souvenir'],['gifts','Museum Store'],['stationery','Paper Shop'],
    ['stationery','Letterpress'],['art','Gallery'],['art','Art Supplies']]){
    for(const layout of [[7,12,1,0],[5.12,6.5,-1,.201],[4,4.08,-1,.091]]){
      const {view,out,events}=visit(...shop,...layout),guests=(layout[0]>=7?[0,1,2,3]:[0,1,2]).map(guest);
      view.clerk.keying=view.tillInput={confirm:true};
      const sales=[],handled=new Map(),started=new Set(),packages=new Set();
      for(let t=20;t<110;t+=.05){
        view.door.step(.05);
        inviteCustomer(view,guests.filter(p=>!started.has(p)),t,(_,price)=>sales.push(price));
        for(const guest of guests){
          const v=guest.visit;
          if(!v)continue;
          started.add(guest);
          v.step(guest,.05,t);
          if(v.task?.parcel){
            packages.add(guest);
            assert.equal(v.employee.serviceOwner,v);
            assert.equal(v.employee.keying,null);
            assert.equal(view.tillInput,null);
          }
          if(!v.exhibit?.held)continue;
          const {mount,fixture}=v.exhibit;
          assert.equal(view.claims.get(fixture),v);
          assert.equal(mount.item.sku,v.item.sku);
          assert.ok(out.has(fixture));
          assert.ok(Math.hypot(guest.x-mount.x,guest.z-mount.z)<.644);
          handled.set(guest,mount.item.price);
        }
        if(started.size===guests.length && !view.visitors.size)break;
      }
      assert.equal(started.size,guests.length);
      assert.equal(packages.size,guests.length,shop.join(' '));
      assert.equal(sales.length,guests.length,shop.join(' ')+' '+layout.join(' '));
      assert.ok(!view.queue.length && !view.claims.size && !out.size && !view.visitors.size);
      for(const g of guests){
        assert.equal(g.state,'walk');
        assert.equal(g.carry,'parcel-'+view.plan.finish.edition);
      }
      if(layout[0]===7)assert.ok(handled.size>=2);
      assert.equal(events.length,2*handled.size);
      for(const price of handled.values())assert.ok(sales.includes(price));
    }
  }
});

test('a closing store puts back the in-hand object without creating a sale',()=>{
  const {view,out,events}=visit('gifts','Museum Store');
  const p=guest(0);
  inviteCustomer(view,[p],20,()=>assert.fail('interrupted before checkout'));
  for(let i=0;i<1100 && !out.size;i++){
    view.door.step(.05);
    p.visit.step(p,.05,20+i*.05);
  }
  assert.equal(out.size,1);
  view.closed=true;
  p.visit.step(p,.05,80);
  assert.equal(out.size,0);
  assert.equal(view.claims.size,0);
  assert.deepEqual(events,[[events[0][0],false],[events[0][0],true]]);
});

test('an inspection stays attached to the display at either end and to both hands during the turn',()=>{
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const bytes=readFileSync(new URL('../dist/motion.bin',import.meta.url));
  const motion=writeMovements(createMotion(meta,new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)));
  const {view:{plan:room}}=visit('gifts','NY Souvenir',7,12,-1,.231);
  const bay=room.things.find(t=>t.shape==='giftBay');
  for(const [height,scale] of [[1.55,.953],[1.76,1],[1.98,1.045]]){
    const rig=createRig(meta,{height:height/scale});
    const matrix=new Matrix4();
    for(const form of ['card','journal','folio','frame','taxi','tower','ferry','train','spire','stoop','pencils','mug']){
      const mount=giftMount(room,{...bay,featured:keepsake(form)});
      const gap=viewingDistance(mount,height);
      const heading=mount.angle+Math.PI-.025;
      matrix.makeRotationY(heading).scale(new Vector3(scale,scale,scale))
        .setPosition(mount.x+Math.sin(mount.angle)*gap,1,mount.z+Math.cos(mount.angle)*gap);
      const base=new Vector3(mount.x,mount.y+1,mount.z);
      let prev;
      for(let i=0;i<=40;i++){
        const progress=.2+.6*i/40;
        const pose=fitPose(motion,rig,motion.sample('idle',progress*4.9));
        const held=fitInspection(rig,pose,{mount,variation:1,progress,floor:1},matrix,heading);
        for(const hand of [held.left,held.right])if(hand)assert.ok(hand.actual.distanceTo(hand.goal)*scale<.005,form);
        if(progress>.4 && progress<.6){
          const {w,h,d}=mount.fit;
          for(const x of [-w/2,w/2])for(const y of [0,h])for(const z of [-d/2,d/2]){
            const corner=new Vector3(x,y,z).applyQuaternion(held.rotation).addScaledVector(held.position,scale);
            assert.ok(corner.z<gap-mount.edge,form+' clears front edge');
          }
        }
        const world=held.position.applyMatrix4(matrix);
        if(i===0 || i===40)assert.ok(world.distanceTo(base)<.00001);
        if(i===20)assert.ok(world.distanceTo(base)>.121);
        if(prev)assert.ok(prev.distanceTo(world)<.101);
        prev=world;
      }
    }
    for(let i=0;i<30;i++){
      const pose=fitPose(motion,rig,motion.sample('walk',i/30));
      const held=fitParcel(rig,pose);
      assert.ok(held.position.x*scale>.24 && held.position.y*scale>.603);
    }
  }
});

test('the held article and bag resolve only known editions and retain their own transform',()=>{
  const props=carriedItems(3);
  try{
    for(const id of ['nyc-train','nyc-folio-2','parcel-12']){
      props.add(id,new Vector3(1,2,3),0);
      const copy=props.group.getObjectByName(id),transform=new Matrix4();
      assert.equal(copy.count,1);
      copy.getMatrixAt(0,transform);
      assert.deepEqual(new Vector3().setFromMatrixPosition(transform).toArray(),[1,2,3]);
      props.begin();
      assert.equal(copy.count,0);
    }
    for(const id of ['nyc-train-4','parcel-22','nyc-folio-42','nyc-anything'])assert.equal(props.ensure(id),false);
  }finally{props.dispose();}
});

test('the same parcel clears the counter, rests on it and passes between actors of different heights',()=>{
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const bytes=readFileSync(new URL('../dist/motion.bin',import.meta.url));
  const motion=writeMovements(createMotion(meta,new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)));
  for(const side of [-1,1])for(const smallClerk of [true,false]){
    const {view}=visit('stationery','Letterpress',6.1,12,side,.247);
    const parcel=parcelStation(view),{x,z,top,desk}=parcel;
    const participants=[true,false].map(worker=>{
      const target=worker?parcel.clerk:parcel.customer;
      const [px,pz]=roomPoint(view.plan,target.a,target.b);
      const heading=Math.atan2(x-px,z-pz);
      const height=worker===smallClerk?1.53:2.02,scale=height<1.7?.934:1.045;
      const rig=createRig(meta,{height:height/scale});
      const matrix=new Matrix4().makeRotationY(heading).scale(new Vector3(scale,scale,scale)).setPosition(px,view.floor,pz);
      return {worker,heading,scale,rig,matrix};
    });
    let last;
    for(let i=0;i<=120;i++){
      const p=i/120,task={parcel,time:parcel.duration*(1-p)};
      const holders=[];
      for(const {worker,heading,scale,rig,matrix} of participants){
        const pose=fitPose(motion,rig,motion.sample('idle',p*parcel.duration));
        const {fingers,position,visible}=fitExchange(rig,pose,task,matrix,heading,worker);
        if(fingers)assert.ok(fingers.actual.distanceTo(fingers.goal)*scale<.006);
        if(visible)holders.push(position.applyMatrix4(matrix));
      }
      assert.equal(holders.length,1);
      const at=holders[0];
      if(last)assert.ok(last.distanceTo(at)<.052);
      last=at;
      const run=Math.abs((at.x-x)*parcel.nx+(at.z-z)*parcel.nz);
      if(run<desk.d*.5+.055 && p<.86)assert.ok(at.y>=top+.364);
      if(p>.507 && p<.664)assert.ok(Math.abs(at.y-top-.365)<.000001);
    }
  }
});
