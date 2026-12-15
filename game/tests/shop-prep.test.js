import test from 'node:test';
import assert from 'node:assert/strict';
import { planRoom,buildRoom } from '../dist/interiors.js';
import { prepareFurnishings,shopWorkshop,unpackFurnishings } from '../dist/shop-prep.js';
import { giftMount } from '../dist/gift-mount.js';

const plan=(kind,tx=1)=>planRoom({
  place:{id:'prep-'+kind,kind,name:'Mercer',x:175,z:-31},
  x:175,z:-31,tx,tz:0,nx:0,nz:1,skew:.27,width:7.4,
},(_,z)=>z>-45);

function transferRoom(room){
  const {result,transfer}=prepareFurnishings(structuredClone(room));
  const data=structuredClone(result,{transfer});
  assert.ok(transfer.every(b=>b.byteLength===0));
  return data;
}

const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
test('background details produce the same geometry, surface channels and moving parts as a direct visit',()=>{
  for(const [kind,tx] of [['pizza',1],['gifts',-1],['coffee',1],['shoes',-1],['laundromat',1],['grocery',-1],['bikes',1],['cosmetics',-1],
    ['toys',-1],['pets',1],['furniture',-1],['cinema',1],['theatre',-1]]){
    const room=plan(kind,tx);
    const data=transferRoom(room);
    const a=buildRoom(room,0,{streetView:true});
    const b=buildRoom(room,0,{streetView:true,furnishings:unpackFurnishings(room,data)});
    try{
      for(const root of [a,b])root.userData.turnFixtures?.(.32);
      const compare=(m,n)=>{
        assert.equal(m.name,n.name,kind);
        assert.equal(m.children.length,n.children.length,kind);
        if(m.geometry){
          const g=m.geometry,h=n.geometry;
          for(const [key,attr] of Object.entries(g.attributes)){
            const copy=h.attributes[key];
            assert.equal(attr.itemSize,copy.itemSize);
            assert.equal(attr.normalized,copy.normalized);
            assert.ok(bytes(attr.array).equals(bytes(copy.array)),kind+' '+key);
          }
          if(g.index)assert.ok(bytes(g.index.array).equals(bytes(h.index.array)),kind);
        }
        m.children.forEach((child,i)=>compare(child,n.children[i]));
      };
      const name='Joinery, furniture and merchandise';
      compare(a.getObjectByName(name),b.getObjectByName(name));
      if(kind==='gifts'){
        const sample=room.things.find(t=>giftMount(room,t));
        const indices=b.getObjectByName(name).geometry.index.array,original=indices.slice();
        b.userData.giftAt(sample,false);
        assert.ok(!bytes(indices).equals(bytes(original)));
        b.userData.giftAt(sample,true);
        assert.ok(bytes(indices).equals(bytes(original)));
      }
    }finally{
      a.userData.dispose();
      b.userData.dispose();
    }
  }
});

test('one outstanding room at a time and no stale contents when a door is replanned',()=>{
  const requests=[];
  let stopped=false;
  const worker={postMessage:plan=>requests.push(plan),terminate(){stopped=true;}};
  const builder=shopWorkshop(()=>worker);
  const former=plan('barber'),current=plan('barber',-1);
  assert.equal(builder.ready(former),false);
  assert.equal(builder.ready(current),false);
  assert.equal(builder.take(current),null);
  assert.equal(requests.length,1);
  worker.onmessage({data:transferRoom(former)});
  assert.equal(builder.take(current),null);
  assert.equal(builder.ready(current),false);
  assert.equal(requests.length,2);
  worker.onmessage({data:transferRoom(current)});
  assert.ok(builder.ready(current));
  assert.ok(builder.take(current));
  assert.equal(builder.take(current),null);
  builder.dispose();
  assert.equal(stopped,true);
});

test('blocked, stalled or failed workers leave the local room builder available',()=>{
  let t=0;
  const denied=shopWorkshop(()=>{throw Error('disabled');});
  assert.ok(denied.ready({}));
  for(const mode of ['stalled','error','clone','empty']){
    let stops=0;
    const worker={postMessage(){},terminate(){stops++;}};
    const builder=shopWorkshop(()=>worker,()=>t);
    const item={};
    assert.equal(builder.ready(item),false);
    if(mode==='stalled')t+=5100;
    if(mode==='error')worker.onerror();
    if(mode==='clone')worker.onmessageerror();
    if(mode==='empty')worker.onmessage({data:null});
    assert.ok(builder.ready(item));
    assert.equal(builder.take(item),null);
    assert.equal(stops,1);
    builder.dispose();
    assert.equal(stops,1);
  }
});
