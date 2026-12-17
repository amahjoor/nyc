import test from 'node:test';
import assert from 'node:assert/strict';
import {readRelationship,advanceRelationship} from '../dist/phone-relationships.js';
import {relationshipView,relationshipChange,drawRelationship} from '../dist/relationship-view.js';

test('a friendship gain, romance and the fallout of an insult are shown independently',()=>{
  const start=readRelationship({closeness:4});
  const turn=(old,event,text)=>advanceRelationship(old,{event},[{who:'me',text}],{inPerson:true});
  const friends=turn(start,'connection','How did the opening go?');
  const mutual=turn(friends,'mutual_flirt','I like you too.');
  const hurt=turn(mutual,'hurt','<bad>');
  assert.deepEqual(relationshipChange(start,friends),{closeness:1});
  assert.deepEqual(relationshipChange(friends,mutual),{chemistry:1,closeness:1});
  assert.deepEqual(relationshipChange(mutual,hurt),{closeness:-2,chemistry:-1,tension:3,trust:-2});
  const box={};
  drawRelationship(box,hurt,true,relationshipChange(mutual,hurt));
  assert.match(box.innerHTML,/Friendship.*4\/10.*Trust.*3\/10.*Romance.*0\/10.*Tension.*3\/10/);
  assert.doesNotMatch(box.innerHTML,/<bad>/);
  assert.doesNotMatch(relationshipView(start,false),/Romance|Tension/);
  drawRelationship(box,null);
  assert.ok(box.hidden);assert.equal(box.innerHTML,'');
});

test('relationship consequences depend on conduct, not volume or transcript markup',async()=>{
  const {relationshipContext}=await import('../dist/phone-relationships.js');
  const {sharesNumber}=await import('../dist/npc-character.js');
  const {declinesOuting}=await import('../dist/social-outings.js');
  const actor={warmth:2,age:27,romantic:true};
  let state=readRelationship({closeness:8,trust:4,chemistry:4});
  const send=(event,text,cue)=>state=advanceRelationship(state,{event,cue},[{who:'me',text}],{inPerson:true});
  assert.equal(relationshipContext(state).openToDating,true);
  send('hurt','I took your wallet.','steal');
  send('connection','Well, you look great.','support');
  assert.equal(state.trust,0);
  assert.equal(state.closeness,6);
  send('repair','Sorry');send('repair','Sorry');
  assert.equal(state.tension,1);
  send('repair','You deserved better');
  assert.equal(state.tension,0);
  assert.equal(sharesNumber(actor,state),false);
  assert.ok(declinesOuting('date',actor,state,30));
  assert.equal(relationshipContext(state).openToDating,false);
  for(const cue of ['listen','support','follow','time']){
    send('connection',cue+'!!',cue);
    send('connection',cue+'?',cue);
  }
  assert.equal(state.trust,4);
  assert.equal(state.closeness,10);
  assert.equal(state.breach,'');
  assert.equal(relationshipContext(state).openToDating,true);
  assert.ok(sharesNumber(actor,state));
  assert.equal(declinesOuting('date',actor,state,30),'');
  assert.match(relationshipView(state,true),/You made time for them/);
  const broken=readRelationship({trust:500,lastChange:'<script>',breach:'toString'});
  assert.equal(broken.trust,10);assert.doesNotMatch(relationshipView(broken,true),/script/);
});

test('a hurt friend cannot send a cheerful reminder or volunteer a date after an unanswered text',async()=>{
  const {reachOut}=await import('../dist/friend-messages.js');
  const bond=readRelationship({closeness:8,trust:1,tension:3,conflict:'You lied.'});
  const reach=()=>reachOut({character:{}},bond,{awaiting:true},{},[]);
  assert.equal(reach().outreach,'space');
  bond.tension=0;
  assert.equal(reach(),null);
  bond.trust=3;
  assert.equal(reach().outreach,'hello');
});
