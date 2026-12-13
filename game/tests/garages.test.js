import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {populateShop} from '../dist/shop-life.js';
import {shopAisle} from '../dist/room-walk.js';
import {roomPoint,blocksShopEntry} from '../dist/room.js';
import {createRig} from '../dist/body.js';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {fitWheelWork} from '../dist/wheel-motion.js';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {limbFit} from '../dist/limb-fit.js';
import {garageFrame} from '../dist/service-bay.js';

const plan=(x,kind,width,d,skew)=>planRoom({x,z:0,nx:.6,nz:.8,tx:x%2?.8:-.8,tz:x%2?-.6:.6,width,skew,
  place:{id:kind+x,name:'Atlantic',kind,x,z:0}},(u,v)=>.6*(x-u)-.8*v<d);

test('a garage on a skew lot fits a rigid car, its mechanic, and a clear path to the register',()=>{
  const models=new Set(),types=new Set();
  for(const kind of ['repair','bodyshop'])for(let i=0;i<32;i++)for(const [w,d] of [[4,5],[7,8],[5.86,9],[7,13],[9,13]]){
    const r=plan(i,kind,w,d,(i%7-3)*.102),view={plan:r,actors:[],floor:4.5,occupied:new Set()};
    assert.ok(r.register && r.register.clerk===0);
    assert.ok(r.things.some(t=>t.shape==='toolChest'));
    assert.ok(!r.things.some(t=>t.solid && blocksShopEntry(r,t)));
    const bay=r.finish.bay;
    if(!bay){assert.ok(!r.staff.some(p=>p.wheel));continue}
    assert.ok(r.things.includes(bay));
    const at=garageFrame(r,bay);
    const world=(x,z)=>{const [a,b]=at(x,0,z);return roomPoint(r,a,b)};
    const [ax,az]=world(-.7,-1.3),[bx,bz]=world(.7,1.3);
    assert.ok(Math.abs(Math.hypot(ax-bx,az-bz)-Math.hypot(1.4,2.6))<1e-6);
    const spot=r.staff.find(p=>p.wheel);
    assert.ok(spot);
    const nearest=shopAisle(view).nearest(spot,true);
    assert.ok(nearest && Math.hypot(nearest.a-spot.a,nearest.b-spot.b)<.21);
    for(const obstacle of r.things.filter(t=>t.solid))
      assert.ok(Math.abs(spot.a-obstacle.a)>obstacle.w*.5+.26 || Math.abs(spot.b-obstacle.b)>obstacle.d*.5+.26);
    if(!models.has(bay.more.model)){
      const room=buildRoom(r);
      try{
        assert.ok(room.getObjectByName('Number plates').userData.plate.length>3);
        const mesh=room.getObjectByName('Joinery, furniture and merchandise');
        assert.ok(mesh.geometry.index.count/3<90000);
        assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
        populateShop(view);
        assert.ok(view.actors.find(a=>a.wheel)?.wheel.y>view.floor);
      }finally{room.userData.dispose()}
    }
    models.add(bay.more.model);types.add(bay.more.style);
  }
  assert.equal(models.size,5);assert.equal(types.size,3);
});

test('the pad follows the wheel and the arm remains continuous through inspection and return',()=>{
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const bytes=readFileSync(new URL('../dist/motion.bin',import.meta.url));
  const motion=writeMovements(createMotion(meta,new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)));
  for(const height of [1.55,1.76,1.93])for(const h of [.51,.769,1.124,1.305]){
    const rig=createRig(meta,{height}),m=new Matrix4().makeRotationY(.77).setPosition(25,17,35);
    const work={...new Vector3(0,h,h<.63?.619:.552).applyMatrix4(m),phase:0,radius:.32};
    let last,rest;
    for(let i=0;i<=198;i++){
      const time=i/15,pose=fitPose(motion,rig,motion.sample('idle',time));
      const pad=fitWheelWork(rig,pose,work,m,time);
      assert.ok(pad.point.distanceTo(pad.target)<.017,'pad '+height+' / '+h+' / '+i);
      const chain=limbFit(rig,pose),elbow=chain.frame(rig.index.get('lowerarm_l')).p;
      if(last)assert.ok(last.distanceTo(elbow)<.127,'elbow '+i);
      if(!rest)rest=pad.point;
      last=elbow;
      if(i===198)assert.ok(rest.distanceTo(pad.point)<.018);
    }
  }
});
