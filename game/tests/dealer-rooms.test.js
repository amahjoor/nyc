import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {shopAisle} from '../dist/room-walk.js';
import {counterPath,populateShop} from '../dist/shop-life.js';
import {wallPhotos} from '../dist/shop-prints.js';
import {albums,fittingStock,purchaseStock} from '../dist/shop-stock.js';
import {showroomModel,disposeSample} from '../dist/showroom-models.js';
import {demoSample} from '../dist/demo-samples.js';
import {Matrix4,Vector3,Quaternion} from '../dist/vendor/three.module.min.js';
import {createRig} from '../dist/body.js';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {fitTrial} from '../dist/trial-motion.js';
import {clothesFor,memberInfo,castAge} from '../dist/human-cast.js';

const trades=[
  ['music','GENERATION RECORDS'],['music',"RUDY'S MUSIC SOHO"],['pawn','BROOME STREET PAWN'],
  ['secondhand','ANTIQUES'],['secondhand','VINTAGE'],['secondhand','CASH FOR GOLD'],
  ['jewelry','WATCHES'],['phones','ECOATM'],['phones','T-MOBILE'],['electronics','CITY AUDIO'],
  ['optician','OPTICAL'],['optician','SUNGLASSES']
];
function shop(kind,name,index=1,width=7,length=14){
  const front={x:index,z:0,nx:0,nz:1,tx:index%2?1:-1,tz:0,width,skew:(index%3-1)*.224,
    returns:index%2?[]:[{length:1.821,side:1}],place:{kind,name,x:index,z:0}};
  return planRoom(front,(_,z)=>z>=-length);
}

test('return glazing, staff aisles, ring counters and sample stock fit both handed plans',()=>{
  const unique=new Set();
  for(const [kind,name] of trades)for(const [i,w,d] of [[0,4,4],[1,4.5,5],[2,5.44,7],[3,7,8],[4,9,14]]){
    const r=shop(kind,name,i,w,d),f=r.finish,aisle=shopAisle({plan:r});
    const label=[kind,name,w,d].join(' ');
    assert.ok(f.dealer && counterPath(r) && r.register,label);
    unique.add(f.dealer);
    assert.ok(r.things.some(t=>t.shape==='serviceDesk'),label);
    for(const p of r.staff)assert.ok(aisle.route(p,{a:0,b:.5}),label);
    for(const p of wallPhotos(r).prints){
      const edge=r.returns.find(e=>e.side===p.side)?.length||0;
      assert.ok(p.b-p.h/2>=edge && p.b+p.h/2<=r.depth,label);
      assert.ok(p.tile>=0 && p.tile<16,label);
    }
    if(kind==='jewelry'){
      const rings=r.things.filter(t=>t.more?.items==='rings');
      assert.ok(rings.length);
      for(const t of rings)for(const s of [-1,1]){
        const p={a:t.a+s*t.face[0]*(.35+t.w/2),b:t.b};
        assert.ok(aisle.route({a:0,b:.5},p),label);
      }
    }
    if(kind==='music'||kind==='phones'){
      for(const sku of fittingStock(r.place)){
        const t=r.things.find(t=>t.more?.sku===sku.sku);
        assert.ok(t,label+' missing '+sku.sku);
        if(sku.model==='album')assert.equal(t.more.tile,sku.tile);
      }
    }
  }
  assert.ok(unique.size>=12);
});

test('records can be browsed in their bins, inspected by title and bought only where they are stocked',()=>{
  const r=shop('music','GENERATION RECORDS'),outside=shop('music','GUITAR CENTER');
  assert.equal(r.things.some(t=>t.shape==='guitar'),false);
  assert.equal(fittingStock(r.place).length,8);
  for(const row of albums){
    const display=showroomModel(row);
    assert.ok(display.children.length>=3);
    disposeSample(display);
    const sim={room:r,cash:39,buy(i){this.cash-=i.price;return true;}};
    assert.equal(purchaseStock(sim,r.place,row).paid,row.price);
    assert.equal(sim.purchases[row.sku],1);
    sim.room=outside;
    assert.equal(purchaseStock(sim,outside.place,row),null);
  }
  for(const key of ['phone','phone-rose','guitar','guitar-mahogany']){
    const parts=demoSample(key);
    assert.ok(parts.length>0 && parts.length<=2);
    for(const {geometry,material} of parts){
      assert.ok(geometry.attributes.position.array.every(Number.isFinite));
      geometry.dispose();material.dispose();
    }
  }
});

test('turntable labels rotate at 33⅓ rpm without moving the needle or accumulating drift',()=>{
  const r=shop('music','ROUGH TRADE',3),g=buildRoom(r);
  try{
    const mesh=g.getObjectByName('Joinery, furniture and merchandise');
    const xyz=mesh.geometry.attributes.position.array;
    const start=xyz.slice();
    g.userData.spinRecords(.45);
    const changed=xyz.reduce((n,v,i)=>n+Number(Math.abs(v-start[i])>.001),0);
    assert.ok(changed>1 && changed<256);
    g.userData.spinRecords(1.35);
    for(let i=0;i<xyz.length;i++)assert.ok(Math.abs(xyz[i]-start[i])<.00001);
  }finally{g.userData.dispose();}
});

test('shop employees use a range of adult faces and trade-specific work clothes',()=>{
  const identities=new Set(),outfits=new Set();
  for(let i=0;i<48;i++){
    const view={plan:shop('music','NEWS STAND RECORDS',i,5,6),floor:0,actors:[],occupied:new Set()};
    populateShop(view);
    const {member,variant}=view.actors[0].look;
    assert.ok(!memberInfo(member).child && castAge(member,variant)>=18);
    identities.add(member);outfits.add(clothesFor(member,variant).top);
  }
  assert.ok(identities.size>18 && outfits.size>=3);
});

test('both hands keep contact through a chord change, phone swipe and sleeve inspection',()=>{
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const file=readFileSync(new URL('../dist/motion.bin',import.meta.url));
  const motion=writeMovements(createMotion(meta,new Int16Array(file.buffer,file.byteOffset,file.byteLength/2)));
  for(const height of [1.53,1.75,1.93]){
    const rig=createRig(meta,{height,sex:.5,weight:.5});
    for(const model of ['phone','album','guitar']){
      const demo={seconds:3.56,model,offer:false};
      let pressed=false,release=false,prev;
      for(let i=0;i<=90;i++){
        const t=demo.seconds*i/90,pose=fitPose(motion,rig,motion.sample('idle',t));
        const {grip,position,rotation,touch}=fitTrial(rig,pose,{demo,time:demo.seconds-t});
        for(const point of grip)assert.ok(point.actual.distanceTo(point.goal)<.002,model+' '+height+' '+i);
        if(prev)assert.ok(position.distanceTo(prev)<.041,model);
        prev=position;
        assert.ok(Math.abs(rotation.length()-1)<1e-4);
        if(model==='phone'){
          assert.ok(touch[0]>0 && touch[0]<1 && touch[1]>0 && touch[1]<1);
          pressed||=touch[2]>.9;
          release||=pressed && touch[2]<.1;
        }
      }
      if(model==='phone')assert.ok(pressed && release);
    }
  }
});

test('the sample stays fixed in world space as different-height players trade grips',()=>{
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const file=readFileSync(new URL('../dist/motion.bin',import.meta.url));
  const motion=writeMovements(createMotion(meta,new Int16Array(file.buffer,file.byteOffset,file.byteLength/2)));
  const yaw=1.148;
  for(const height of [1.53,1.93]){
    const a={x:119.27,y:4,z:-42.6,heading:yaw,look:{height}};
    const b={x:a.x+.78*Math.sin(yaw),y:a.y,z:a.z+.78*Math.cos(yaw),heading:yaw+Math.PI,look:{height:3.46-height}};
    for(const model of ['phone','guitar','shoebox']){
      const box=model==='shoebox';
      const offers=box?[[a,b,true,1.374],[b,a,false,1.337]]:[[a,b,true,3.184],[b,a,false,5.464],[a,b,true,1.407]];
      let held;
      for(const [who,other,offer,seconds] of offers){
        const demo={seconds,model,partner:other,offer,returning:!box && seconds<2};
        const task={actor:who,demo,time:seconds};
        const subjects=[who,other].map((actor,i)=>{
          const scale=i?.954:1.024;
          const rig=createRig(meta,{height:actor.look.height/scale,sex:.5,weight:.5});
          const matrix=new Matrix4().makeRotationY(actor.heading).scale(new Vector3().setScalar(scale)).setPosition(actor.x,actor.y,actor.z);
          return {actor,scale,rig,matrix};
        });
        for(let i=0;i<=48;i++){
          const t=seconds*i/48;
          task.time=seconds-t;
          for(const {actor,scale,rig,matrix} of subjects){
            const pose=fitPose(motion,rig,motion.sample('idle',t),undefined,null,box && actor===who?model:null);
            const {position,rotation,grip}=fitTrial(rig,pose,task,scale,actor,matrix);
            for(const g of grip)assert.ok(g.actual.distanceTo(g.goal)*scale<.002,
              [model,actor.look.height,i,seconds,g.actual.distanceTo(g.goal)*1000].join(' '));
            const joining=(i===0 && (!offer||demo.returning)) || (i===48 && !demo.returning && (offer || !box));
            if(!joining)continue;
            assert.ok(grip.length>0);
            const world=position.applyMatrix4(matrix);
            const axis=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),actor.heading).multiply(rotation);
            if(actor!==who || i===0){
              assert.ok(world.distanceTo(held.world)<.000001);
              assert.ok(held.axis.angleTo(axis)<.0001);
            }
            held={world,axis};
          }
        }
      }
    }
  }
});
