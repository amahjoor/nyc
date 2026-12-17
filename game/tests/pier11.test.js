import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from '../dist/vendor/three.module.min.js';
import {createWaterfront} from '../dist/waterfront.js';
import {WATER_LEVEL} from '../dist/water.js';
import {pierPoint,pierHallParts,PIER_11} from '../dist/pier11.js';
import {monumentFootprints,replacedByMonument} from '../dist/monuments.js';

const piers=JSON.parse(readFileSync(new URL('../dist/landscape/piers.json',import.meta.url))).piers;
const at=(x,z)=>({x,z});
function setup(t){
  const scene=new Scene(),w=createWaterfront(scene,[],WATER_LEVEL);
  w.setPiers(piers);t.after(()=>w.dispose());return {w,scene};
}

test('a continuous deck connects the slips, ticket window, waiting room and upper ladder walkway',t=>{
  const {w}=setup(t);
  const ladder=w.ladderAt(-397.83,2238.34);
  assert.ok(ladder);
  assert.equal(w.deckAt(ladder.x+ladder.nx,ladder.z+ladder.nz),null);
  const walk=points=>{
    let prev;
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i],n=Math.ceil(Math.hypot(c-a,d-b)*12);
      for(let j=0;j<=n;j++){
        const u=a+(c-a)*j/n,v=b+(d-b)*j/n;
        const deck=w.deckAt(...pierPoint(u,v));
        assert.ok(deck,'gap at '+[u,v]);
        if(prev)assert.ok(Math.abs(prev.y-deck.y)<.19,'step at '+[u,v]);
        prev=deck;
        for(const {x,z,w,d,kind} of pierHallParts){
          const dx=Math.max(0,Math.abs(x-u)-w/2),dz=Math.max(0,Math.abs(z-v)-d/2);
          assert.ok(dx*dx+dz*dz>.33**2,'blocked by '+kind+' at '+[u,v]);
        }
      }
    }
  };
  walk([[2.88,49.4],[2.68,43.7],[2.27,42.12],[1.82,41.91],[1.64,40.84],[0,40.8],[0,36],[-5.38,36],
    [-5.32,75],[-13,74],[-13,40],[-15,39.5]]);
  walk([[-1.1,1],[-1.1,29],[0,33],[0,42],[0,65],[-1,72]]);
});

test('the solid 2014 survey envelope is replaced by just the actual furniture and supports',()=>{
  assert.equal(replacedByMonument(PIER_11.feature),true);
  assert.equal(monumentFootprints('339279'),null);
  const parts=monumentFootprints(PIER_11.feature);
  assert.equal(parts.length,pierHallParts.length);
  for(const [index,shape] of parts.entries()){
    const {x,z,w,d,h}=pierHallParts[index];
    assert.deepEqual(shape.polygon[0],pierPoint(x-w/2,z-d/2));
    assert.equal(shape.height,h);
    assert.ok(shape.baseElevation>WATER_LEVEL+1);
  }
});

test('the covered waiting area streams with the waterfront in four meshes',t=>{
  const {w,scene}=setup(t);
  const name='Wall Street • Pier 11';
  w.update(at(-418,2242),()=>0,1,false);
  const hall=scene.getObjectByName(name);
  assert.equal(hall.children.length,4);
  const triangles=hall.children.reduce((n,o)=>n+o.geometry.index.count/3,0);
  assert.ok(triangles<22000);
  hall.traverse(o=>{
    if(o.geometry)for (const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v));
  });
  let disposed=0;
  for(const o of hall.children)o.geometry.addEventListener('dispose',()=>disposed++);
  w.update(at(111,20),()=>0,1,false);
  assert.equal(scene.getObjectByName(name),undefined);
  assert.equal(disposed,4);
  w.setPiers([]);w.update(at(-418,2242),()=>0,1,false);
  assert.equal(scene.getObjectByName(name),undefined);
});
