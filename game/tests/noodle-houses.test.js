import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {roomPoint} from '../dist/room.js';
import {shutIn} from '../dist/service-way.js';
import {counterPath} from '../dist/shop-life.js';
import {stationOf,plateUp,clearPlate} from '../dist/kitchen-line.js';
import {noodleHouse} from '../dist/noodle-houses.js';
import {wallPhotos} from '../dist/shop-prints.js';

const venues=[
  ['japanese','Omen Azen','hinoki'],['japanese','Ramen','ramen'],['japanese','Izakaya','izakaya'],
  ['japanese','Matcha','matcha'],['korean','Jongro','galbi'],['korean','Côte','grill'],
  ['korean','Tofu','hansik'],['korean','Yubu','bunsik']
];
function plan(kind,name,width,depth,hand=1){
  const x=-384.71,z=3829.11;
  return planRoom({x,z,nx:0,nz:1,tx:hand,tz:0,width,skew:hand*.41,
    returns:[{side:1,length:2.354}],place:{kind,name,x,z}},(_,q)=>q>=z-depth);
}
test('the refrigerated case, till and working board share the chef’s counter on either hand',()=>{
  assert.equal(noodleHouse({kind:'japanese',name:'Sushi'},4<<9),'sushi');
  for(const [kind,name,style] of venues)for(const hand of [-1,1])for(const [w,d] of [[4,4],[5.51,6],[5.91,8],[7,14]]){
    const r=plan(kind,name,w,d,hand),f=r.finish,v={plan:r};
    const label=[name,hand,w,d].join(' ');
    assert.equal(f.noodle,style,label);
    assert.ok(r.seats.length && counterPath(r) && !shutIn(r).length,label);
    const counter=r.things.find(t=>t.counter==='sushi');
    const board=stationOf(v,'sushi'),at=stationOf(v,'pass');
    assert.equal(board.thing.shape,'sushiStation');
    assert.ok(Math.abs(board.y-counter.h-.02)<.001,label);
    assert.equal(at.thing,counter);
    const trays=r.kitchen.pickup.map(()=>plateUp({view:v},{name:'Salmon roll'}));
    for(const tray of trays){
      assert.ok(Math.hypot(r.register.a-tray.a,r.register.b-tray.b)>.399,label);
      assert.ok(Math.abs(tray.a-counter.a)+.146<=counter.w*.5,label);
      assert.ok(Math.abs(tray.b-counter.b)+.146<=counter.d*.5,label);
    }
    if(trays.length>1)assert.ok(Math.hypot(trays[0].a-trays[1].a,trays[0].b-trays[1].b)>.35);
    assert.equal(plateUp({view:v},{name:'Salmon roll'}),null);
    for(const tray of trays)clearPlate({view:v},tray);
    const stations=['register','showcase','sushiStation'].map(k=>r.things.find(t=>t.shape===k));
    for(const o of stations){
      assert.ok(o && !o.solid && o.y===counter.h,label);
      assert.ok(Math.abs(o.a-counter.a)+o.w*.5<=counter.w*.5+.002,label);
      assert.ok(Math.abs(o.b-counter.b)+o.d*.5<=counter.d*.5+.002,label);
      for(const t of stations)if(t!==o){
        assert.ok(Math.abs(o.a-t.a)>=(o.w+t.w)/2 || Math.abs(o.b-t.b)>=(o.d+t.d)/2,label);
      }
    }
    for(const t of r.things.filter(t=>t.plateOffset)){
      assert.equal(f.grill,true);
      assert.ok(Math.abs(t.plateOffset)>.235+.145 && Math.abs(t.plateOffset)<t.w*.5-.145);
    }
    for(const picture of wallPhotos(r).prints){
      assert.ok(picture.b-picture.h/2>(picture.side>0?2.354:0)&&picture.b+picture.h/2<r.depth,label);
      assert.ok(picture.tile>=0&&picture.tile<=11,label);
    }
    if(w===7 && hand===1){
      const g=buildRoom(r,0);
      try{
        const mesh=g.getObjectByName('Joinery, furniture and merchandise');
        assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite) && mesh.geometry.index.count/3<98000);
      }finally{g.userData.dispose();}
    }
  }
});

test('the rolling mat curls about the filling and opens back out in the cook’s local frame',()=>{
  for(const [kind,name,style] of [['japanese','Omen Azen','sushi'],['korean','Cote','kimbap']]){
    const room=plan(kind,name,7,14,-1),floor=29.8,group=buildRoom(room,floor);
    const spot=stationOf({plan:room},'sushi');
    const [x,z]=roomPoint(room,spot.a,spot.b);
    try{
      let last;
      for(const action of ['spread','place','roll','slice']){
        const mesh=group.userData.cookAt(spot,'board','#ffffff',{at:'sushi',style,action});
        if(last)assert.equal(last.parent,null);
        last=mesh;
        const attr=mesh.geometry.attributes.position,arr=attr.array;
        assert.ok(arr.length>2400 && mesh.material===group.getObjectByName('Joinery, furniture and merchandise').material);
        const turn=2.321,fn=mesh.userData.makisu;
        const heights=[];
        for(const t of [0,.21,.53,.712,.89,1]){
          fn(t,turn);
          let high=0;
          for(let j=0;j<arr.length;j+=3){
            const u=arr[j]-x,v=arr[j+2]-z,h=arr[j+1]-floor-spot.y;
            if(action==='place' && t<.8)assert.ok(Math.hypot(u,v)<.461);
            else{
              assert.ok(Math.abs(u*Math.cos(turn)-v*Math.sin(turn))<.129);
              assert.ok(Math.abs(u*Math.sin(turn)+v*Math.cos(turn))<.145);
            }
            assert.ok(h>-.003 && h<.188);
            high=Math.max(h,high);
          }
          heights.push(high);
        }
        if(action==='roll'){
          assert.ok(heights[3]>.071 && heights[5]<.068);
          const end=arr.slice();
          fn(.04,turn+1);
          fn(1,turn);
          assert.deepEqual(arr,end);
        }
        if(action==='place')assert.ok(heights[2]>heights[5]+.109);
      }
      group.userData.cookAt(spot,null);
      assert.equal(last.parent,null);
    }finally{group.userData.dispose();}
  }
});
