import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {counterPath} from '../dist/shop-life.js';
import {shopAisle} from '../dist/room-walk.js';
import {blocksShopEntry,roomLocal} from '../dist/room.js';

function shop(x=0,width=7,d=13,name='Flowers'){
  const tx=x%2?1:-1;
  return planRoom({x,z:0,nx:0,nz:1,tx,tz:0,width,place:{kind:'florist',x,z:0,name,id:'branch'+x},skew:.227*tx,
    returns:[{side:tx,length:2.97}]},(_,z)=>z>=-d);
}

test('both sides of a flower counter connect to the door across a range of real room sizes',()=>{
  for(let i=0;i<130;i++){
    const r=shop(i,4+i%13*.41,4+i%9*1.09);
    const label=r.width+' x '+r.depth;
    const aisle=shopAisle({plan:r});
    assert.ok(counterPath(r)&&aisle.route(r.staff[0],{a:0,b:.77}),label);
    assert.ok(r.register&&r.things.some(t=>t.counter==='flowers'));
    assert.ok(r.things.some(t=>t.shape==='cooler'));
    if(r.finish.span>=2.276)assert.ok(Math.abs(r.register.a-r.finish.desk)>.73,label);
    for(const [j,t] of r.things.entries()){
      if(!t.solid)continue;
      assert.ok(!blocksShopEntry(r,t),label);
      for(const other of r.things.slice(j+1))if(other.solid)
        assert.ok(Math.abs(other.a-t.a)>=(t.w+other.w)/2||Math.abs(other.b-t.b)>=(t.d+other.d)/2,label);
    }
    for(const p of r.finish.prints){
      const from=r.returns.find(q=>q.side===p.side)?.length||0;
      assert.ok(p.b-p.h/2>from);
    }
  }
});

test('wholesale, nursery, design and neighborhood stock differ on the same floor',()=>{
  const signatures=new Set();
  for(const [name,type] of Object.entries({'Dutch Flower Line':'line','Foliage Paradise':'nursery','Mahir Events':'studio','Superior Florist':'market'})){
    const r=shop(2,9,13,name);
    assert.equal(r.finish.florist,type);
    signatures.add(JSON.stringify(r.things.map(t=>[t.a,t.b,t.d,t.display?.type])));
    const g=buildRoom(r);
    try{
      const geo=g.getObjectByName('Joinery, furniture and merchandise').geometry;
      assert.ok(geo.index.count/3<62000,name+' uses '+geo.index.count/3);
      const {position:p,uv}=geo.attributes;
      assert.ok(p.array.every(Number.isFinite)&&uv.array.every(Number.isFinite));
      const tiles=new Set();
      for(let i=0;i<p.count;i++)if(uv.getX(i)>=0)tiles.add(Math.floor(uv.getX(i)*4)+4*Math.floor(4-uv.getY(i)*4));
      assert.ok(tiles.size>=5);
    }finally{g.userData.dispose();}
  }
  assert.equal(signatures.size,4);
});

test('sliding a cooler door carries the handle and glass together without moving flowers',()=>{
  for(const x of [2,3]){
    const plan=shop(x,7),cooler=plan.things.find(t=>t.shape==='cooler');
    const g=buildRoom(plan);
    try{
      const mesh=g.getObjectByName('Joinery, furniture and merchandise'),glass=g.getObjectByName('Stemware');
      const view={plan,actors:[]},near={place:plan.place,a:cooler.a+cooler.w*.258,b:cooler.b-.846};
      const parts=[mesh,glass].map(m=>({pos:m.geometry.attributes.position,copy:m.geometry.attributes.position.array.slice()}));
      for(let i=0;i<7;i++)g.userData.slideCooler(view,near,.095);
      for(const {pos,copy} of parts)assert.deepEqual(pos.array,copy);
      for(let i=0;i<7;i++)g.userData.slideCooler(view,{room:near},.095);
      let travel;
      for(const {pos,copy} of parts){
        let moved=0;
        for(let j=0;j<pos.count;j++){
          const dist=Math.abs(pos.getX(j)-copy[j*3]);
          if(dist<.001)continue;
          const {b}=roomLocal(plan,copy[3*j],copy[3*j+2]);
          assert.ok(b<cooler.b-cooler.d/2+.031);
          travel??=dist;
          assert.ok(Math.abs(travel-dist)<.0001&&dist>.5);
          moved++;
        }
        assert.ok(moved>0);
      }
      for(let i=0;i<14;i++)g.userData.slideCooler(view,null,.1);
      for(const {pos,copy} of parts)assert.ok(pos.array.every((v,i)=>v===copy[i]));
    }finally{g.userData.dispose();}
  }
});
