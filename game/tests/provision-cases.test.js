import test from 'node:test';
import assert from 'node:assert/strict';
import {roomModel} from '../dist/room-model.js';
import {counterSheet} from '../dist/fresh-catch.js';
import {refrigeratedCase} from '../dist/provision-cases.js';

test('a small case still has a mixed counter and each pan gets its own ticket',()=>{
  const model=()=>roomModel({tx:1,tz:0,nx:0,nz:1,x:0,z:0},0,counterSheet);
  for(const sea of [false,true])for(const w of [.82,2.019])for(const face of [[0,-1],[1,0],[-1,0]]){
    const m=model(),glass=model(),tags=[];
    const t={a:0,b:0,face,w:face[0]?.858:w,d:face[0]?w:.858,more:{index:0,seed:2}};
    refrigeratedCase(m,glass,t,{sea,feature:'#5a2c32',second:'#dbdbdd'},tags);
    assert.equal(tags.length,w>2?4:2);
    assert.equal(tags[0].title,sea?'Market fish':'Sirloin');
    assert.equal(tags[1].title,sea?'Salmon':'Chicken breast');
    const spots=new Set(tags.map(p=>p.point(p.x,p.v,p.y).join(',')));
    assert.equal(spots.size,tags.length);
    for(const batch of [m,glass]){
      const g=batch.buildGeometry();
      assert.ok(g.attributes.position.array.every(Number.isFinite));
      g.computeBoundingBox();
      const {min,max}=g.boundingBox;
      // The front grille projects 17.5 mm, side rails just 1 mm.
      const across=face[0]?'z':'x',depth=face[0]?'x':'z';
      assert.ok(min[across]> -w/2-.002 && max[across]<w/2+.002);
      assert.ok(min[depth]>-.448 && max[depth]<.448);
      assert.ok(min.y>=0 && max.y<=1.25);
      g.dispose();
    }
  }
});
