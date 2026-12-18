import test from 'node:test';
import assert from 'node:assert/strict';
import {noteContact} from '../dist/street-reactions.js';
import {interestQuestion} from '../dist/npc-character.js';
import {talkToPerson} from '../dist/street-talk.js';
import {Work} from '../dist/work.js';
import {contextFor,spokenTurn} from '../dist/quick-talk.js';
import {stories} from '../dist/sidewalk-stories.js';
import {socialIntent} from '../dist/social-replies.js';

const subject=(id=2)=>({id,look:{height:1.77,member:8}});
const play=()=>new Work({sim:{elapsed:1,player:{mode:'walk',age:27}},phone:()=>null,hours:()=>13,save:()=>{}});

test('the third reply rewards listening to a particular person and the next chat has a new subject',()=>{
  const w=play(),a=subject(),b=subject(3);
  assert.equal(w.focusAbout(a).bond,null);
  const first=w.quickTurn(a,'greet'),lines=stories[first.story];
  assert.equal(w.focusAbout(a).positive,'Follow up');
  assert.equal(w.focusAbout(a).bond.closeness,2);
  const second=spokenTurn(w,a,first.followUp);
  assert.equal(second.text,lines[3]);
  assert.equal(second.event,'ordinary');
  assert.equal(w.quickTurn(a,'greet').change.closeness,1);
  assert.equal(w.focusAbout(b).bond,null);
  assert.notEqual(w.quickTurn(a,'greet').story,first.story);
  assert.equal(w.focusAbout(a).bond.chemistry,0);
  w.sim.elapsed+=33;
  assert.equal(w.focusAbout(a).positive,'Greet');
  const loaded=play();loaded.restore(JSON.parse(JSON.stringify(w.record)));
  assert.equal(loaded.focusAbout(subject()).bond.closeness,3);
  assert.equal(loaded.focusAbout(subject(3)).bond,null);
  assert.notEqual(loaded.quickTurn(subject(),'greet').story,first.story);
});

test('an insult can twist what was just said and an apology cannot erase all of it',()=>{
  const w=play(),a=subject();
  const opening=w.quickTurn(a,'greet'),lines=stories[opening.story];
  w.quickTurn(a,'greet');
  const insult=w.quickTurn(a,'taunt');
  assert.deepEqual([insult.player,insult.text],lines.slice(6));
  assert.equal(w.focusAbout(a).positive,'Make amends');
  assert.ok(insult.change.tension>0);
  const repair=w.quickTurn(a,'greet');
  assert.equal(repair.event,'repair');
  assert.ok(w.focusAbout(a).bond.tension>0);
  assert.ok(repair.change.tension<0);
  assert.ok(w.quickTurn(a,'greet').text!==repair.text);
  assert.equal(w.focusAbout(a).bond.tension,0);
  assert.ok(Object.values(stories).every(lines=>lines.length===8 && lines.every(line=>line.trim())));
});

test('a chair, the work station and a sidewalk have different greetings even when the room reloads',()=>{
  const w=play(),a={...subject(),sitting:true,shopIdentity:'shop/1/7/2'};
  const chef={...subject(),spot:{role:'cook'},shopIdentity:'shop/1/7/1'};
  w.sim.doorway={plan:{kind:'eat',place:{kind:'restaurant'},staff:[chef.spot]},actors:[a,chef]};
  assert.equal(w.quickTurn(a,'greet').story,'cafe');
  assert.equal(w.quickTurn(chef,'greet').story,'cook');
  noteContact(a,5,w.sim.elapsed);
  assert.equal(w.focusAbout(a).positive,'Apologize');
  assert.match(w.quickTurn(a,'greet').player,/chair/);
  assert.equal(a.streetContact,undefined);
  const rebuilt={...a,exchange:null};
  w.sim.doorway.actors=[rebuilt,chef];
  assert.equal(w.focusAbout(rebuilt).title,w.focusAbout(a).title);
  assert.notEqual(w.quickTurn(rebuilt,'greet').story,'cafe');
  assert.equal(w.focusAbout(subject()).bond,null);
  assert.equal(w.record.conversations.length,2);
});

test('direct insults, intimidation, compliments and small talk share the same reactions as buttons',()=>{
  const w=play(),a=subject(),events=[];
  w.socialReaction=(_,k)=>{events.push(k);};
  for(const text of ['Hey, how’s it going?', 'Nice shoes!', 'You’re an idiot!', 'Back off.', 'I’m sorry.']){
    assert.equal(spokenTurn(w,a,text).player,text);
  }
  assert.deepEqual(events,['greet','compliment','taunt','intimidate','apology']);
  for(const text of ['My friend is a jerk.','What if someone says back off?', 'Your friend threatened me.','Nice weather.'])
    assert.equal(socialIntent(text),null);
  w.socialReaction=()=>'ignores';
  assert.equal(w.quickTurn(a,'taunt'),undefined);
  assert.equal(w.record.conversations[0].turns,5);
});

test('mutual interest is offered separately from friendship only after earning trust and respecting boundaries',async()=>{
  const w=play(),a=Array.from({length:40},(_,i)=>subject(i)).find(p=>contextFor(w,p).romance);
  let choices;
  w.canTalk=()=>true;
  w.openTalk=()=>({render:(_,c)=>choices=c});
  const ask=()=>choices.find(o=>o.name===interestQuestion);
  w.quickTurn(a,'greet');
  talkToPerson(w,a);assert.equal(ask(),undefined);
  const state=contextFor(w,a).entry.relationship;
  state.closeness=5;
  state.tension=2;
  talkToPerson(w,a);assert.equal(ask(),undefined);
  state.tension=0;
  w.sim.player.age=17;talkToPerson(w,a);assert.equal(ask(),undefined);
  w.sim.player.age=25;talkToPerson(w,a);assert.ok(ask());
  await ask().choose();
  assert.ok(w.focusAbout(a).bond.chemistry>0);
  assert.equal(ask(),undefined);
});

test('indoor bumps describe what is visible rather than a job the actor might do later',async()=>{
  const {shopContact,contactSetting}=await import('../dist/street-reactions.js');
  const w=play(),server={...subject(),spot:{role:'server'}},cook={...subject(12),spot:{role:'cook'}};
  const a={...subject(6),sitting:true,seat:{seatKind:'chair'}};
  const staff=[server.spot,cook.spot],view=w.sim.doorway={plan:{kind:'eat',staff},actors:[server,cook,a]};
  assert.equal(contactSetting(server,view),'idle');
  assert.equal(contactSetting(cook,view),'idle');
  for(const person of [a,server,cook])for(const kind of ['brush','shove','repeat']){
    for(let i=0;i<5;i++)assert.doesNotMatch(shopContact(person,view,kind),/in line|finish|tray|drink|plates|cook|register|aisle|sidewalk/i);
  }
  assert.equal(contactSetting(a,view),'chair');
  a.seat.seatKind='stool';
  assert.equal(contactSetting(a,view),'stool');
  a.reading={};assert.equal(contactSetting(a,view),'reading');
  a.reading=null;a.tableGlass={};assert.equal(contactSetting(a,view),'glass');
  server.carry='drink-cappuccino';
  noteContact(server,2,1);shopContact(server,view,'brush');
  assert.equal(server.streetContact.setting,'drinks');
  server.carry=null;
  assert.match(w.quickTurn(server,'greet').text,/spilled/);
  server.carry='tray';assert.equal(contactSetting(server,view),'dishes');
  assert.equal(shopContact(subject(4),null,'brush'),undefined);
});

test('a group of strangers have different stories grounded in their role and surroundings',()=>{
  for(const [plan,body,topics] of [
    [{kind:'eat'},{sitting:true},['sketch','table','dinner','lunch','cafe']],
    [{kind:'eat'},{spot:{role:'cook'}},['cook','sauce','kitchen']],
    [{kind:'eat'},{spot:{role:'server'}},['server','regular','shift']],
    [{kind:'shop'},{spot:{role:'cashier'}},['counter','returns','change','queue']],
    [{kind:'eat',style:'coffee'},{machine:{}},['foam','names','counter']],
    [{kind:'bar'},{spot:{role:'bartender'}},['bar','tab','lastCall']],
    [{kind:'shop',place:{kind:'music'}},{},['records','radio']],
    [{kind:'bar'},{spot:{role:'dj'}},['booth','sound']],
  ]){
    const seen=new Set();
    for(let i=0;i<70;i++){
      const w=play(),a={...subject(i),...body,shopIdentity:'shop/'+(119*i)+'/2/5'};
      w.sim.doorway={plan,actors:[a]};
      const first=w.quickTurn(a,'greet');
      seen.add(first.story);
      assert.notEqual(w.quickTurn(a,'taunt').player,stories[first.story][6],'do not spoil a detail they have yet to share');
    }
    assert.deepEqual(seen,new Set(topics));
  }
});

test('every short story supports advice, an alternative and a tease, with a distinct check-in after a reload',()=>{
  for(const [story,words] of Object.entries(stories)){
    const replies=new Set(),visits=new Set();
    for(const path of [0,1,2]){
      const w=play(),a=subject();
      a.exchange={at:1,story,beat:2};
      const prompts=w.chatOptions(a);
      assert.equal(prompts.length,3);
      assert.equal(prompts[0],words[4]);
      assert.equal(prompts[2],words[6]);
      assert.ok(prompts[1],story);
      const response=w.spokenTurn(a,prompts[path]);
      if(path===2){
        assert.equal(response.text,words[7]);
        assert.equal(response.event,'hurt');
        assert.equal(w.record.conversations[0].news,undefined);
        continue;
      }
      replies.add(response.text);
      assert.equal(response.event,'connection');
      assert.notEqual(w.focusAbout(a).positive,'Check back');
      const loaded=play(),later=subject();
      loaded.restore(JSON.parse(JSON.stringify(w.record)));
      assert.equal(loaded.focusAbout(later).positive,'Check back');
      assert.equal(loaded.focusAbout(subject(4)).positive,'Greet');
      const check=loaded.chatOptions(later)[0];
      const visit=path===0?loaded.quickTurn(later,'greet'):loaded.spokenTurn(later,check);
      assert.equal(visit.player,check);
      assert.equal(visit.change.closeness,1);
      assert.ok(visit.text?.length>10);
      visits.add(visit.text);
      loaded.sim.elapsed+=80;
      assert.equal(loaded.focusAbout(later).positive,'Catch up');
    }
    assert.equal(replies.size,2,story);
    assert.equal(visits.size,2,story);
  }
});

test('take time over a reply in the conversation menu and continue after stepping away',async()=>{
  const w=play(),a=subject();
  let choices,close;
  w.openTalk=(_name,_available,onClose)=>{close=onClose;return{render:(_rows,c)=>choices=c};};
  w.canTalk=()=>true;
  w.talkReply=()=>assert.fail('scene dialogue must work offline');
  const start=w.quickTurn(a,'greet');
  talkToPerson(w,a);
  await choices.find(c=>c.name===start.followUp).choose();
  const second=w.chatOptions(a)[1];
  w.sim.elapsed+=65;
  await choices.find(c=>c.name===second).choose();
  close();
  assert.equal(w.record.conversations[0].news.other,true);
  w.sim.elapsed+=34;
  assert.equal(w.focusAbout(a).positive,'Check back');
  const record=JSON.parse(JSON.stringify(w.record));
  record.conversations[0].news.story='__proto__';
  w.restore(record);
  assert.equal(w.record.conversations[0].news,null);
});

test('trust follows the person from a sidewalk story through a check-in, a threat, apologies and another meeting',()=>{
  const w=play(),a=subject(32),b=subject(33);
  w.quickTurn(b,'greet');
  const other=w.focusAbout(b).bond;
  for(let i=0;i<3;i++)w.quickTurn(a,'greet');
  assert.equal(w.focusAbout(a).bond.trust,4);
  w.sim.elapsed+=36;
  const follow=w.quickTurn(a,'greet');
  assert.equal(follow.cue,'follow');
  assert.equal(follow.change.trust,1);
  assert.equal(w.quickTurn(a,'intimidate').change.trust,-3);
  const before=w.focusAbout(a).bond;
  const first=w.quickTurn(a,'greet');
  assert.equal(first.change.tension,-2);
  const next=w.quickTurn(a,'greet');
  assert.equal(next.change.tension,-1);
  assert.equal(w.focusAbout(a).bond.trust,before.trust);
  assert.equal(w.focusAbout(a).bond.breach,'threat');
  assert.deepEqual(w.focusAbout(b).bond,other);
  const reload=play();reload.restore(JSON.parse(JSON.stringify(w.record)));
  const visitor=subject(32);
  assert.equal(reload.focusAbout(visitor).bond.trust,2);
  for(let i=0;i<3;i++)reload.quickTurn(visitor,'greet');
  assert.equal(reload.focusAbout(visitor).bond.trust,3);
  assert.equal(reload.focusAbout(subject(33)).bond.trust,other.trust);
});

test('separate apologies can defuse even a severe conflict without resetting trust',()=>{
  const w=play(),a=subject(43);
  for(let i=0;i<5;i++)w.quickTurn(a,'intimidate');
  assert.equal(w.focusAbout(a).bond.tension,10);
  for(let i=0;i<5;i++)w.quickTurn(a,'greet');
  const bond=w.focusAbout(a).bond;
  assert.equal(bond.tension,0);
  assert.equal(bond.trust,0);
  assert.equal(bond.chemistry,0);
});

test('physical harm is remembered by the survivor without inventing chat or penalizing other people',()=>{
  const w=play(),a=subject(),b=subject(89);
  for(let i=0;i<3;i++)w.quickTurn(a,'greet');
  const count=contextFor(w,a).entry.rows.length;
  w.rememberHarm(a,'attack');
  const hurt=w.focusAbout(a).bond;
  assert.equal(hurt.trust,0);assert.equal(hurt.tension,5);
  assert.equal(hurt.breach,'attack');assert.equal(w.focusAbout(a).positive,'Make amends');
  w.rememberHarm(a,'attack');assert.deepEqual(w.focusAbout(a).bond,hurt);
  assert.equal(contextFor(w,a).entry.rows.length,count);
  w.rememberHarm(b,'shot');assert.equal(contextFor(w,b).state.breach,'shot');
  const reload=play();reload.restore(JSON.parse(JSON.stringify(w.record)));
  assert.match(reload.quickTurn(subject(),'greet').text,/hit me/);
  assert.equal(contextFor(reload,subject(89)).state.tension,8);
});

test('a real grocery gift leaves the player’s hand once, raises trust and cannot bypass a refusal',async()=>{
  const {Shopping}=await import('../dist/shopping.js');
  const {Reputation}=await import('../dist/reputation.js');
  const w=play(),a=subject(),b=subject(89);
  w.canTalk=()=>true;
  w.sim.shopping=new Shopping(w.sim);w.sim.reputation=new Reputation({score:8});
  const bag=w.sim.shopping;
  bag.receive('grocery-water');
  const offer=w.giftFor(a);
  assert.match(offer.name,/water/i);
  assert.equal(offer.choose().change.trust,1);
  assert.equal(a.carry,'grocery-water');assert.equal(w.sim.player.carry,null);
  assert.equal(bag.inventory['grocery-water'],undefined);
  assert.equal(w.sim.reputation.score,6);assert.equal(offer.choose(),undefined);
  w.rememberHarm(b,'attack');
  bag.receive('grocery-apple');
  assert.match(w.giftFor(b).choose().text,/kept it/);
  assert.equal(w.sim.player.carry,'grocery-apple');
  assert.equal(w.sim.reputation.score,6);
  assert.equal(contextFor(w,b).state.trust,0);
  const c=subject(65),stale=w.giftFor(c);
  bag.receive('grocery-flakes');
  assert.equal(stale.choose(),undefined);assert.equal(w.giftFor(c),undefined);
  assert.equal(bag.inventory['grocery-apple'],1);
  bag.setHand('grocery-apple');bag.basket={units:[]};assert.equal(w.giftFor(c),undefined);
  assert.equal(bag.inventory['grocery-apple'],1);
});

test('in-person job questions get a specific answer and stay attached to the follow-up',()=>{
  const scenarios={cook:/hot side/,cashier:/register/,barber:/cut hair/,server:/wait tables/,dj:/playing tonight/,bartender:/bar/};
  for(const [role,pattern] of Object.entries(scenarios)){
    const w=play(),a={...subject(14),spot:{role}};
    w.sim.doorway={plan:{place:{kind:'american'},kind:'eat',staff:[a.spot]},actors:[a]};
    const first=spokenTurn(w,a,'Hey, what do you do for work?');
    assert.match(first.text,pattern);
    assert.equal(w.focusAbout(a).positive,'Ask more');
    const next=w.quickTurn(a,'greet');
    assert.equal(next.player,first.followUp);
    assert.equal(next.change.trust,1);
    assert.equal(w.focusAbout(a).positive,'Chat');
  }
});

test('a person remembers their neighborhood and a disagreement without giving up private details to a stranger',()=>{
  const w=play(),a=subject(11);
  const first=spokenTurn(w,a,'Are you from around here?');
  const next=spokenTurn(w,a,first.followUp);
  assert.equal(next.event,'connection');
  const second=play();second.restore(JSON.parse(JSON.stringify(w.record)));
  const person=subject(11);
  const recalled=spokenTurn(second,person,'Where did you grow up?');
  assert.ok(recalled.text.includes(first.text));
  second.quickTurn(person,'intimidate');
  const why=spokenTurn(second,person,'Why are you upset with me?');
  assert.match(why.text,/threatened/);
  assert.equal(why.event,'ordinary');
  assert.match(spokenTurn(second,person,'Where are you from?').text,/myself/);
  const stranger=subject(12);
  assert.doesNotMatch(spokenTurn(second,stranger,'Do you remember me?').text,/threatened/);
});

test('a companion knows why they came to a cafe, and a rider has somewhere to be',()=>{
  const w=play(),a={...subject(),socialContact:{id:'maya'},plan:{kind:'coffee'},sitting:true};
  assert.match(spokenTurn(w,a,'What are you doing here?').text,/coffee with you/);
  const rider={...subject(6),subway:true,aboard:true,sitting:true};
  assert.match(spokenTurn(w,rider,'What are you up to?').text,/across town/);
});

test('an apology acknowledges what actually hit the floor',async()=>{
  const {shopContact,contactSetting}=await import('../dist/street-reactions.js');
  for(const [setting,words] of [['brokenWare',/crash|cut/],['droppedOrder',/fresh order/]]){
    const w=play(),worker={...subject(),spot:{role:'server'},carry:'mug'};
    const view=w.sim.doorway={plan:{kind:'eat',staff:[worker.spot]},actors:[worker]};
    noteContact(worker,7,1);
    assert.doesNotMatch(shopContact(worker,view,'shove',7),/nearly|almost/i);
    worker.carry=null;worker.streetContact.setting=setting;
    assert.match(w.quickTurn(worker,'greet').text,words);
    worker.cleaning={stage:'sweep',shards:true};
    assert.equal(contactSetting(worker,view),'sweeping');
    worker.cleaning.stage='wipe';
    assert.equal(contactSetting(worker,view),'wiping');
  }
});
