import test from 'node:test';
import assert from 'node:assert/strict';
import {CORE_STORES,coreFront} from '../dist/core-stores.js';
import {planCore,HELIX,GRAND} from '../dist/core-layout.js';
import {corePhones} from '../dist/core-products.js';
import {walkCore,coreLevel,coreStreetLevel} from '../dist/core-walk.js';
import {homeFlight} from '../dist/home-stairs.js';

function visit(id){
  const p=CORE_STORES.find(p=>p.core.id===id),r=planCore(coreFront(p));
  Object.assign(r,{a:0,b:.38});
  let before=coreLevel(r);
  assert.equal(before,r.core.entryY);
  function step(x,z){
    const at=walkCore(r,r,x,z),after=coreLevel(r,at);
    assert.ok(Math.abs(before-after)<.22,p.name+' vertical jump from '+before+' to '+after);
    assert.ok(Math.hypot(at.a-r.a,at.b-r.b)<.18,p.name+' horizontal jump');
    before=after;
    Object.assign(r,at);
    assert.equal(after,coreLevel(r));
  }
  function go(a,b){
    for(let i=0;i<660;i++){
      const x=a-r.a,z=b-r.b,scale=Math.max(1,Math.hypot(x,z)/.083);
      if(Math.hypot(x,z)<.0001)return;
      step(x/scale,z/scale);
    }
    assert.fail(p.name+' stuck at '+[r.a,r.b]+' en route to '+[a,b]);
  }
  return {r,step,go};
}

test('Core showrooms leave staff and display furniture room to stand and stock the full range',()=>{
  for(const p of CORE_STORES){
    const r=planCore(coreFront(p)),solids=r.things.filter(t=>t.solid);
    const samples=r.things.filter(t=>t.shape==='phone');
    assert.equal(new Set(samples.map(t=>t.more.sku)).size,corePhones.length,p.name);
    for(const [i,t] of solids.entries()){
      for(const u of solids.slice(i+1).concat(r.staff.map(s=>({...s,w:.61,d:.61,shape:'employee'})))){
        if(t.shape==='coreRail' && t.shape===u.shape)continue;
        assert.ok(Math.abs(t.a-u.a)>=(u.w+t.w)/2 || Math.abs(t.b-u.b)>=(u.d+t.d)/2,
          [p.name,t.shape,u.shape,t.a,t.b,u.a,u.b].join(' '));
      }
    }
    assert.equal(r.staff[r.register.clerk].checkout,true);
  }
});

test('both directions of the Fifth Avenue spiral follow the same treads with no street exit below grade',()=>{
  const {r,go,step}=visit('fifth');
  go(0,1);go(-HELIX.r,1);go(-HELIX.r,HELIX.b-.03);
  step(0,.06);
  function arc(sign){
    let count=0;
    while(r.arc!=null && count++<300){
      assert.ok(homeFlight(r));
      step(Math.sin(r.arc)*sign*.07,Math.cos(r.arc)*sign*.07);
    }
    assert.ok(count>150 && count<300);
  }
  arc(1);
  assert.equal(coreLevel(r),0);
  assert.equal(coreStreetLevel(r),false);
  go(-4,HELIX.b-HELIX.r);go(-4,10);go(-4,HELIX.b-HELIX.r);go(-.02,HELIX.b-HELIX.r);
  step(.04,0);arc(-1);
  assert.equal(coreStreetLevel(r),true);
  assert.ok(Math.abs(r.cameraTurn)<.001);
  go(-HELIX.r,1);go(0,.28);
});

test('the terminal clock blocks the concourse, and only the east steps lead up to Core',()=>{
  const {r,go,step}=visit('grand');
  go(0,20);for(let i=0;i<300;i++)step(0,.08);
  assert.ok(r.b<GRAND.b);
  go(7,25);go(7,GRAND.b);go(16,GRAND.b);
  assert.ok(homeFlight(r));
  go(21,GRAND.b);assert.equal(coreLevel(r),0);
  go(8,GRAND.b);assert.equal(coreLevel(r),-GRAND.rise);
});

test('glass stairs serve every retail level and return to the same door',()=>{
  for(const id of ['soho','wtc','west14']){
    const {r,go}=visit(id),{start,end,a=0,levels=1,rise}=r.core.gallery;
    go(0,2);go(a,2);
    const around=id==='wtc'?a-2.2:a+2.49;
    for(let i=0;i<levels;i++){
      if(i){go(around,end+1);go(around,2);go(a,2);}
      go(a,start+1);assert.ok(homeFlight(r));
      go(a,end+1);
      assert.equal(coreLevel(r),rise*(i+1));
      assert.equal(coreStreetLevel(r),false);
    }
    for(let i=levels;i>0;i--){
      go(a,2);
      if(i>1){go(around,2);go(around,end+1);go(a,end+1);}
    }
    assert.equal(coreStreetLevel(r),true);go(0,2);go(0,.28);
  }
});
