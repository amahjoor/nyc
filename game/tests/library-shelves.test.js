import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {roomPoint} from '../dist/room.js';
import {bindings,jackets,spines,bookInReach,readingView} from '../dist/library-shelves.js';

function branch(x,pane){
  return planRoom({x,z:0,nx:0,nz:1,tx:x%2?-1:1,tz:0,width:7,skew:x%3?.23:-.295,
    returns:[{side:-1,length:pane},{side:1,length:pane}],
    place:{kind:'library',name:'Reading Room',x,z:0}},(_,z)=>z>=-13);
}
const shelves=room=>room.things.filter(t=>t.shape==='stacks'&&t.more.display);
test('both sides of an oblique room show the correct hardbacks above the shelf in one furniture draw',()=>{
  const seen=new Set();
  for(let i=0;i<8;i++){
    const room=branch(i,4),model=buildRoom(room);
    try{
      assert.equal(room.finish.sheet,3,'historical photographs remain on the walls');
      const furniture=[];
      model.traverse(item=>{if(item.name==='Joinery, furniture and merchandise')furniture.push(item);});
      assert.equal(furniture.length,1);
      const g=furniture[0].geometry,{position:p,uv}=g.attributes;
      assert.ok(g.index.count/3<49000);
      let books=0;
      const picks=new Set();
      for(let j=0;j+3<uv.count;j++){
        const l=uv.getX(j),b=uv.getY(j),r=uv.getX(j+2),t=uv.getY(j+2);
        if(l<0)continue;
        if(spines.some(box=>box[0]===l&&box[1]===b&&box[2]===r&&box[3]===t))books++;
        const pick=jackets.findIndex(box=>box[0]===l&&box[1]===b&&box[2]===r&&box[3]===t);
        if(pick<0)continue;
        const bay=shelves(room).find(t=>t.more.display.pick===pick);
        assert.ok(bay);
        const facing=bay.face[0]*room.tx;
        assert.ok(facing*(p.getZ(j)-p.getZ(j+1))>.14,'print is readable from aisle');
        assert.ok(p.getY(j+2)-p.getY(j)>.235);
        assert.ok(p.getY(j+2)<bay.h-.052);
        assert.ok(!picks.has(pick));
        picks.add(pick);
        seen.add([facing,bay.h>1].join('/'));
      }
      assert.ok(books>90);
      assert.equal(picks.size,shelves(room).length);
    }finally{model.userData.dispose();}
  }
  assert.equal(seen.size,4);
});

test('G selects the facing edition within reach and retains general browsing at a desk or in the aisle',()=>{
  const seen=new Set();
  for(let i=0;i<48;i++){
    const room=branch(i,i%3?7:0);
    for(const t of shelves(room)){
      const {offset,pick}=t.more.display,side=t.face[0];
      const a=t.a+side*(t.w/2-.07),b=t.b-side*offset;
      const [targetX,targetZ]=roomPoint(room,a,b);
      room.a=a+side*.82;
      room.b=b+(i%2?.14:-.14);
      const [x,z]=roomPoint(room,room.a,room.b);
      const player={angle:Math.atan2(targetX-x,targetZ-z)};
      const sim={room,player};
      assert.equal(bookInReach(sim),bindings[pick]);
      assert.equal(bookInReach({...sim,seat:{}}),null);
      player.angle+=Math.PI;
      assert.equal(bookInReach(sim),null);
      player.angle-=Math.PI;
      room.a+=side*1.2;
      assert.equal(bookInReach(sim),null);
      seen.add(pick);
    }
  }
  assert.equal(seen.size,bindings.length);
  assert.equal(bookInReach({room:null}),null);
});

test('physical reading needs a clear footprint and a free hand, or the reserved reading desk',()=>{
  const room=branch(4,0);
  room.floor=6.8;
  const t=shelves(room)[2],side=t.face[0];
  const face=t.a+side*t.w/2;
  const [x,z]=roomPoint(room,face,t.b);
  const at=distance=>{
    const [a,b]=roomPoint(room,face+side*distance,t.b);
    return {x:a,z:b,angle:Math.atan2(x-a,z-b)};
  };
  const player=at(.67);
  assert.equal(readingView({room,player}),'held');
  assert.equal(readingView({room,player:at(.37)}),null);
  assert.equal(readingView({room,player:{...player,carry:'tea'}}),null);
  assert.equal(readingView({room,player,seat:{}}),null);
  assert.equal(readingView({room,player,seat:{reading:{}}}),'desk');
});
