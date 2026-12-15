import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {bindings,jackets,spines} from '../dist/library-shelves.js';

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
