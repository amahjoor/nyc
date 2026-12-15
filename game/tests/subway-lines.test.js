import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {elevatedIndex,elevatedLinks} from '../dist/subway-lines.js';
import {raisedStation} from '../dist/subway-space.js';

const data=JSON.parse(readFileSync(new URL('../dist/transit.json',import.meta.url)));
const links=elevatedLinks(data),index=elevatedIndex(links);

test('opposite services and express patterns share one raised alignment',()=>{
  const has=(a,b)=>links.filter(pair=>[pair.a,pair.b].includes(data.platforms[a]) && [pair.a,pair.b].includes(data.platforms[b])).length;
  assert.equal(has('R03','R04'),1);
  assert.equal(has('R04','R05'),1);
  assert.equal(has('707','712'),0);
  for(let i=707;i<712;i++)assert.equal(has(String(i),String(i+1)),1);
  assert.equal(has('R22','R23'),0);
  assert.ok(links.length>130 && links.length<160);
  assert.ok([...index.served].every(p=>raisedStation(p.structure)));
  assert.deepEqual(elevatedIndex(elevatedLinks(null)).nearby(0,0,100),[]);
});

test('every span meets the train path at both ends and both platforms are in the street index',()=>{
  let count=0;
  for(const link of links){
    const {a,b,path}=link;
    const pieces=index.nearby(a.x,a.z,path.length+150).filter(p=>p.link===link).sort((u,v)=>u.start-v.start);
    assert.ok(pieces.length>0);
    let prev=a;
    for(const span of pieces){
      const {left,right}=span;
      assert.ok(Math.hypot(prev.x-left.x,prev.z-left.z)<.001);
      const d=Math.hypot(right.x-left.x,right.z-left.z);
      assert.ok(d>1 && d<18.1);
      const target=path.at(span.end*path.length);
      assert.ok(Math.hypot(target.x-right.x,target.z-right.z)<.001);
      prev=right;count++;
    }
    assert.ok(Math.hypot(prev.x-b.x,prev.z-b.z)<.001);
    assert.ok(index.nearby(b.x,b.z,20).includes(pieces.at(-1)));
  }
  assert.ok(count>5000);
});
