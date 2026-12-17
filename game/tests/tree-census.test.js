import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {treeCensus} from '../dist/tree-census.js';
import {tiles} from '../dist/tree-census/index.js';
import {createStreetSource,projectPoint} from '../dist/streetscape.js';

function local(url){
  const data=readFileSync(new URL('../dist/'+url,import.meta.url));
  return {ok:true,arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)};
}

test('neighbouring 500m cells share one tile and keep every measured tree in the correct cell',async()=>{
  let requests=0,total=0;
  const census=treeCensus(url=>{requests++;return local(url);});
  for(const key of tiles){
    const [i,j]=key.split('_').map(Number);
    await Promise.all(Array.from({length:64},async(_,n)=>{
      const x=8*i+n%8,z=8*j+Math.floor(n/8);
      const trees=await census(x+','+z);
      for(const t of trees){
        assert.ok(Math.floor(t.x/500)===x && Math.floor(t.z/500)===z);
        assert.ok(t.girth>=.08 && t.girth<=1.4 && typeof t.species==='string');
      }
      total+=trees.length;
    }));
  }
  assert.equal(total,652173);
  assert.equal(requests,tiles.size);
});

test('a Bronx pin oak is present offline and cancelling a neighbour does not cancel the shared transfer',async()=>{
  const [x,z]=projectPoint(-73.88917503,40.81646683);
  const key=Math.floor(x/500)+','+Math.floor(z/500);
  let count=0;
  const source=createStreetSource({fetcher:async url=>{count++;return local(url);},live:false});
  const c=new AbortController(),a=source.trees(key,c.signal),b=source.trees(key);
  c.abort();
  await assert.rejects(a,{name:'AbortError'});
  const trees=await b;
  assert.equal(count,1);
  assert.ok(trees.some(t=>Math.hypot(t.x-x,t.z-z)<.012 && t.species==='pin oak' && t.girth===24*.0254));
});

test('damaged copies fall back gracefully and are retried',async()=>{
  let n=0;
  const source=createStreetSource({live:false,fetcher:url=>++n===1?{ok:true,arrayBuffer:async()=>new ArrayBuffer(12)}:local(url)});
  assert.equal(await source.trees('0,-1'),null);
  assert.ok((await source.trees('0,-1')).length>50);
});
