import test from 'node:test';
import assert from 'node:assert/strict';
import {CreatorCareer,CLIP_LIMIT,clipScope,clipFollows,clipIncome,clipViews} from '../dist/creator-career.js';

const take=i=>({id:'loop-take-'+i,theme:'food',seconds:9,motion:.45,light:.89,detail:.98,place:'Mott Street'});

test('Loop rejects invalid cuts, keeps a bounded shelf and restores without media in the save',()=>{
  const c=new CreatorCareer();
  assert.equal(c.saveDraft({...take(1),seconds:2}),false);
  assert.ok(c.saveDraft({...take(1),frames:'untrusted'}));
  assert.equal(c.space,false);
  assert.ok(!c.publish({id:take(1).id,start:8}));
  assert.ok(!c.publish({id:take(2).id,end:8}));
  const saved=c.record();
  assert.ok(!('frames' in saved.draft));
  c.restore(saved);
  const p=c.publish({id:take(1).id,title:'Street\nfood',start:1.5,end:5});
  assert.equal(p.length,3.5);
  assert.equal(p.title,'Street food');
  assert.ok(!c.saveDraft(take(1)));
  for(let i=1;i<CLIP_LIMIT;i++){
    assert.ok(c.saveDraft(take(i+1)));
    assert.ok(c.publish({id:take(i+1).id}));
  }
  assert.ok(!c.saveDraft(take('extra')));
  assert.ok(c.remove(p.id) && !c.remove(p.id) && c.space);
  assert.equal(clipScope({style:'bar'}),'food');
});

test('a reload during a release cannot pay twice and a slow frame collects all missed waves',()=>{
  const c=new CreatorCareer(),d=new CreatorCareer();
  c.saveDraft(take(0));
  const post=c.publish(take(0));
  c.step(42.1);
  assert.ok(c.views>0 && c.views<post.reach);
  const first=c.cashOut({cash:0});
  d.restore(JSON.parse(JSON.stringify(c.record())));
  c.step(500);
  for(let i=0;i<205;i++)d.step(1);
  assert.equal(d.followers,clipFollows(post));
  assert.equal(d.views,clipViews(post));
  const sim={cash:1.5};
  assert.equal(first+d.cashOut(sim),clipIncome(post));
  assert.equal(d.cashOut(sim),0);
  assert.equal(sim.cash,1.5+c.balance);
  d.step(4);assert.equal(d.balance,0);
});

test('people recognize a successful creator individually and give conversations space',()=>{
  const c=new CreatorCareer();
  c.saveDraft(take(0));c.publish(take(0));
  assert.ok(!c.recognition('someone'));
  c.step(400);c.followers=10000;
  let first;
  for(let i=0;i<40;i++)if(c.recognition('neighbor-'+i)){first=i;break;}
  assert.ok(first!=null);
  for(let i=0;i<40;i++)assert.ok(!c.recognition('neighbor-'+i));
  c.step(49);
  assert.ok(!c.recognition('neighbor-'+first));
  assert.ok(Array.from({length:40},(_,i)=>i).some(i=>c.recognition('neighbor-'+i)));
});
