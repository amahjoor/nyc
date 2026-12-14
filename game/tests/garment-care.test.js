import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildRoom,planRoom} from '../dist/interiors.js';
import {roomLocal} from '../dist/room.js';
import {populateShop,counterPath,fleeShop,stepEscape} from '../dist/shop-life.js';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {createHuman} from '../dist/human.js';
import {Matrix4} from '../dist/vendor/three.module.min.js';
import {fitPress} from '../dist/press-motion.js';
import {bindCounterShades,beginCounterShades,counterShade,lightCounter} from '../dist/counter-shade.js';
import {limbFit} from '../dist/limb-fit.js';

function plan(kind,x,width,depth,hand){
  return planRoom({x:-55,z:0,nx:0,nz:1,tx:hand,tz:0,width,skew:hand*.52,
    returns:[{side:1,length:2.08}],place:{x,z:0,kind,name:'Test'}},(_,z)=>z>=-depth);
}

test('garment trades keep a clear public counter, even on narrow corners',()=>{
  const houses=new Set();
  for(const kind of ['tailor','cleaners','laundromat']){
    for(let x=11;x<16;x++)for(const [w,d] of [[4,4],[5,8],[6,6],[7,14],[9,14]])for(const h of [-1,1]){
      const r=plan(kind,x,w,d,h),label=[kind,x,w,d,h].join(' '),f=r.finish;
      houses.add(f.care);
      assert.ok(r.register && counterPath(r),label);
      assert.equal(r.staff[r.register.clerk].board,undefined,label);
      const fixtures=r.things.filter(t=>t.solid);
      for(const [i,a] of fixtures.entries())for(const b of fixtures.slice(i+1)){
        assert.ok(Math.abs(a.a-b.a)>=(a.w+b.w)/2-.02 || Math.abs(a.b-b.b)>=(a.d+b.d)/2-.02,
          label+' '+a.shape+' / '+b.shape);
      }
      if(f.tailoring){
        assert.ok(r.shopScenes.some(t=>t.id==='tailor-table'),label);
        assert.ok(r.things.some(t=>t.shape==='sewingMachine'),label);
      }
      if(w===7 && kind==='cleaners')assert.ok(r.staff.some(t=>t.board),label);
      if(w===7 && f.wash)assert.ok(fixtures.some(t=>t.shape==='laundryCart'),label);
      for(const p of f.prints){
        if(p.side===1)assert.ok(p.b-p.h*.5>2.08,label);
        assert.ok(Math.abs(p.a)+(p.side?0:p.h*.5)<=w/2+.01 && p.up+p.h<3.1,label);
      }
    }
  }
  assert.equal(houses.size,10);
});

test('an attendant can get out from behind a central change desk and around the machines',()=>{
  for(const width of [5,7,9]){
    const place={x:0,z:0,kind:'laundromat',id:'X',name:'X'};
    const plan=planRoom({x:10,z:0,nx:0,nz:1,tx:1,tz:0,width,place});
    assert.equal(plan.finish.care,'spin');
    const view={plan,floor:0,actors:[],occupied:new Set()};
    populateShop(view);
    const actor=view.clerk;
    fleeShop(view,actor,0);
    for(let i=0;i<250 && !actor.gone;i++)stepEscape(view,actor,.05);
    assert.ok(actor.gone && actor.z>=1.24,'width '+width);
  }
});

test('only the insides of working drums move, within their own openings in a sheared room',()=>{
  for(const h of [-1,1]){
    const r=plan('laundromat',11,7,14,h),floor=5.37,g=buildRoom(r,floor);
    try{
      const washers=r.things.filter(t=>t.shape==='laundryMachine');
      const a=g.getObjectByName('Joinery, furniture and merchandise').geometry.attributes.position;
      const before=a.array.slice();
      for(const dt of [.123,3.39,5.67,12.35]){
        a.clearUpdateRanges();
        g.userData.turnFixtures(dt);
        assert.ok(a.updateRanges.length>2 && a.updateRanges.length<32);
        let count=0;
        for(let i=0;i<before.length;i+=3){
          if(a.array[i]===before[i] && a.array[i+1]===before[i+1] && a.array[i+2]===before[i+2])continue;
          count++;
          const p=roomLocal(r,a.array[i],a.array[i+2]),y=a.array[i+1]-floor;
          const origin=roomLocal(r,before[i],before[i+2]);
          assert.ok(Math.abs(p.a-origin.a)<.0001);
          assert.ok(washers.some(t=>Math.abs(p.b-t.b)<t.d*.5 && Math.abs(p.a-t.a)<.5 && y>.028 && y<t.h));
        }
        assert.ok(count>1000 && count<a.count*.25);
      }
    }finally{g.userData.dispose();}
  }
});

test('the pressing hand stays on the handle, the free hand on the linen, across builds and lots',()=>{
  const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));
  const binary=name=>Uint8Array.from(read(name)).buffer;
  const meta=JSON.parse(read('motion.json'));
  const motion=writeMovements(createMotion(meta,new Int16Array(binary('motion.bin'))));
  const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),
    binary('human/parts.bin'),meta,name=>binary('human/'+name+'.bin'));
  for(const height of [1.51,1.77,1.95]){
    const rig=human.build({height},{detail:'far'}).rig;
    for(const hand of [-1,1]){
      const v={plan:plan('cleaners',13,7,14,hand),actors:[],floor:7.251};
      populateShop(v);
      const actor=v.actors.find(t=>t.pressing),board=actor.pressing;
      const matrix=new Matrix4().makeRotationY(actor.heading).setPosition(actor.x,actor.y,actor.z);
      let low=Infinity,high=-1;
      for(let k=0;k<=140;k++){
        const time=k*.048,pose=fitPose(motion,rig,motion.sample('idle',time));
        const {point,hold,reach}=fitPress(rig,pose,board,matrix,time);
        assert.ok(hold.actual.distanceTo(hold.goal)<.005);
        assert.ok(reach.actual.distanceTo(reach.goal)<.005);
        for(const side of ['l','r']){
          const wrist=limbFit(rig,pose).frame(rig.index.get('hand_'+side)).p;
          assert.ok(wrist.applyMatrix4(matrix).y>board.y+.013);
        }
        low=Math.min(low,point.y-board.y);high=Math.max(high,point.y-board.y);
      }
      assert.ok(Math.abs(low-.12)<.001 && high>.206);
    }
  }
});

test('contacts clear between frames and stay in one shop’s coordinate system',()=>{
  const room=plan('cleaners',12,7,14,-1),other=plan('tailor',15,7,14,1);
  const material=()=>({uniforms:{}}),one=material(),two=material();
  bindCounterShades(one,room);bindCounterShades(two,other);
  beginCounterShades();lightCounter(room,1.5);lightCounter(other,2);
  counterShade(0,{x:-55-(.842+room.skew*3),z:-3,y:2.47},.062);
  assert.equal(one.uniforms.handCount.value,1);
  assert.equal(two.uniforms.handCount.value,0);
  const contact=one.uniforms.handShades.value[0];
  assert.ok(Math.abs(contact.x-.842)<.0001 && Math.abs(contact.y-.97)<.0001 && contact.z===3);
  beginCounterShades();
  assert.equal(one.uniforms.handCount.value,0);
});
