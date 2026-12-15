import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {elevatedIndex,elevatedLinks} from '../dist/subway-lines.js';
import * as THREE from '../dist/vendor/three.module.min.js';
import {StreetObjects} from '../dist/street-objects.js';
import {viaductView} from '../dist/subway-viaduct.js';
import {indexKerbs} from '../dist/kerb-index.js';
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

test('on the tightest curves both outer girders share a horizontal joint with the track centre',()=>{
  function edge(span,end,x){
    const p=end?span.right:span.left;
    const z=x*(end?span.far:span.near),c=Math.cos(span.angle),s=Math.sin(span.angle);
    return {x:p.x+c*x+s*z,z:p.z-s*x+c*z};
  }
  for(const link of links){
    const spans=index.nearby(link.a.x,link.a.z,link.path.length+150).filter(s=>s.link===link).sort((a,b)=>a.start-b.start);
    for(let i=1;i<spans.length;i++)for(const side of [-2.88,2.88]){
      const left=edge(spans[i-1],true,side),right=edge(spans[i],false,side);
      assert.ok(Math.hypot(right.x-left.x,right.z-left.z)<.0001);
    }
  }
});

test('piers sit behind both kerbs, skip crossings and steps and retire with the local spans',()=>{
  const group=new THREE.Group(),objects=new StreetObjects();
  const view=viaductView(group,objects,()=>8);
  const a={x:0,z:-45},b={x:0,z:45};
  const spans=[-36,-18,0,18,36].map((z,i)=>({
    x:0,z,left:{x:0,z:z-9},right:{x:0,z:z+9},link:{a,b},near:0,far:0,start:i/5,end:(i+1)/5
  }));
  const kerbs=indexKerbs([-1,1].map(side=>({points:[[8*side,-36],[8*side,36]],normals:[[-side,0]]})));
  view.update(spans,kerbs,[{x:-9,z:18}]);
  const deck=group.getObjectByName('Elevated spans');
  const caps=group.getObjectByName('Crossheads'),posts=group.getObjectByName('Kerbside piers');
  assert.equal(deck.count,5);
  assert.equal(caps.count,2);assert.equal(posts.count,4);
  const bodies=objects.groups.get('pier');
  assert.equal(bodies.length,4);
  for(const body of bodies){
    assert.ok(Math.abs(body.x)>=8+body.radius);
    assert.ok(body.z===0 || body.z===-18);
    assert.ok(body.fixed && body.height>5);
  }
  view.update(spans.slice(1,3),null,[]);
  assert.equal(deck.count,2);
  assert.equal(posts.visible,false);
  assert.equal(objects.groups.has('pier'),false);
  view.update(spans,kerbs,[]);
  assert.equal(posts.count,6);
  let disposed=0;
  for(const mesh of [deck,caps,posts])mesh.geometry.addEventListener('dispose',()=>disposed++);
  view.dispose();assert.equal(disposed,3);
  assert.equal(group.children.length,0);assert.equal(objects.groups.has('pier'),false);
});
