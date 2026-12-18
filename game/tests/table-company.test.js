import test from 'node:test';
import assert from 'node:assert/strict';
import {Work} from '../dist/work.js';
import {contextFor} from '../dist/quick-talk.js';
import {neighbors} from '../dist/table-company.js';

function scene(id=1,bar=false){
  const a={a:-.78,b:3,da:1,db:0},b={a:.78,b:3,da:-1,db:0};
  if(bar){
    for(const s of [a,b])Object.assign(s,{da:0,db:1,a:s.a*.61,counterPlace:{a:s.a,b:3.6,bar:true}});
  }
  const room={x:0,z:0,floor:0,nx:0,nz:-1,tx:1,tz:0,place:{id:'mott',name:'Corner'},staff:[],
    kind:bar?'bar':'eat',seats:[a,b],things:bar?[]:[{shape:'table',a:0,b:3,w:1,d:1,h:.76,solid:true}]};
  const menu=['Wonton soup','Pork dumplings','Pineapple bun'].map(name=>({name,effect:'meal'}));
  const guest={id,shopIdentity:'guest-'+id,x:a.a,z:3,y:0,spot:a,seat:{weight:1},sitting:true,look:{height:1.77,member:id%10}};
  const view={plan:room,actors:[],visitors:new Set([guest]),floor:0,menu,occupied:new Set([a])};
  guest.visit={view,number:id,spot:a,item:menu[0],courseState:'menu'};
  const sim={room:{...room,a:b.a,b:b.b},doorway:view,elapsed:10,player:{x:b.a,z:3,y:0,age:26,mode:'walk'},
    stand(){this.seat.leaving=true;}};
  const w=new Work({sim,phone:()=>null,hours:()=>13,save(){}});
  const ctx=()=>contextFor(w,guest);
  const sit=()=>{sim.seat={x:b.a,z:3,weight:1};return w.welcomeAtTable()?.turn;};
  return {a,b,w,sim,room,view,menu,guest,sit,ctx};
}

test('a shared table is distinct from unrelated chairs and only adjacent bar stools count',()=>{
  const {w,guest,room,a,b,sim,view,sit}=scene();
  assert.ok(neighbors(room,a,b));
  assert.equal(w.focusAbout(guest).positive,'Ask to sit');
  view.occupied.add(b);
  assert.notEqual(w.focusAbout(guest).positive,'Ask to sit');
  view.occupied.delete(b);
  assert.ok(sit()?.text);
  assert.equal(w.welcomeAtTable(),undefined);
  assert.deepEqual(w.record.conversations[0].rows.map(r=>r.who),['them']);
  assert.ok(!neighbors(room,a,{...b,b:7}));
  const bar=scene(4,true);
  assert.ok(neighbors(bar.room,bar.a,bar.b));
  assert.ok(!neighbors(bar.room,bar.a,{...bar.b,a:1.68}));
  sim.seat=null;guest.sitting=false;
  assert.ok(!sit());guest.sitting=true;
  assert.ok(!w.welcomeAtTable(),'a late arrival cannot claim the player interrupted');
});

test('asking permission and ignoring a refusal lead to different table reactions',()=>{
  const reactions=new Set(),phrases=new Set();
  for(let i=1;i<=120;i++){
    const {w,guest,ctx,sit,sim}=scene(i);
    if(i%2===0)w.quickTurn(guest,'greet');
    const prior=ctx().table.m.permission;
    const turn=sit(),m=ctx().table.m;
    reactions.add(m.mood);phrases.add(turn.text);
    if(prior==='no'){
      assert.ok(turn.sharp);
      assert.equal(w.focusAbout(guest).positive,'Give them space');
      w.quickTurn(guest,'greet');
      assert.ok(sim.seat.leaving);
    }
    if(prior==='yes')assert.equal(m.mood,'invited');
    assert.ok(!w.welcomeAtTable());
  }
  for(const mood of ['warm','curious','wary','private','angry','invited'])assert.ok(reactions.has(mood),mood);
  assert.ok(phrases.size>=19);
});

test('conversation changes with real service and can change the dish before the order',()=>{
  let table;
  for(let i=1;i<60;i++){
    table=scene(i);
    table.w.quickTurn(table.guest,'greet');
    if(table.ctx().table.m.permission==='yes' && table.ctx().character.curiosity>0)break;
  }
  const {w,guest,sit,ctx,menu}=table;
  assert.equal(table.view.invitation.spot,table.b);
  assert.ok(sit());
  assert.equal(table.view.invitation,null);
  const before=w.quickTurn(guest,'greet');
  assert.match(before.text,/wonton soup/i);
  const suggest=w.chatOptions(guest).find(q=>q.startsWith('Have you thought'));
  assert.ok(suggest);
  const choice=w.spokenTurn(guest,suggest);
  assert.notEqual(guest.visit.item,menu[0]);
  assert.ok(choice.text.toLowerCase().includes(guest.visit.item.name.toLowerCase()));
  guest.visit.courseState='ordered';
  assert.ok(!w.chatOptions(guest).includes(suggest));
  assert.ok(w.quickTurn(guest,'greet').text.includes(guest.visit.item.name));
  guest.visit.courseState='served';
  assert.match(w.spokenTurn(guest,'How is the food?').text,/haven’t tried/);
  guest.visit.courseState='tasting';
  const tasting=w.quickTurn(guest,'greet');
  assert.ok(tasting.text.includes(guest.visit.item.name));
  assert.equal(w.focusAbout(guest).positive,'Follow up');
  const memory=ctx().table.m.follow;
  const reply=w.spokenTurn(guest,w.chatOptions(guest)[0]);
  assert.equal(reply.text,memory[2]);
  assert.equal(reply.event,'connection');
  guest.visit.courseState='finished';
  assert.ok(w.chatOptions(guest).includes('How was the food?'));
  assert.equal(ctx().state.closeness,3);
});

test('ambient coffee, counter guests and occupied staff never borrow a visitor order',()=>{
  const {w,guest,room,view,ctx,sit}=scene(8,true);
  delete guest.visit;view.actors.push(guest);guest.carry='mug';
  view.menu=[{name:'Coffee'}];
  const line=sit();
  assert.ok(line && !/my table|somebody else’s table|chair/.test(line.text));
  assert.ok(ctx().table.drink);
  assert.equal(ctx().table.phase,'tasting');
  room.staff.push(guest.spot);
  assert.ok(!ctx().table);
  assert.notEqual(w.focusAbout(guest).positive,'Ask to sit');
});

test('a café guest waits to be visible before greeting the player and speaks only once',()=>{
  const {w,sit,sim,guest}=scene();
  let ready=false;
  w.guestReady=p=>p===guest && ready;
  assert.ok(!sit());
  sim.elapsed+=1;
  ready=true;
  assert.ok(w.welcomeAtTable()?.turn.text);
  assert.ok(!w.welcomeAtTable());
});

test('guests can lead the conversation and a reply belongs only to their current question',()=>{
  const prompts=new Set();
  for(let i=1;i<=300;i++){
    for(const choice of [0,1]){
      const {w,guest,sit,ctx}=scene(i,i%4===0);
      if(i%3===0)w.quickTurn(guest,'greet');
      const greeting=sit();
      if(!greeting?.answers)continue;
      prompts.add(greeting.text);
      const [line,reply]=greeting.answers[choice];
      assert.ok(w.chatOptions(guest).includes(line));
      const spoken=greeting.answers[2] && i%2 ? (choice?'Nah.':'Yeah!'):line;
      const answer=w.spokenTurn(guest,spoken);
      assert.equal(answer.text,reply);
      assert.equal(answer.player,spoken);
      assert.equal(ctx().recent.answers,undefined);
      assert.ok(!w.chatOptions(guest).includes(line));
      assert.ok(!w.chatOptions(guest).some(q=>q.includes('we’ve met')));
    }
  }
  assert.ok(prompts.size>=11);
});

test('an acquaintance is recognized without greeting a past victim like an old friend',()=>{
  const {w,guest,ctx,sit}=scene(16);
  w.quickTurn(guest,'greet');
  ctx().entry.pastEncounter='This player took your wallet.';
  assert.ok(ctx().table.familiar);
  assert.ok(!ctx().table.friend);
  assert.ok(sit());
  assert.notEqual(ctx().table.m.mood,'known');
  assert.ok(!w.chatOptions(guest).some(q=>q.includes('we’ve met')));
});
