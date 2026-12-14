import test from 'node:test';
import assert from 'node:assert/strict';
import {roomModel} from '../dist/room-model.js';
import {counterSheet} from '../dist/fresh-catch.js';
import {refrigeratedCase,caseStock} from '../dist/provision-cases.js';

test('a small case still has a mixed counter and each pan gets its own ticket',()=>{
  const model=()=>roomModel({tx:1,tz:0,nx:0,nz:1,x:0,z:0},0,counterSheet);
  for(const sea of [false,true])for(const w of [.82,2.019])for(const face of [[0,-1],[1,0],[-1,0]]){
    const m=model(),glass=model(),tags=[];
    const t={a:0,b:0,face,w:face[0]?.858:w,d:face[0]?w:.858,more:{index:0,seed:2}};
    refrigeratedCase(m,glass,t,{sea,provision:sea?'shore':'prime',feature:'#5a2c32',second:'#dbdbdd'},tags);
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

test('each shop leads with its own selection and covers all four trays in two cases',()=>{
  const kinds=['prime','village','salumeria','farm','ice','shore','fry','dock'];
  const lineups=new Set();
  for(const provision of kinds)for(const seed of [0,256]){
    for(const n of [2,3,4]){
      const trays=[0,1].flatMap(j=>Array.from({length:n},(_,i)=>caseStock({provision,seed},j,n,i)));
      assert.equal(new Set(trays).size,4);
      assert.notEqual(trays[n-1],trays[n]);
      if(n===4 && seed===0)lineups.add(trays.slice(0,n).join(','));
    }
  }
  assert.equal(lineups.size,kinds.length);
});
