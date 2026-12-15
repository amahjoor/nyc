import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {populateShop} from '../dist/shop-life.js';
import {blocksShopEntry,roomLocal} from '../dist/room.js';
import {fitReader,readingBeat,bookLeaf} from '../dist/reading-motion.js';
import {SECTIONS,PAGE,STOCK} from '../dist/reading-props.js';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {createRig} from '../dist/body.js';
import {writeMovements} from '../dist/body-moves.js';
import {sheetSeats} from '../dist/seating.js';
import {limbFit} from '../dist/limb-fit.js';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {carriedItems} from '../dist/carried-items.js';

const kinds=['school','library','museum','college','firehouse','courthouse','police','hospital'];
function hall(kind,x,width,depth,pane=0){
  return planRoom({x,z:0,nx:0,nz:1,tx:x%2?1:-1,tz:0,width,skew:x%2?.29:-.31,
    returns:pane?[{side:x%3===0?-1:1,length:pane}]:[],
    place:{name:'Hall',kind,x,z:0}},(_,z)=>z>=-depth);
}

test('public halls keep an attendant, a seat and an entrance, including on narrow corner lots',()=>{
  for(const kind of kinds){
    const finishes=new Set();
    for(const [w,d,pane] of [[4,4,0],[4,6,5],[5.6,10,8],[6.2,13,12],[7,13,0]])for(let x=0;x<25;x++){
      const room=hall(kind,x,w,d,pane);
      assert.ok(room.staff.length===1 && room.seats.length>0,kind+' '+w+' '+x);
      const solids=room.things.filter(t=>t.solid);
      assert.ok(solids.find(t=>t.shape==='serviceDesk'));
      assert.ok(!solids.some(t=>blocksShopEntry(room,t)));
      for(const t of solids){
        assert.ok(!solids.some(q=>t!==q&&Math.abs(q.a-t.a)<(t.w+q.w)*.5-.01 &&
          Math.abs(q.b-t.b)<(t.d+q.d)*.5-.01),kind+' '+t.shape);
        if(t.shape==='stacks' && t.h>1 || ['lockers','honors'].includes(t.shape)){
          const window=room.returns.find(e=>e.side===Math.sign(t.a));
          assert.ok(t.b-t.d/2>=(window?.length||0));
        }
      }
      for(const p of room.finish.prints){
        const window=room.returns.find(e=>e.side===p.side);
        assert.ok(p.b-.75*p.h-.05>=(window?.length||0));
      }
      if(w===7&&!finishes.has(room.finish.hall)){
        const group=buildRoom(room);
        const {geometry}=group.getObjectByName('Joinery, furniture and merchandise');
        assert.ok(geometry.attributes.position.array.every(Number.isFinite));
        assert.ok(geometry.index.count/3<49000);
        group.userData.dispose();
        finishes.add(room.finish.hall);
      }
    }
    assert.ok(finishes.size>=2,kind);
  }
});

test('library readers leave an open seat and place their books on the right side of the desk',()=>{
  for(let x=0;x<24;x++){
    const room=hall('library',x,7,13,4);
    const view={plan:room,floor:6.11,actors:[],occupied:new Set()};
    populateShop(view);
    assert.ok(view.occupied.size<room.seats.length);
    const visitors=view.actors.filter(a=>a.reading);
    assert.ok(room.seats.some(seat=>seat.reading&&!view.occupied.has(seat)),'a player can use a desk');
    assert.ok(visitors.length>=1 && visitors.length<=3);
    for(const actor of visitors){
      assert.ok(actor.sitting && view.occupied.has(actor.spot));
      const desk=actor.spot.reading,local=roomLocal(room,actor.reading.x,actor.reading.z);
      assert.ok(Math.abs(local.a-desk.a)<.19 && Math.abs(local.b-desk.b)<.261);
      assert.ok(Math.abs(actor.reading.y-view.floor-desk.h-.005)<.0001);
    }
  }
});

test('a turning leaf keeps its width, has a front and reverse and lands on the next page',()=>{
  let previous;
  for(let i=0;i<=90;i++){
    const beat=readingBeat(i/30),points=[];
    const last=bookLeaf(beat,(_i,x,y)=>points.push({x,y}));
    assert.equal(points.length,SECTIONS);
    assert.ok(last.y>=STOCK && last.y<=STOCK+PAGE+.005);
    if(previous)assert.ok(Math.hypot(last.x-previous.x,last.y-previous.y)<.029);
    points.push(last);
    let length=0;
    for(let k=1;k<points.length;k++)length+=Math.hypot(points[k].x-points[k-1].x,points[k].y-points[k-1].y);
    assert.ok(Math.abs(length-PAGE)<1e-6);
    if(i===0 || i===90)assert.ok(Math.abs(last.x-(i===0?-PAGE:PAGE))<1e-5);
    previous=last;
  }
});

test('posed fingers track a page and the arm clears the edge through the turn',()=>{
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const bytes=readFileSync(new URL('../dist/motion.bin',import.meta.url));
  const motion=writeMovements(createMotion(meta,new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)));
  const props=carriedItems(3),world=new Matrix4().makeRotationY(.83).setPosition(3,8,71);
  const pos=new Vector3(0,.779,.566).applyMatrix4(world);
  for(const height of [1.56,1.78,1.93]){
    const rig=createRig(meta,{height}),scratch={q:[],pelvis:[0,0,0]};
    const transform=world.clone().multiply(new Matrix4().makeTranslation(0,.455,0));
    for(let i=0;i<=90;i++){
      const time=i/30,pose=fitPose(motion,rig,motion.sample('seatChair',time),scratch,sheetSeats.seatChair);
      props.begin();
      const {points}=fitReader(rig,pose,{...pos,clock:0,period:9},transform,time,props);
      assert.ok(points.every(({goal,actual})=>goal.distanceTo(actual)<.022));
      const chain=limbFit(rig,pose),joint=name=>chain.frame(rig.index.get(name)).p;
      for(const s of ['l','r']){
        const elbow=joint('lowerarm_'+s),wrist=joint('hand_'+s);
        for(let k=0;k<=10;k++){
          const p=elbow.clone().lerp(wrist,k/10);
          if(p.z>.341)assert.ok(p.y+.455>.774+.035,height+' '+i+' '+s);
        }
      }
    }
  }
  assert.equal(props.group.getObjectByName('readerPage').count,SECTIONS);
  assert.equal(props.group.getObjectByName('readerBook').count,1);
  props.dispose();
});
